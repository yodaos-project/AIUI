"""Compare Git text changes across languages. Persist only an explicitly confirmed review."""
import json
from pathlib import Path
import re

from core import digest, git, public, read_json, regular, require, revision, tracked


def identify(repo, expected):
    if not expected and repo == '.':
        return digest('\n'.join(sorted(git('rev-list', '--max-parents=0', 'HEAD').splitlines())))
    remote = git('remote', 'get-url', 'origin', repo=repo).strip().removesuffix('.git')
    remote = re.sub(r'^git@([^:]+):', r'\1/', remote).removeprefix('https://')
    require(remote == expected, 'Unexpected source identity')
    return digest(remote)


def review_scope(config, args):
    evidence = public(args['evidence']) if 'evidence' in args else None
    if 'targets' in args:
        targets = list(map(public, args['targets'].split(',')))
    else:
        folders = [path + '/' for path in config['skills']]
        require(folders, 'Provide review targets or a developer Skill')
        current = tracked(*folders)
        require(all(d + 'SKILL.md' in current for d in folders), 'Missing tracked Skill entry')
        old = git('ls-tree', '-rz', '--name-only', config['baseline'], '--', *folders).split('\0')
        targets = [public(f) for f in dict.fromkeys(old + current) if f.lower().endswith(('.md', '.mdx'))]
    # Never obtain public search terms from the upstream diff.
    if 'terms' in args:
        terms = args['terms'].split(',')
    else:
        terms = []
        for path in [evidence] if evidence else targets:
            if Path(path).exists():
                terms.extend(re.findall(r'\x60([A-Za-z][\w.-]{2,79})(?:\([^\x60\n]*\))?\x60',
                                        regular(path).read_text('utf-8'), re.ASCII))
    require(all(re.fullmatch(r'[A-Za-z_][\w.-]{0,79}', t, re.ASCII) for t in terms), 'Expected public terms')
    return dict(terms=list(dict.fromkeys(terms)), evidence=evidence, targets=targets)


def location(baseline, file, terms):
    data = regular(file).read_bytes() if Path(file).exists() else None
    prior = git('show', baseline + ':' + file, binary=True) if git('ls-tree', baseline, '--', file) else None
    status = 'missing' if data is None else 'new' if prior is None else 'unchanged' if data == prior else 'modified'
    return dict(file=file, status=status, before=[t for t in terms if t.encode() in (prior or b'')],
                after=[t for t in terms if t.encode() in (data or b'')], digest=None if data is None else digest(data))


AREAS = {
    'tests': r'(?:^|/)(?:tests?|specs?)/|\.(?:test|spec)\.',
    'examples': 'examples?|samples?',
    'docs': r'docs?/|\.mdx?\b',
    'api': r'api|bindings?|\.d\.ts\b|\.idl\b',
    'source': r'(?:^|/)(src|source|lib)/|\.(?:[cm]?[jt]sx?|rs|kt|java|swift|c|cc|cpp|cxx|h|hpp|go|py|rb|cs|dart|zig|m|mm|lua|php|sh)\b',
}


def area(file):
    return next((k for k, pattern in AREAS.items() if re.search(pattern, file, re.I)), 'other')


def changes(repo, start, end, baseline, scope):
    def diff(*options):
        return git('diff', '--no-ext-diff', '--no-textconv', '--find-renames', *options, start, end, '--', repo=repo)

    groups = {name: dict(files=0, removed=0, added=0) for name in [*AREAS, 'other']}
    stats = iter(diff('--numstat', '-z').split('\0'))
    for stat in stats:
        if not stat:
            break
        added, removed, file = stat.split('\t', 2)
        if not file:
            next(stats)  # Git reports both paths for a rename.
            file = next(stats)
        group = groups[area(file)]
        group['files'] += 1
        group['added'] += int(added) if added.isdigit() else 0
        group['removed'] += int(removed) if removed.isdigit() else 0

    hits = {}
    for block in re.split('^diff --git ', diff('-U0'), flags=re.M)[1:]:
        header, *lines = block.split('\n')
        category, hunk = area(header), False
        for line in lines:
            if line.startswith('@@'):
                hunk = True
            if not hunk or not line.startswith(('+', '-')):
                continue
            for term in scope['terms']:
                if term in line:
                    counts = hits.setdefault(term, dict(added=0, removed=0, areas={}))
                    counts['added' if line.startswith('+') else 'removed'] += 1
                    counts['areas'][category] = counts['areas'].get(category, 0) + 1
    impacts = []
    if hits:
        evidence = location(baseline, scope['evidence'], hits) if scope['evidence'] else None
        impacts.append(dict(hits=hits, evidence=evidence,
                            targets=[location(baseline, path, hits) for path in scope['targets']]))
    return dict(groups=groups, impacts=impacts)


def sync(config, args):
    state = Path('.teachkit/state.json')
    repo = args.get('repo', '.')
    identity = identify(repo, args.get('identity'))
    previous = read_json(state) if state.exists() else None
    end = revision(args.get('to', 'HEAD'), repo)
    if previous:
        require(identity == previous['identity'] and ('from' not in args or previous['commit'] == end),
                'Use the confirmed source and omit --from')
    start = revision(previous['commit'] if previous else args.get('from'), repo)
    pair = {'from': start, 'to': end}
    if start == end:
        return dict(status='unchanged', **pair)
    scope = review_scope(config, args)
    proposal = dict(identity=identity, **pair, project=config['baseline'], scope=digest(scope),
                    termCount=len(scope['terms']), **changes(repo, start, end, config['baseline'], scope))
    review = digest(proposal)
    if 'confirm' not in args:
        return dict(status='review', review=review, **proposal)
    require(args['confirm'] == review, 'Review changed or confirmation invalid')
    for impact in proposal['impacts']:
        require(all(t['digest'] for t in [impact['evidence'], *impact['targets']] if t), 'Review targets missing')
    state.parent.mkdir(exist_ok=True)
    require(not state.parent.is_symlink() and not state.is_symlink(), 'Invalid state directory')
    lock = state.with_suffix('.json.lock')
    stream = lock.open('x', encoding='utf-8')
    try:
        with stream:
            json.dump(dict(identity=identity, commit=end, review=review), stream, indent=2)
            stream.write('\n')
        require(previous == (read_json(state) if state.exists() else None), 'Confirmed state changed during review')
        lock.replace(state)
    finally:
        lock.unlink(missing_ok=True)
    return dict(status='confirmed', review=review, **pair)
