import assert from 'node:assert/strict';
import test from 'node:test';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, symlinkSync, writeFileSync } from 'node:fs';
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

function exampleBenchmark(dir) {
  git(dir, 'init', '-q');
  put(dir, 'skills/device/SKILL.md', 'old');
  for (const id of ['a', 'b']) put(dir, 'bench/tasks/' + id + '/workspace/data', id);
  put(dir, 'bench/teachkit.mjs', `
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
