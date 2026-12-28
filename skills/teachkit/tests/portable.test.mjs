import assert from 'node:assert/strict';
import test from 'node:test';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { git, json, temporary } from '../scripts/teachkit.mjs';

const cli = fileURLToPath(new URL('../scripts/teachkit.mjs', import.meta.url));
function run(cwd, argv, expected = 0, input) {
  const result = spawnSync(process.execPath, [cli, ...argv],
    { cwd, env: { PATH: process.env.PATH }, input, encoding: 'utf8' });
  assert.equal(result.status, expected, result.stderr);
  assert.equal((result.stdout + result.stderr).includes(cwd), false);
  return expected === 2 ? result.stderr : JSON.parse(result.stdout);
}

function put(dir, file, source) {
  mkdirSync(dirname(join(dir, file)), { recursive: true });
  writeFileSync(join(dir, file), source);
}

function commit(dir, message) {
  git(dir, 'add', '.');
  git(dir, '-c', 'user.name=Test', '-c', 'user.email=test@example.invalid',
    '-c', 'commit.gpgsign=false', 'commit', '-qm', message);
  return git(dir, 'rev-parse', 'HEAD').trim();
}

test('sync binds approval to a mixed-language diff and resumes from the last confirmed commit', () => temporary(async dir => {
  const upstream = join(dir, 'upstream');
  mkdirSync(upstream);
  git(upstream, 'init', '-q');
  git(upstream, 'remote', 'add', 'origin', 'https://example.invalid/org/sdk.git');
  git(dir, 'init', '-q');
  put(dir, '.gitignore', 'upstream/\n.teachkit/\n');
  put(dir, 'skills/device/SKILL.md', 'Read `render` before changing a page.');
  put(dir, 'docs/contract.md', 'Calling `render` updates the view.');
  commit(dir, 'guide');
  const state = join(dir, '.teachkit/state.json');
  const targets = ['src/core.cpp', 'src/lib.rs', 'sdk.d.ts', 'guide.md', 'example.py', 'tests/view.go', 'other.unknown'];
  for (const tag of ['one', 'two', 'three']) {
    for (const name of targets) put(upstream, name, 'render ' + tag + ' private-marker\n');
    if (tag === 'one') put(upstream, 'old.js', 'old');
    if (tag === 'two') git(upstream, 'mv', 'old.js', 'new.js');
    commit(upstream, tag);
    git(upstream, 'tag', tag);
  }
  const command = ['sync', '--repo', upstream, '--identity', 'example.invalid/org/sdk'];
  const args = [...command, '--from', 'one', '--to', 'two'];
  run(dir, ['sync', '--repo', upstream, '--identity', 'wrong'], 2);
  const preview = run(dir, args);
  assert.deepEqual(run(dir, args), preview);
  assert.deepEqual(preview.groups.source, { files: 3, added: 2, removed: 2 });
  for (const group of ['api', 'docs', 'examples', 'tests', 'other']) assert.equal(preview.groups[group].files, 1);
  const hit = preview.impacts[0].hits.render;
  assert.equal(hit.added, 7);
  assert.equal(hit.removed, 7);
  assert.equal(hit.areas.source, 4);
  assert.equal(hit.areas.other, 2);
  assert.equal(preview.impacts[0].targets[0].file, 'skills/device/SKILL.md');
  assert.doesNotMatch(JSON.stringify(preview), /private-marker|core\.cpp|lib\.rs|example\.invalid/);
  const explicit = run(dir, [...args, '--evidence', 'docs/contract.md', '--terms', 'render']);
  assert.equal(explicit.impacts[0].evidence.status, 'unchanged');
  run(dir, [...args, '--confirm', explicit.review], 2);
  const missing = [...args, '--terms', 'render', '--targets', 'missing.md'];
  run(dir, [...missing, '--confirm', run(dir, missing).review], 2);
  assert.equal(existsSync(join(dir, '.teachkit')), false);
  put(dir, 'skills/device/SKILL.md', 'Call `render` after setup.');
  run(dir, [...args, '--confirm', preview.review], 2);
  assert.equal(existsSync(state), false);
  const review = run(dir, args).review;
  run(dir, [...args, '--confirm', review]);
  assert.deepEqual(Object.keys(json(state)).sort(), ['commit', 'identity', 'review']);
  assert.equal(json(state).commit, preview.to);
  const saved = readFileSync(state);
  assert.equal(run(dir, [...args, '--confirm', review]).status, 'unchanged');
  const next = run(dir, command);
  assert.equal(next.from, preview.to);
  assert.deepEqual(readFileSync(state), saved);
  run(dir, [...command, '--confirm', next.review]);
  assert.equal(json(state).commit, next.to);
  assert.deepEqual(readdirSync(join(dir, '.teachkit')), ['state.json']);
  assert.equal(git(upstream, 'status', '--porcelain'), '');
}));

test('Sync reviews the configured Skills together and Create excludes every Skill without a benchmark', () => temporary(async dir => {
  git(dir, 'init', '-q');
  const paths = ['guides/display', 'guides/input'];
  const config = data => put(dir, '.teachkit/config.json', JSON.stringify(data));
  config({ skills: paths });
  put(dir, 'guides/display/SKILL.md', 'Call `render`.');
  put(dir, 'guides/input/SKILL.md', 'Call `attach`.');
  put(dir, 'skills/other/SKILL.md', 'Call `ignore`.');
  put(dir, 'LICENSE', 'fixture');
  put(dir, 'source.rs', 'fn render() {}');
  put(dir, 'example.rs', 'render()');
  const from = commit(dir, 'first');
  put(dir, 'source.rs', 'fn render() { attach(); ignore(); }');
  commit(dir, 'next');
  const sync = ['sync', '--from', from];
  const both = run(dir, sync);
  assert.deepEqual(Object.keys(both.impacts[0].hits).sort(), ['attach', 'render']);
  assert.deepEqual(both.impacts[0].targets.map(t => t.file), paths.map(path => path + '/SKILL.md'));
  for (const dirName of paths) {
    const input = { source: 'source.rs', api: dirName + '/SKILL.md', example: 'example.rs', name: 'demo', symbol: 'render' };
    assert.match(run(dir, ['create', '--input', '-'], 2, JSON.stringify(input)), /existing Skill/);
  }
  for (const invalid of [[], paths[0], [paths[0], paths[0]], ['guides', paths[1]], ['../other'], ['skills/teachkit']]) {
    config({ skills: invalid });
    run(dir, sync, 2);
  }
  config({ skill: paths[1], skills: paths });
  run(dir, sync, 2);
  config({ skill: paths[0] });
  run(dir, [...sync, '--confirm', both.review], 2);
  const legacy = run(dir, sync);
  assert.deepEqual(Object.keys(legacy.impacts[0].hits), ['render']);
  config({ skills: [paths[0]] });
  assert.deepEqual(run(dir, sync), legacy);
  config({ skills: paths });
  assert.deepEqual(readdirSync(join(dir, '.teachkit')), ['config.json']);
  assert.equal(run(dir, [...sync, '--confirm', both.review]).status, 'confirmed');
  assert.equal(run(dir, ['sync']).status, 'unchanged');
}));

test('one-time Create inputs pin public Rust evidence and cannot import local or scoring files', () => temporary(async dir => {
  const root = join(dir, 'project');
  mkdirSync(root);
  git(root, 'init', '-q');
  put(root, 'src/lib.rs', 'pub fn render() {} // implementation-marker');
  put(root, 'public.md', '# render\nDraw one view.');
  put(root, 'examples/view.rs', 'fn main() { display::render(); }');
  put(root, 'LICENSE', 'fixture license');
  put(root, 'skills/other/SKILL.md', 'render skill-marker');
  put(root, 'bench/tasks/test/task.json', 'render task-marker');
  symlinkSync('public.md', join(root, 'alias.md'));
  const pin = commit(root, 'public example');
  const spec = { name: 'display-dev', symbol: 'render', source: 'src/lib.rs', api: 'public.md', example: 'examples/view.rs' };
  const args = ['create', '--input', '-'];
  const input = JSON.stringify(spec);
  const preview = run(root, args, 0, input);
  assert.equal(preview.status, 'review');
  assert.equal(preview.inputs.source[1], git(root, 'rev-parse', pin + ':src/lib.rs').trim());
  for (const api of ['skills/other/SKILL.md', 'bench/tasks/test/task.json', '.teachkit/local/notes.md', '../docs', 'alias.md']) {
    run(root, args, 2, JSON.stringify({ ...spec, api }));
  }
  put(root, 'public.md', 'render changed');
  commit(root, 'changed');
  const out = join(dir, spec.name);
  const approved = [...args, '--confirm', preview.review, '--out', out];
  run(root, approved, 2, input);
  assert.equal(existsSync(out), false);
  const result = run(root, [...approved, '--baseline', pin], 0, input);
  assert.equal(result.deniedReads, 3);
  assert.equal(result.modelEvaluation, 'not-run');
  assert.deepEqual(result.verified, ['render']);
  assert.doesNotMatch(readFileSync(join(out, 'SKILL.md'), 'utf8'), /marker/);
  assert.match(readFileSync(join(out, 'assets/example.rs'), 'utf8'), /display::render/);
  assert.match(readFileSync(join(out, 'references/api.md'), 'utf8'), /Draw one view/);
  assert.equal(existsSync(join(root, '.teachkit')), false);
}));

test('a different benchmark can handle one-time Learn inputs without AIUI or config history', () => temporary(async dir => {
  git(dir, 'init', '-q');
  put(dir, 'bench/teachkit.mjs', [
    'export const tasks = () => [{ id: "view", description: "refresh the diagram" }];',
    'export function verify({ task, omit }) {',
    '  const control = "diagram refreshed";',
    '  const check = text => text.includes("refreshed");',
    '  return { fixed: task === "view" && check(control) && !check(control.replace(omit, "")) };',
    '}',
  ].join('\n'));
  commit(dir, 'fixture');
  const args = ['learn', '--problem', 'refresh diagram'];
  assert.equal(run(dir, [...args, '--omit', 'refreshed']).results[0].status, 'protected');
  assert.equal(run(dir, [...args, '--omit', 'diagram'], 1).results[0].status, 'gap');
  assert.equal(existsSync(join(dir, '.teachkit')), false);
}));

function exampleBenchmark(dir, runner = 'bench/teachkit.mjs') {
  git(dir, 'init', '-q');
  put(dir, 'skills/device/SKILL.md', 'old');
  for (const id of ['a', 'b']) put(dir, 'bench/tasks/' + id + '/workspace/data', id);
  put(dir, runner, `
    import { cpSync, existsSync, readFileSync } from 'node:fs';
    import { createHash } from 'node:crypto';
    export const tasks = () => ['a', 'b'].map(id => ({ id, directory: 'bench/tasks/' + id }));
    export const GRADING_VERSION = 1;
    export const designTasks = () => ({ train: ['a'], holdout: ['b'] });
    export const designPolicy = text => text === 'new';
    export const skillFingerprint = dir => createHash('sha256').update(readFileSync(dir + '/SKILL.md')).digest('hex');
    export const summarizeOutcomes = (rows, total) => ({
      total, resolvedRate: rows.filter(r => r.resolved).length / total,
      statusCounts: { missing: total - rows.length },
    });
    export function benchmark(args, probe) {
      return { enabled: true, meta: { provider: 'fixture' },
        attempt({ workspace, skill, checkInputs, task }) {
          cpSync(task.directory + '/workspace', workspace, { recursive: true });
          if (existsSync(skill + '/notes.md')) throw new Error('Untracked file');
          checkInputs();
          const resolved = Boolean(probe?.(readFileSync(skill + '/SKILL.md', 'utf8')));
          return { status: 'completed', resolved, gradingVersion: 1, public: { valid: true } };
        },
      };
    }
  `);
}

test('paired evaluation and improvement work with a second project and no stored preferences', () => temporary(async dir => {
  exampleBenchmark(dir);
  const baseline = commit(dir, 'old');
  put(dir, 'skills/device/SKILL.md', 'new');
  put(dir, 'skills/device/notes.md', 'private-marker');
  const evaluation = run(dir, ['evaluate']);
  assert.equal(evaluation.baseline, baseline);
  assert.notEqual(evaluation.arms.before.fingerprint, evaluation.arms.after.fingerprint);
  assert.equal(evaluation.delta, 0);
  assert.equal(evaluation.arms.after.rankable, false);
  const improvement = run(dir, ['improve']);
  assert.equal(improvement.train.before.resolved, 0);
  assert.equal(improvement.holdout.after.resolved, 1);
  assert.equal(improvement.delta, 1);
  run(dir, ['improve', '--train', 'a', '--holdout', 'a'], 2);
  assert.equal(existsSync(join(dir, '.teachkit')), false);
  assert.equal(readFileSync(join(dir, 'skills/device/SKILL.md'), 'utf8'), 'new');
}));

test('Evaluate and Improve isolate one selected Skill per comparison', () => temporary(async dir => {
  exampleBenchmark(dir);
  const skills = ['skills/device', 'skills/view'];
  put(dir, 'skills/view/SKILL.md', 'view');
  commit(dir, 'two Skills');
  put(dir, 'skills/device/SKILL.md', 'new');
  assert.match(run(dir, ['evaluate'], 2), /--skill/);
  assert.equal(run(dir, ['evaluate', '--skill', skills[1]]).skill, skills[1]);
  put(dir, '.teachkit/config.json', JSON.stringify({ skills }));
  for (const action of ['evaluate', 'improve']) {
    assert.match(run(dir, [action], 2), /--skill/);
    assert.match(run(dir, [action, '--skill', 'skills/unknown'], 2), /--skill/);
    const first = run(dir, [action, '--skill', skills[0]]);
    const second = run(dir, [action, '--skill', skills[1]]);
    assert.equal(first.skill, skills[0]);
    assert.equal(second.skill, skills[1]);
    assert.notEqual(first.arms.before.fingerprint, first.arms.after.fingerprint);
    assert.equal(second.arms.before.fingerprint, second.arms.after.fingerprint);
    assert.equal(first.delta, action === 'improve' ? 1 : 0);
    assert.equal(second.delta, 0);
  }
  assert.deepEqual(readdirSync(join(dir, '.teachkit')), ['config.json']);
}));

test('init generates a working bridge for existing project modules without running them', () => temporary(async dir => {
  exampleBenchmark(dir, 'bench/runner.mjs');
  const entry = join(dir, 'bench/teachkit.mjs');
  put(dir, 'bench/src/regressions.mjs', `
    import { writeFileSync } from 'node:fs';
    writeFileSync('loaded', 'yes');
    export function verify({ task, omit }) {
      const test = text => text.includes('visible');
      return { fixed: task === 'a' && test('visible') && !test('visible'.replace(omit, '')) };
    }
  `);
  commit(dir, 'existing benchmark');
  put(dir, 'skills/device/SKILL.md', 'new');
  put(dir, 'bench/src/runner.mjs', 'export function benchmark() { throw Error("untracked"); }');
  const preview = run(dir, ['init', '--dry-run']);
  assert.equal(preview.status, 'preview');
  assert.equal(existsSync(entry), false);
  const result = run(dir, ['init']);
  assert.equal(result.status, 'created');
  assert.equal(result.catalog, 'project');
  assert.equal(result.bindings.verify, 'bench/src/regressions.mjs');
  assert.deepEqual(result.missing, { learn: [], evaluate: [], improve: [] });
  assert.equal(readFileSync(entry, 'utf8'), preview.source);
  assert.doesNotMatch(preview.source, /visible|untracked|aiui/i);
  assert.equal(existsSync(join(dir, 'loaded')), false);
  assert.equal(run(dir, ['learn', '--case', 'a', '--problem', 'missing note', '--omit', 'visible']).results[0].status, 'protected');
  assert.equal(run(dir, ['evaluate']).passed, true);
  assert.equal(run(dir, ['improve']).delta, 1);
  assert.equal(run(dir, ['init']).status, 'preserved');
  put(dir, 'bench/teachkit.mjs', '// local edits');
  assert.equal(run(dir, ['init']).status, 'preserved');
  assert.equal(readFileSync(entry, 'utf8'), '// local edits');
  assert.equal(existsSync(join(dir, '.teachkit')), false);
}));

test('init supplies an offline catalog, fingerprints and counts for a project with only a runner', () => temporary(async dir => {
  git(dir, 'init', '-q');
  put(dir, 'skills/display/SKILL.md', 'view');
  put(dir, 'bench/tasks/refresh/task.json', JSON.stringify({
    id: 'refresh', description: 'refresh view', grading: { answer: 'private-marker' },
  }));
  put(dir, 'bench/tasks/refresh/workspace/title', 'render');
  put(dir, 'bench/src/runner.mjs', `
    import { cpSync, readFileSync } from 'node:fs';
    export const GRADING_VERSION = 2;
    export function benchmark() {
      return { enabled: true, meta: { provider: 'offline' },
        attempt({ task, workspace, skill, checkInputs }) {
          if ('grading' in task) throw Error('hidden input');
          cpSync(task.directory + '/workspace', workspace, {recursive:true});
          checkInputs();
          const resolved = readFileSync(skill + '/SKILL.md', 'utf8').includes(readFileSync(workspace + '/title', 'utf8'));
          return { status: 'completed', gradingVersion: 2, resolved };
        }
      };
    }
  `);
  commit(dir, 'existing runner');
  const setup = run(dir, ['init']);
  assert.equal(setup.catalog, 'manifests');
  assert.deepEqual(setup.missing.evaluate, []);
  put(dir, 'skills/display/SKILL.md', 'render');
  const report = run(dir, ['evaluate']);
  assert.equal(report.delta, 1);
  assert.notEqual(report.arms.before.fingerprint, report.arms.after.fingerprint);
  assert.equal(report.arms.after.total, 1);
  assert.equal(report.arms.after.resolved, 1);
  assert.equal(report.arms.after.rankable, false);
  assert.doesNotMatch(JSON.stringify(report), /private-marker/);
  assert.match(run(dir, ['evaluate', '--provider', 'example'], 2), /skillFingerprint/);
}));

test('init indexes tests and public manifests without inventing verification or grades', () => temporary(async dir => {
  git(dir, 'init', '-q');
  put(dir, 'skills/device/SKILL.md', 'entry');
  put(dir, 'tests/test_empty_results.py', 'raise Exception("never execute")');
  put(dir, 'tests/display_refresh.rs', 'not an executable');
  put(dir, 'tests/fixtures/test_empty_results.py', 'private');
  commit(dir, 'ordinary tests');
  const learn = ['learn', '--problem', 'missing empty results'];
  assert.match(run(dir, learn, 2), /Run init/);
  assert.equal(run(dir, ['init', '--dry-run']).testFiles, 2);
  assert.equal(existsSync(join(dir, 'bench')), false);
  const result = run(dir, ['init']);
  assert.equal(result.catalog, 'test-names');
  assert.ok(result.missing.learn.includes('verify'));
  const lead = run(dir, learn, 1).results[0];
  assert.equal(lead.task, 'tests-test-empty-results-py');
  assert.equal(lead.status, 'needs-fixture');
  assert.match(run(dir, ['evaluate'], 2), /public workspaces/);
  put(dir, 'bench/tasks/filter/task.json', JSON.stringify({
    id: 'filter', description: 'show empty results', grading: { answer: 'hidden-marker' },
  }));
  commit(dir, 'public task');
  const report = run(dir, learn, 1);
  assert.equal(report.results[0].task, 'filter');
  assert.doesNotMatch(JSON.stringify(report), /hidden-marker|missing empty results/);
  assert.match(run(dir, ['evaluate'], 2), /benchmark, grading version/);
  assert.match(run(dir, ['improve'], 2), /designPolicy/);
  assert.equal(existsSync(join(dir, '.teachkit')), false);
}));

test('init refuses links, deletions and ambiguous bindings', () => temporary(async dir => {
  git(dir, 'init', '-q');
  assert.equal(run(dir, ['init', '--dry-run']).catalog, 'empty');
  put(dir, 'bench/runner.mjs', 'export const tasks = () => [];');
  assert.match(run(join(dir, 'bench'), ['init'], 2), /project root/);
  put(dir, 'bench/schema.mjs', 'export const tasks = () => [];');
  commit(dir, 'ambiguous');
  assert.match(run(dir, ['init'], 2), /Ambiguous/);
  put(dir, 'bench/teachkit.mjs', '// existing');
  commit(dir, 'custom bridge');
  git(dir, 'rm', '-q', 'bench/teachkit.mjs');
  assert.match(run(dir, ['init'], 2), /deleted/);
  symlinkSync('missing', join(dir, 'bench/teachkit.mjs'));
  assert.match(run(dir, ['init'], 2), /regular benchmark/);
  renameSync(join(dir, 'bench'), join(dir, 'original'));
  symlinkSync('original', join(dir, 'bench'));
  assert.match(run(dir, ['init'], 2), /regular bench directory/);
}));
