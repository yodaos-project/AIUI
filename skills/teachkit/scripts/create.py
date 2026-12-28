"""Pin public evidence, require review and run a fixed isolated text generator."""
import json
from pathlib import Path
import re
import subprocess
import sys
from tempfile import TemporaryDirectory

from core import digest, git, public, read_json, require


def pin(config, file):
    public(file)
    require(not any(file.startswith(skill + '/') for skill in config['skills']), 'Cannot use an existing Skill')
    require(not re.search(r'(^|/)(skills|bench|tests?|fixtures|traces?|outputs?|runs?)(/|$)', file, re.I),
            'Use standalone public inputs')
    entry = git('ls-tree', '-z', config['baseline'], '--', file)
    blob = re.fullmatch(r'100(?:644|755) blob ([0-9a-f]{40,64})\t' + re.escape(file) + r'\x00', entry)
    require(blob, 'Unreviewed public input')
    return [file, blob.group(1)]


def selection(config, args):
    require(('package' in args) != ('input' in args), 'Choose a package or a public file selection')
    chosen = {'baseline': config['baseline']}
    if 'input' in args:
        spec = read_json(args['input'])
        paths = {role: spec[role] for role in ('source', 'api', 'example')}
        paths['license'] = spec.get('license', 'LICENSE')
        suffix = Path(paths['example']).suffix
        require(re.fullmatch(r'\.[a-zA-Z0-9]{1,12}', suffix)
                and re.fullmatch(r'[A-Za-z_][\w.:]{1,100}', spec['symbol'], re.ASCII),
                'Expected a public symbol and example')
        chosen.update(name=spec['name'], symbol=spec['symbol'], suffix=suffix)
    else:
        folder = '' if args['package'] == '.' else public(args['package']) + '/'
        chosen.update(name=(Path(folder).name or 'package') + '-dev', suffix='.mjs')
        paths = dict(manifest=folder + 'package.json', source=folder + 'index.js',
                     docs=folder + 'README.md', license='LICENSE')
    require(re.fullmatch('[a-z0-9-]+', chosen['name']), 'Expected a lowercase Skill name')
    require(len(paths) == len(set(paths.values())), 'Use distinct inputs')
    chosen['inputs'] = {role: pin(config, path) for role, path in paths.items()}
    return chosen


def create(config, args):
    chosen = selection(config, args)
    review = digest(chosen)
    if 'out' not in args and 'confirm' not in args:
        return dict(status='review', review=review, **chosen)
    require(args.get('confirm') == review, 'Review changed or confirmation invalid')
    out = Path(args.get('out', ''))
    require(out.name == chosen['name'] and not out.exists() and not out.is_symlink()
            and not out.parent.resolve(strict=True).is_relative_to(Path.cwd()),
            'Supply a new external output directory matching the Skill name')
    inputs = chosen.pop('inputs')
    texts = {role: git('cat-file', 'blob', blob, binary=True).decode('utf-8')
             for role, (_, blob) in inputs.items()}
    license_text = texts.pop('license')
    with TemporaryDirectory() as temp:
        root = Path(temp)
        for marker in ('skill', 'checks', 'history'):
            (root / marker).write_text('sentinel', encoding='utf-8')
        (root / 'empty').mkdir()
        worker = Path(__file__).with_name('generate.py').resolve()
        child = subprocess.run([sys.executable, '-I', '-S', '-B', '-X', 'utf8', worker],
                               input=json.dumps({**chosen, **texts}).encode(), stdout=subprocess.PIPE,
                               stderr=subprocess.DEVNULL, cwd=root / 'empty', env={}, timeout=10)
        require(child.returncode != 3, 'Create requires macOS sandbox support or Linux libseccomp')
        require(child.returncode == 0, 'Isolated creation failed. Check the reviewed public evidence')
        result = json.loads(child.stdout)
    output = {'SKILL.md': result.pop('skill'), 'references/api.md': result.pop('reference'),
              'assets/example' + chosen['suffix']: result.pop('sample'), 'LICENSE': license_text}
    out.mkdir()
    for file, data in output.items():
        target = out / file
        target.parent.mkdir(exist_ok=True)
        with target.open('xb') as stream:
            stream.write(data.encode('utf-8'))
    return dict(**result, inputs=inputs, review=review, digest=digest(output), modelEvaluation='not-run')
