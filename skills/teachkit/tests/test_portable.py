"""Run with Python and Git. Each CLI child gets a PATH containing only Git."""
import json
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import unittest

sys.dont_write_bytecode = True
SCRIPTS = Path(__file__).resolve().parents[1] / 'scripts'
sys.path.insert(0, str(SCRIPTS))

from core import Problem
from evaluate import public_inputs, summarize


class Distribution(unittest.TestCase):
    def test_documentation_links_resolve_inside_the_skill(self):
        root = SCRIPTS.parent
        for page in root.rglob('*.md'):
            text = page.read_text(encoding='utf-8')
            # Check inline links, images and reference definitions in a standalone copy.
            for url in re.findall(r'(?:\]\(|^\s*\[[^\]]+\]:\s*)<?([^\s)>]+)', text, re.M):
                name = url.partition('#')[0]
                if not name:
                    continue
                with self.subTest(page=page.name, target=name):
                    target = (page.parent / name).resolve()
                    self.assertTrue(target.is_relative_to(root) and target.is_file())


def put(root, name, content):
    path = root / name
    path.parent.mkdir(exist_ok=True, parents=True)
    path.write_text(content, encoding='utf-8')
    return path


def git(root, *args):
    return subprocess.check_output(['git', '-C', root, *args], text=True).strip()


def commit(root, message='fixture'):
    git(root, 'add', '.')
    git(root, '-c', 'user.name=Test', '-c', 'user.email=test@example.invalid',
        '-c', 'commit.gpgsign=false', 'commit', '-qm', message)
    return git(root, 'rev-parse', 'HEAD')


RUNNER = """
from pathlib import Path
import shutil

GRADING_VERSION = 2

def benchmark(args, policy):
    def attempt(req):
        task = req['task']
        assert 'grading' not in task
        project, skill = Path(req['workspace']), Path(req['skill'])
        assert not (skill / 'notes.md').exists()
        shutil.copytree(Path(task['directory']) / 'workspace', project)
        req['checkInputs']()
        text = (skill / 'SKILL.md').read_text()
        passed = policy(text) if policy else (project / 'title').read_text() in text
        return dict(status='completed', gradingVersion=2, resolved=passed, public=dict(valid=True))
    return dict(enabled=True, meta=dict(provider='offline'), attempt=attempt)
"""

DESIGN = """
def design_tasks(catalog):
    return dict(train=['a'], holdout=['b'])

def design_policy(text):
    return text == 'new'
"""

REGRESSION = """
def verify(req):
    valid = 'diagram refreshed'
    return dict(fixed=req['task'] == 'a' and 'refreshed' not in valid.replace(req['omit'], ''))
"""


class Portable(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.base = Path(temp.name).resolve()
        self.repo = self.base / 'project'
        self.repo.mkdir()
        git(self.repo, 'init', '-q')
        binaries = self.base / 'bin'
        binaries.mkdir()
        (binaries / 'git').symlink_to(shutil.which('git'))
        self.path = str(binaries)
        self.assertIsNone(shutil.which('node', path=self.path))

    def cli(self, *args, code=0, data=None, cwd=None):
        run = subprocess.run([sys.executable, SCRIPTS / 'teachkit.py', *args],
                             input=json.dumps(data) if data is not None else '', text=True,
                             capture_output=True, env={'PATH': self.path}, cwd=cwd or self.repo, timeout=30)
        self.assertNotIn(str(self.base), run.stdout + run.stderr)
        self.assertEqual(run.returncode, code, run.stderr)
        return run.stderr if code == 2 else json.loads(run.stdout)

    def config(self, **data):
        return put(self.repo, '.teachkit/config.json', json.dumps(data))

    def test_sync_mixed_languages(self):
        upstream = self.base / 'upstream'
        upstream.mkdir()
        git(upstream, 'init', '-q')
        git(upstream, 'remote', 'add', 'origin', 'https://example.invalid/org/sdk.git')
        guide = put(self.repo, 'skills/device/SKILL.md', 'Read `render`')
        put(self.repo, 'docs/contract.md', 'Calling render updates the view.')
        commit(self.repo)
        state = self.repo / '.teachkit/state.json'
        for tag in ('one', 'two', 'three'):
            for name in ('src/core.cpp', 'src/lib.rs', 'sdk.d.ts', 'guide.md', 'example.py', 'tests/view.go', 'other.unknown'):
                put(upstream, name, 'render ' + tag + ' private-marker\n')
            if tag == 'one':
                put(upstream, 'old.js', 'old')
            if tag == 'two':
                git(upstream, 'mv', 'old.js', 'new.js')
            commit(upstream, tag)
            git(upstream, 'tag', tag)
        cmd = ['sync', '--repo', str(upstream), '--identity', 'example.invalid/org/sdk']
        args = [*cmd, '--from', 'one', '--to', 'two']
        self.cli(*cmd[:-1], 'wrong', code=2)
        preview = self.cli(*args)
        self.assertEqual(preview, self.cli(*args))
        self.assertEqual(preview['groups']['source'], dict(files=3, added=2, removed=2))
        for group in ['api', 'docs', 'examples', 'tests', 'other']:
            self.assertEqual(preview['groups'][group]['files'], 1)
        hit = preview['impacts'][0]['hits']['render']
        self.assertEqual([hit['added'], hit['removed'], hit['areas']['source'], hit['areas']['other']], [7, 7, 4, 2])
        self.assertEqual(preview['impacts'][0]['targets'][0]['file'], 'skills/device/SKILL.md')
        self.assertNotRegex(json.dumps(preview), r'private-marker|core\.cpp|lib\.rs|example\.invalid')
        explicit = self.cli(*args, '--evidence', 'docs/contract.md', '--terms', 'render')
        self.assertEqual(explicit['impacts'][0]['evidence']['status'], 'unchanged')
        self.cli(*args, '--confirm', explicit['review'], code=2)
        missing = [*args, '--terms', 'render', '--targets', 'missing.md']
        self.cli(*missing, '--confirm', self.cli(*missing)['review'], code=2)
        guide.write_text('Call `render` after setup.')
        self.cli(*args, '--confirm', preview['review'], code=2)
        self.assertFalse(state.parent.exists())
        confirmed = [*args, '--confirm', self.cli(*args)['review']]
        self.assertEqual(self.cli(*confirmed)['status'], 'confirmed')
        saved = json.loads(state.read_text())
        self.assertEqual(set(saved), {'identity', 'commit', 'review'})
        self.assertEqual(saved['commit'], preview['to'])
        self.assertEqual(self.cli(*confirmed)['status'], 'unchanged')
        next_run = self.cli(*cmd)
        self.assertEqual(next_run['from'], preview['to'])
        self.assertEqual(json.loads(state.read_text()), saved)
        self.cli(*cmd, '--confirm', next_run['review'])
        self.assertEqual(json.loads(state.read_text())['commit'], next_run['to'])
        self.assertEqual(list(state.parent.iterdir()), [state])
        self.assertEqual(git(upstream, 'status', '--porcelain'), '')

    def test_sync_multiple_directories_and_create_exclusions(self):
        paths = ['guides/display', 'guides/input']
        self.config(skills=paths)
        for folder, word in zip([*paths, 'skills/other'], ['render', 'attach', 'ignore']):
            put(self.repo, folder + '/SKILL.md', f'`{word}`')
        put(self.repo, 'LICENSE', 'fixture')
        put(self.repo, 'source.rs', 'fn render() {}')
        put(self.repo, 'example.rs', 'render()')
        first = commit(self.repo)
        put(self.repo, 'source.rs', 'fn render() { attach(); ignore(); }')
        commit(self.repo)
        cmd = ['sync', '--from', first]
        both = self.cli(*cmd)
        self.assertEqual(set(both['impacts'][0]['hits']), {'render', 'attach'})
        self.assertEqual([t['file'] for t in both['impacts'][0]['targets']], [p + '/SKILL.md' for p in paths])
        for path in paths:
            spec = dict(source='source.rs', api=path + '/SKILL.md', example='example.rs', name='demo', symbol='render')
            self.assertIn('existing Skill', self.cli('create', '--input', '-', data=spec, code=2))
        for invalid in [[], paths[0], [paths[0]] * 2, ['guides', paths[1]], ['../other'], ['skills/teachkit']]:
            self.config(skills=invalid)
            self.cli(*cmd, code=2)
        self.config(skill=paths[1], skills=paths)
        self.cli(*cmd, code=2)
        self.config(skill=paths[0])
        self.cli(*cmd, '--confirm', both['review'], code=2)
        old = self.cli(*cmd)
        self.assertEqual(list(old['impacts'][0]['hits']), ['render'])
        self.config(skills=[paths[0]])
        self.assertEqual(self.cli(*cmd), old)
        self.config(skills=paths)
        self.assertEqual(self.cli(*cmd, '--confirm', both['review'])['status'], 'confirmed')
        self.assertEqual(self.cli('sync')['status'], 'unchanged')

    def test_create_approved_rust_inputs_only(self):
        put(self.repo, 'src/lib.rs', 'pub fn render() {} // implementation-marker')
        put(self.repo, 'public.md', '# render\nDraw one view.')
        put(self.repo, 'examples/view.rs', 'fn main() { display::render(); }')
        put(self.repo, 'LICENSE', 'fixture license')
        put(self.repo, 'skills/other/SKILL.md', 'render skill-marker')
        put(self.repo, 'bench/tasks/test/task.json', 'render task-marker')
        (self.repo / 'alias.md').symlink_to('public.md')
        pin = commit(self.repo)
        spec = dict(name='display-dev', symbol='render', source='src/lib.rs', api='public.md', example='examples/view.rs')
        args = ['create', '--input', '-']
        preview = self.cli(*args, data=spec)
        self.assertEqual(preview['status'], 'review')
        self.assertEqual(preview['inputs']['source'][1], git(self.repo, 'rev-parse', pin + ':src/lib.rs'))
        for file in ['skills/other/SKILL.md', 'bench/tasks/test/task.json', '.teachkit/local/notes.md', '../docs', 'alias.md']:
            self.cli(*args, data=dict(spec, api=file), code=2)
        put(self.repo, 'public.md', 'render changed')
        commit(self.repo)
        out = self.base / spec['name']
        approved = [*args, '--confirm', preview['review'], '--out', str(out)]
        self.cli(*approved, data=spec, code=2)
        self.assertFalse(out.exists())
        result = self.cli(*approved, '--baseline', pin, data=spec)
        self.assertEqual(result['deniedReads'], 3)
        self.assertEqual(result['verified'], ['render'])
        self.assertEqual(result['modelEvaluation'], 'not-run')
        self.assertNotIn('marker', (out / 'SKILL.md').read_text())
        self.assertIn('display::render', (out / 'assets/example.rs').read_text())
        self.assertIn('Draw one view', (out / 'references/api.md').read_text())
        self.assertFalse((self.repo / '.teachkit').exists())

    def project(self):
        put(self.repo, 'skills/device/SKILL.md', 'old')
        for key in ('a', 'b'):
            put(self.repo, 'bench/tasks/' + key + '/workspace/title', 'new')
            put(self.repo, 'bench/tasks/' + key + '/task.json', json.dumps(dict(
                id=key, description='refresh the diagram' if key == 'a' else 'render chart', grading={'hidden': 'marker'})))
        put(self.repo, 'bench/src/runner.py', RUNNER)
        put(self.repo, 'bench/src/design.py', DESIGN)
        put(self.repo, 'bench/src/regressions.py', REGRESSION)
        return commit(self.repo)

    def test_init_python_all_workflows(self):
        baseline = self.project()
        preview = self.cli('init', '--dry-run')
        entry = self.repo / 'bench/teachkit.py'
        self.assertFalse(entry.exists())
        setup = self.cli('init')
        self.assertEqual(setup['path'], 'bench/teachkit.py')
        self.assertEqual(setup['missing'], dict(learn=[], evaluate=[], improve=[]))
        self.assertEqual(entry.read_text(), preview['source'])
        self.assertEqual(self.cli('info')['runtime'], 'python')
        self.assertEqual(self.cli('init')['status'], 'preserved')
        put(self.repo, 'skills/device/SKILL.md', 'new')
        put(self.repo, 'skills/device/notes.md', 'private-marker')
        args = ['learn', '--problem', 'refresh diagram', '--omit']
        self.assertEqual(self.cli(*args, 'refreshed')['results'][0]['status'], 'protected')
        self.assertEqual(self.cli(*args, 'diagram', code=1)['results'][0]['status'], 'gap')
        rows = [dict(problem='refresh diagram', omit='refreshed'), dict(problem='other', task='a', omit='refreshed')]
        self.assertEqual(self.cli('learn', '--input', '-', data=rows)['results'][0]['reports'], 2)
        report = self.cli('evaluate')
        self.assertEqual(report['baseline'], baseline)
        self.assertEqual(report['delta'], 1)
        self.assertNotIn('marker', json.dumps(report))
        self.assertFalse(report['arms']['after']['rankable'])
        self.assertEqual(report['arms']['after']['resolved'], 2)
        self.assertNotEqual(report['arms']['before']['fingerprint'], report['arms']['after']['fingerprint'])
        self.assertIn('skillFingerprint', self.cli('evaluate', '--provider', 'example', code=2))
        improved = self.cli('improve')
        self.assertEqual(improved['train']['before']['resolved'], 0)
        self.assertEqual(improved['holdout']['after']['resolved'], 1)
        self.assertEqual(improved['delta'], 1)
        self.cli('improve', '--train', 'a', '--holdout', 'a', code=2)
        self.assertFalse((self.repo / '.teachkit').exists())
        self.assertEqual((self.repo / 'skills/device/SKILL.md').read_text(), 'new')

    def test_entry_config_resolves_custom_paths_and_skills(self):
        self.project()
        paths = ['skills/device', 'skills/view']
        put(self.repo, 'skills/view/SKILL.md', 'view')
        commit(self.repo)
        self.config(skills=paths, benchmark='tools/local.py')
        self.assertEqual(self.cli('init')['path'], 'tools/local.py')
        put(self.repo, 'bench/teachkit.mjs', 'throw Error("wrong entry")')
        self.assertEqual(self.cli('info')['benchmark'], 'tools/local.py')
        put(self.repo, 'skills/device/SKILL.md', 'new')
        for command in ('evaluate', 'improve'):
            self.assertIn('--skill', self.cli(command, code=2))
            self.cli(command, '--skill', 'skills/unknown', code=2)
            first, second = [self.cli(command, '--skill', p) for p in paths]
            self.assertEqual(first['skill'], paths[0])
            self.assertEqual(second['skill'], paths[1])
            self.assertEqual((first['delta'], second['delta']), (1, 0))
            self.assertEqual(second['arms']['before']['fingerprint'], second['arms']['after']['fingerprint'])
        self.assertEqual(list((self.repo / '.teachkit').iterdir()), [self.repo / '.teachkit/config.json'])
        for entry in ('../other.py', 'tools/go.sh', 'python file.py', '/other.py', 'bench/runner.py;echo'):
            self.config(benchmark=entry)
            self.cli('init', code=2)

    def test_init_discovery_and_preservation(self):
        self.assertEqual(self.cli('init', '--dry-run')['catalog'], 'empty')
        put(self.repo, 'skills/device/SKILL.md', 'guide')
        put(self.repo, 'tests/test_empty_results.py', 'raise Exception("never execute")')
        put(self.repo, 'tests/display_refresh.rs', 'never execute')
        put(self.repo, 'tests/fixtures/test_empty_results.py', 'private')
        commit(self.repo)
        learn = ['learn', '--problem', 'missing empty results']
        self.assertIn('Run init', self.cli(*learn, code=2))
        self.assertEqual(self.cli('init', '--dry-run')['testFiles'], 2)
        self.assertFalse((self.repo / 'bench').exists())
        self.assertEqual(self.cli('init')['catalog'], 'test-names')
        report = self.cli(*learn, code=1)
        self.assertEqual(report['results'][0]['task'], 'tests-test-empty-results-py')
        self.assertEqual(report['results'][0]['status'], 'needs-fixture')
        self.assertIn('public workspaces', self.cli('evaluate', code=2))
        put(self.repo, 'bench/tasks/filter/task.json', json.dumps(dict(id='filter', description='show empty results')))
        commit(self.repo)
        self.assertEqual(self.cli(*learn, code=1)['results'][0]['task'], 'filter')
        self.assertIn('GRADING_VERSION', self.cli('evaluate', code=2))
        self.assertIn('designPolicy', self.cli('improve', code=2))
        custom = put(self.repo, 'bench/teachkit.py', 'raise Exception("existing")')
        self.assertEqual(self.cli('init')['status'], 'preserved')
        self.assertEqual(self.cli('info')['runtime'], 'python')
        self.assertIn('existing', custom.read_text())
        git(self.repo, 'rm', '-fq', 'bench/teachkit.py')
        self.assertIn('deleted', self.cli('init', code=2))
        custom.symlink_to('missing')
        self.assertIn('regular benchmark', self.cli('init', code=2))
        (self.repo / 'bench').rename(self.repo / 'original')
        (self.repo / 'bench').symlink_to('original')
        self.assertIn('regular benchmark', self.cli('init', code=2))

    def test_init_node_is_optional_and_never_run_during_generation(self):
        put(self.repo, 'bench/runner.mjs', "throw Error('must not execute');\nexport const tasks = () => [];")
        commit(self.repo)
        self.assertIn('project root', self.cli('init', cwd=self.repo / 'bench', code=2))
        put(self.repo, 'bench/src/runner.mjs', 'export const tasks = () => [];')
        self.assertEqual(self.cli('init', '--dry-run')['bindings'], {'tasks': 'bench/runner.mjs'})
        commit(self.repo)
        self.assertIn('Ambiguous', self.cli('init', code=2))
        git(self.repo, 'rm', '-q', 'bench/src/runner.mjs')
        self.assertEqual(self.cli('init')['path'], 'bench/teachkit.mjs')
        self.assertEqual(self.cli('info')['runtime'], 'node')
        self.assertIn('Node.js', self.cli('learn', '--problem', 'missing hint', code=2))
        put(self.repo, 'bench/teachkit.py', 'raise Exception("wrong adapter")')
        self.assertIn('Multiple', self.cli('info', code=2))

    def test_input_check_cannot_be_skipped(self):
        self.project()
        self.cli('init')
        for change in ('pass', "(project / 'secret').write_text('marker')\n        req['checkInputs']()"):
            put(self.repo, 'bench/src/runner.py', RUNNER.replace("req['checkInputs']()", change))
            result = self.cli('evaluate', code=1)
            self.assertIsNone(result['delta'])
            self.assertEqual(result['arms']['before']['statusCounts']['cli_error'], 2)

    def test_private_or_untracked_workspace_is_rejected(self):
        put(self.repo, 'workspace/notes.txt', 'local')
        task = {'directory': str(self.repo)}
        with self.assertRaises(Problem):
            public_inputs(task, set())
        put(self.repo, 'workspace/task.json', '{}')
        with self.assertRaises(Problem):
            public_inputs(task, None)

    def test_incomplete_or_mismatched_plans_cannot_score(self):
        class Bench:
            version = 5
            def has(self, hook):
                return False

        first = dict(status='completed', resolved=True, gradingVersion=5, task='a', attemptId='one')
        for other in [None, dict(status='error', failure='model'), dict(status='max_steps'), dict(status='cli_error'),
                      dict(gradingVersion=4), dict(task='a'), dict(attemptId='one')]:
            rows = [first] if other is None else [first, {**first, 'task':'b', 'attemptId':'two', **other}]
            stats = summarize(['a', 'b'], rows, False, Bench())
            self.assertEqual(stats['total'], 2)
            self.assertFalse(stats['rankable'])
            self.assertIsNone(stats['resolvedRate'])


if __name__ == '__main__':
    unittest.main()
