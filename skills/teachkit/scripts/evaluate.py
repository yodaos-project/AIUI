"""Pair each tracked Skill revision against one plan and one project grading version."""
from pathlib import Path
import re
from tempfile import TemporaryDirectory

from core import digest, git, public, read_json, regular, require, tracked


def files(root):
    root = Path(root)
    require(root.is_dir() and not root.is_symlink(), 'Expected a workspace directory')
    result = []
    for path in sorted(root.rglob('*')):
        require(not path.is_symlink(), 'Regular inputs required')
        if not path.is_dir():
            require(path.is_file(), 'Regular inputs required')
            result.append([path.relative_to(root).as_posix(), digest(path.read_bytes())])
    return sorted(result)


def public_inputs(task, allowed):
    root = Path(task['directory']) / 'workspace'
    contents = files(root)
    for name, _ in contents:
        public(name)
        if allowed is not None:
            path = (root / name).resolve()
            require(path.is_relative_to(Path.cwd()), 'Unexpected private file in public workspace')
            local = path.relative_to(Path.cwd()).as_posix()
            require(local in allowed, 'Unexpected private file in public workspace')
    return contents


def skill_snapshots(config, root):
    """Use the same repository-relative directory for both arms. Never add untracked notes."""
    folder = config['skill'] + '/'
    old = git('ls-tree', '-rz', config['baseline'], '--', folder).split('\0')
    current = tracked(folder)
    require(folder + 'SKILL.md' in current, 'Missing tracked Skill entry')

    def put(arm, name, content):
        require(public(name).startswith(folder), 'Unexpected Skill path')
        path = root / arm / name[len(folder):]
        path.parent.mkdir(parents=True, exist_ok=True)
        with path.open('xb') as stream:
            stream.write(content)

    for entry in filter(None, old):
        mode, name = entry.split('\t', 1)
        require(mode.startswith('100'), 'Expected regular files')
        put('before', name, git('cat-file', 'blob', mode.split()[-1], binary=True))
    require((root / 'before/SKILL.md').is_file(), 'Missing baseline Skill entry')
    for name in current:
        put('after', name, regular(public(name)).read_bytes())


def device_status(observations, arm, row):
    matching = [item for item in observations if item['arm'] == arm and item['task'] == row['task']]
    if not matching:
        return 'not-run'
    item = matching[0]
    require(len(matching) == 1 and row.get('artifact') and item.get('artifact') == row['artifact']
            and item.get('status') in ('passed', 'failed', 'unverified'), 'Ambiguous or stale device observation')
    return item['status']


def summarize(planned, rows, offline, bench):
    if bench.has('summarizeOutcomes'):
        stats = bench.call('summarizeOutcomes', rows, len(planned))
    else:
        counts = dict(completed=0, missing=len(planned) - len(rows), error=0, cli_error=0, max_steps=0, unknown=0)
        for row in rows:
            counts[row['status'] if row['status'] in counts else 'unknown'] += 1
        resolved = sum(row['status'] == 'completed' and row.get('resolved') is True for row in rows)
        stats = dict(total=len(planned), statusCounts=counts, resolved=resolved,
                     resolvedRate=resolved / len(planned) if planned else None)
    attempts = [r['attemptId'] for r in rows if r.get('attemptId')]
    complete = bool(planned and len(set(attempts)) == len(attempts) and len(set(planned)) == len(planned)
                    and len(rows) == len(planned) and not stats.get('invalidReason')
                    and stats['total'] == len(planned) and all(
                        r['task'] == key and r['status'] == 'completed' and type(r.get('resolved')) is bool
                        and r.get('gradingVersion') == bench.version for key, r in zip(planned, rows)))
    device = {status: sum(row.get('device') == status for row in rows) for status in ('passed', 'failed', 'unverified')}
    device['notRun'] = sum(row.get('device') == 'not-run' for row in rows)
    stats.update(complete=complete, rankable=complete and not offline,
                 resolvedRate=stats['resolvedRate'] if complete else None,
                 invalidReason=None if complete else stats.get('invalidReason') or 'Incomplete or mismatched plan',
                 publicPassed=sum(bool((row.get('public') or {}).get('valid')) for row in rows),
                 notRun=stats['statusCounts']['missing'],
                 modelFailures=sum(row.get('failure') == 'model' for row in rows),
                 hiddenUnverified=sum(bool(row.get('unverified')) for row in rows), device=device, results=rows)
    return stats


def select(catalog, ids):
    if ids is None:
        return catalog
    plan = []
    for key in ids.split(','):
        matching = [t for t in catalog if key in (t['id'], t['id'].split('-')[0])]
        require(len(matching) == 1 and matching[0] not in plan, 'Unknown, ambiguous or repeated task')
        plan.append(matching[0])
    return plan


def attempt(bench, task, workspace, inputs, skill, fingerprint, fingerprint_of):
    verified = False

    def check():
        nonlocal verified
        verified = files(workspace) == inputs
        require(verified, 'Workspace changed')

    request = dict(task=task, workspace=str(workspace), skill=str(skill), fingerprint=fingerprint)
    outcome = bench.call('attempt', request, check=check)
    require(verified and fingerprint_of(skill) == fingerprint, 'Unverified inputs')
    require(outcome.get('status') != 'completed' or type(outcome.get('resolved')) is bool,
            'Completed attempt is missing a grade')
    return dict(outcome, task=task['id'], artifact=digest(files(workspace)))


def evaluate(config, args, bench, design=False):
    plan = select(bench.tasks(), args.get('tasks'))
    planned = [task['id'] for task in plan]
    observations = read_json(args['device']) if 'device' in args else []
    require(isinstance(observations, list) and all(row.get('task') in planned and row.get('arm') in ('before', 'after')
            for row in observations), 'Device observations do not match this plan')
    offline = not args.get('provider')
    allowed = None if offline else set(tracked('bench/tasks'))
    inputs = [public_inputs(task, allowed) for task in plan]
    runtime = bench.call('benchmark', args, design)
    scripts = [p for p in tracked('bench') if re.fullmatch(r'bench/(?:(?:src|teachkit)/.*)?[\w.-]+\.(?:py|m?[jt]s)', p)]
    runner = digest([[p, digest(regular(p).read_bytes())] for p in scripts])
    catalog = [[{k: v for k, v in t.items() if k != 'directory'}, data] for t, data in zip(plan, inputs)]
    report = dict(runtime['meta'], skill=config['skill'], planned=planned, gradingVersion=bench.version,
                  runner=runner, adapter=digest(regular(bench.entry).read_bytes()),
                  evaluator=digest(Path(__file__).read_bytes()), catalog=digest(catalog),
                  checkout=git('rev-parse', 'HEAD').strip(), scope='subset' if 'tasks' in args else 'catalog')

    def fingerprint_of(path):
        return bench.call('skillFingerprint', str(path)) if bench.has('skillFingerprint') else digest(files(path))

    arms = {}
    with TemporaryDirectory() as temp:
        root = Path(temp)
        skill_snapshots(config, root)
        for arm in ('before', 'after'):
            skill = root / arm
            fingerprint = fingerprint_of(skill)
            rows = []
            for task, data in zip(plan, inputs):
                workspace = root / 'projects' / arm / task['id']
                row = dict(task=task['id'], status='missing', resolved=False, public=None)
                if not runtime['enabled']:
                    row['reason'] = 'Missing provider key'
                else:
                    try:
                        row.update(attempt(bench, task, workspace, data, skill, fingerprint, fingerprint_of))
                    except Exception:
                        row.update(status='cli_error', resolved=False)
                row['device'] = device_status(observations, arm, row)
                rows.append(row)
            arms[arm] = dict(fingerprint=fingerprint, **summarize(planned, rows, offline or 'tasks' in args, bench))
    complete = all(arm['complete'] for arm in arms.values())
    delta = arms['after']['resolvedRate'] - arms['before']['resolvedRate'] if complete else None
    return dict(report, arms=arms, delta=delta, passed=complete)


def improve(config, args, bench):
    require(('train' in args) == ('holdout' in args), 'Set both train and holdout')
    split = ({key: args[key].split(',') for key in ('train', 'holdout')} if 'train' in args
             else bench.call('designTasks', bench.tasks()))
    require(split['train'] and split['holdout'], 'Empty design split')
    ids = split['train'] + split['holdout']
    report = evaluate(config, dict(tasks=','.join(ids), mode='on-demand'), bench, design=True)

    def group(keys):
        summary = {}
        for arm, results in report['arms'].items():
            rows = [r for r in results['results'] if r['task'] in keys]
            summary[arm] = dict(total=len(rows), readGuide=sum(bool(r.get('designRead')) for r in rows),
                                requiredPassed=sum(r.get('required', {}).get('passed', 0) for r in rows),
                                requiredTotal=sum(r.get('required', {}).get('total', 0) for r in rows),
                                resolved=sum(bool(r.get('resolved')) for r in rows),
                                publicPassed=sum(bool((r.get('public') or {}).get('valid')) for r in rows))
        return summary

    boundary = len(split['train'])
    return dict(report, policy=digest([report['adapter'], report['runner'], report['evaluator'], split]),
                train=group(report['planned'][:boundary]), holdout=group(report['planned'][boundary:]), blind=False)
