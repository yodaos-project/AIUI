"""Verify one-time reports or replay historical regressions without storing feedback."""
import re

from core import read_json, require


def words(text):
    return set(re.findall('[a-z0-9_]{3,}', text.lower()))


def locate(catalog, task, problem):
    if task:
        return [t['id'] for t in catalog if task in (t['id'], t['id'].split('-')[0])]
    query = words(problem)
    explicit = [t['id'] for t in catalog if t['id'].split('-')[0] in query]
    if explicit:
        return explicit
    scores = [(t['id'], len(query & words(t['id'] + ' ' + t.get('description', '')))) for t in catalog]
    best = max((score for _, score in scores), default=0)
    return [key for key, score in scores if best >= 2 and score == best]


def learn(config, args, bench):
    history = 'input' not in args and 'problem' not in args
    require(not ('input' in args and {'case', 'problem', 'omit'} & args.keys())
            and not (history and 'omit' in args), 'Use a case, problem, or one input')
    if history:
        require('baseline' not in args, 'Historical cases pin their own revisions')
        rows = bench.call('replay', args.get('case'))
        require(rows, 'Unknown historical case')
        return dict(mode='replay', baseline=rows[0]['revision'] if len(rows) == 1 else None,
                    results=rows, passed=all(r['reproduced'] and r['fixed'] for r in rows))

    entries = read_json(args['input']) if 'input' in args else {
        'task': args.get('case'), 'problem': args.get('problem'), 'omit': args.get('omit')}
    items = entries if isinstance(entries, list) else [entries]
    require(items, 'Empty feedback')
    unique = {}
    catalog = bench.tasks()
    for item in items:
        problem, task, omit = (item.get(k) for k in ('problem', 'task', 'omit'))
        require(isinstance(problem, str) and problem.strip() and (task is None or isinstance(task, str))
                and (omit is None or isinstance(omit, str) and omit.strip()), 'Invalid feedback')
        ids = tuple(locate(catalog, task, problem))
        key = ids, omit, '' if omit and len(ids) == 1 else problem.strip().lower()
        unique[key] = unique.get(key, 0) + 1

    rows = []
    for (ids, omit, _), count in unique.items():
        if len(ids) != 1:
            rows.append(dict(candidates=ids, reports=count, status='ambiguous' if ids else 'no-match'))
            continue
        check = None
        if bench.has('verify') and not bench.names_only:
            check = bench.call('verify', dict(task=ids[0], baseline=config['baseline'], omit=omit))
        if not check:
            status = 'needs-fixture'
        elif not omit:
            status = 'related-regression'
        else:
            status = 'protected' if check.get('fixed') is True else 'gap'
        rows.append({**(check or {}), 'task': ids[0], 'reports': count, 'status': status})
    return dict(mode='feedback', received=len(items), results=rows,
                passed=all(r['status'] in ('protected', 'related-regression') and r['fixed'] is True for r in rows))
