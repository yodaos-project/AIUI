import assert from 'node:assert/strict';
import test from 'node:test';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { git, temporary } from '../teachkit/regressions.mjs';
import * as bench from '../teachkit.mjs';
import { infer } from '../src/infer.js';
import { getTask } from '../src/schema.js';
import { prepare } from '../src/workspace.js';
import { selectGuide, guidePath } from '../teachkit/design.mjs';

const config = { skill: 'skills/aiui-dev' };
const cli = resolve('skills/teachkit/scripts/teachkit.py');
function run(cwd, argv, code = 0) {
  const result = spawnSync('python3', [cli, ...argv], { cwd, env: { PATH: process.env.PATH }, encoding: 'utf8' });
  assert.equal(result.status, code, result.stderr);
  return code === 2 ? result.stderr : JSON.parse(result.stdout);
}

function assertEmptyStateReplay(first, versions) {
  assert.equal(first.key, '056');
  assert.equal(first.source.kind, 'internal-reproduction');
  assert.deepEqual(first.results.control, { publicValid: true, before: true, after: true, versions,
    requiredFailure: false, regressionFailure: false, aboutFailure: false });
  assert.deepEqual(first.results.removed, { publicValid: true, before: true, after: false, versions,
    requiredFailure: true, regressionFailure: false, aboutFailure: false });
  assert.deepEqual(first.results.regression, { publicValid: true, before: false, after: false, versions,
    requiredFailure: false, regressionFailure: true, aboutFailure: true });
}

test('056 replays the pinned v4 to v5 empty-state fix independently of the current grader', () => temporary(async dir => {
  const revision = 'bcb0853fc08e40d3e1792e4360efd8fc4df634f9';
  const entry = 'bench/teachkit/regressions.mjs';
  const files = git('.', 'ls-tree', '-r', '--name-only', revision, '--',
    entry, 'bench/package.json', 'bench/src', 'bench/tasks/modify/056-filter-results');
  for (const file of files.trim().split('\n')) put(dir, file, git('.', 'show', revision + ':' + file));
  // The replay reads the solution from the working directory. Pin its input too.
  const fixtures = 'bench/tests/fixtures/scenario-solutions.json';
  const solution = text => JSON.parse(text)['056-filter-results'];
  assert.deepEqual(solution(readFileSync(fixtures, 'utf8')), solution(git('.', 'show', revision + ':' + fixtures)));
  const historical = await import(pathToFileURL(join(dir, entry)));
  const [first] = await historical.replay('056');
  assertEmptyStateReplay(first, [4, 5]);
}));

test('historical reproductions use benchmark evidence without a feedback ledger', () => {
  const report = run('.', ['learn']);
  assert.equal(report.passed, true);
  assert.equal(report.results.length, 2);
  assert.equal(bench.GRADING_VERSION, 6);
  assertEmptyStateReplay(report.results[0], [4, 6]);
  const audio = report.results[1];
  assert.equal(audio.source.kind, 'public-issue');
  assert.equal(audio.results.length, 4);
  assert.equal(audio.relatedSkill.reproduced, true);
  assert.equal(audio.relatedSkill.results.length, 2);
  assert.equal(audio.issueFixed, audio.fixed && audio.relatedSkill.fixed);
  const [success, denied] = audio.relatedSkill.results;
  assert.equal(success.after.stopped, 1);
  assert.equal(success.after.closed, 1);
  assert.equal(denied.after.rejected, true);
  assert.equal(audio.issueFixed, denied.after.stopped === 1 && denied.after.closed === 1);
  run('.', ['learn', '--case', 'unknown'], 2);
});

test('one-off feedback locates a task, deduplicates reports and checks a new counterexample', () => temporary(async dir => {
  const file = join(dir, 'input.json');
  const problem = 'device search filter supplied items surrounding spaces';
  writeFileSync(file, JSON.stringify([{ problem, omit: 'No results' },
    { task: '056', problem: 'other-source', omit: 'No results' },
    { task: '057', problem: 'check the form' }]));
  const report = run('.', ['learn', '--input', file]);
  assert.equal(report.received, 3);
  assert.equal(report.results.length, 2);
  const [match, related] = report.results;
  assert.equal(match.task, '056-filter-results');
  assert.equal(match.reports, 2);
  assert.equal(match.status, 'protected');
  assert.equal(match.results.removed.requiredFailure, true);
  assert.equal(match.results.regression.regressionFailure, true);
  assert.equal(related.status, 'related-regression');
  assert.equal(related.fixed, true);
  const theme = run('.', ['learn', '--problem', '077 preserve the theme']).results[0];
  assert.equal(theme.fixed, true);
  assert.equal(theme.results.removed.regressionFailure, true);
  assert.equal(theme.results.removed.aboutFailure, false);
  assert.equal(theme.results.regression.aboutFailure, true);
  assert.doesNotMatch(JSON.stringify(report), /other-source|No results|supplied items/);
  assert.equal(run('.', ['learn', '--problem', 'unmatchablexyz'], 1).results[0].status, 'no-match');
  assert.equal(run('.', ['learn', '--problem', '056 057'], 1).results[0].status, 'ambiguous');
  const before = run('.', ['learn', '--problem', '056 missing message', '--omit', 'No results', '--baseline', 'a7b138c6']);
  assert.equal(before.results[0].reproduced, true);
  assert.equal(before.results[0].fixed, true);
  run('.', ['learn', '--problem', '056', '--omit', 'missing-unique-token'], 2);
}));

test('info shows the native entry and init preserves it without loading a benchmark', () => {
  const entry = 'bench/teachkit.mjs';
  const original = readFileSync(entry, 'utf8');
  const info = run('.', ['info']);
  assert.equal(info.runtime, 'node');
  assert.equal(info.benchmark, entry);
  assert.ok(info.imports.includes('bench/teachkit/design.mjs'));
  assert.ok(info.imports.includes('bench/teachkit/regressions.mjs'));
  assert.equal(run('.', ['init']).status, 'preserved');
  assert.equal(readFileSync(entry, 'utf8'), original);
});

test('on-demand trace has only public inputs, even after tool errors. No provider calls leave the test', () => temporary(async dir => {
  const task = await getTask('056-filter-results');
  task.grading.required[0].id = 'hidden-marker';
  const workspace = join(dir, 'project');
  await prepare(task, workspace);
  const skill = resolve(config.skill);
  const seen = [];
  const result = await infer(task, workspace, { apiKey: 'mock', skill, skillMode: 'on-demand',
    fetchImpl: bench.scripted((messages, step) => {
      seen.push(JSON.stringify(messages));
      if (step) return [];
      return [['read_workspace', { path: '../task.json' }], ['read_skill', { path: 'missing.md' }],
        ['delete_workspace', { path: 'app.json' }], ['validate_workspace']];
    }) });
  assert.equal(result.status, 'completed');
  assert.equal(seen.length, 2);
  for (const forbidden of [skill, dir, 'hidden-marker', 'scenario-solutions', '# AIUI Development']) {
    assert.equal(seen.join('').includes(forbidden), false);
  }
  assert.equal(result.trace.filter(t => t.result?.ok === false).length, 2);
  const error = await infer(task, workspace, { skill, apiKey: 'mock', fetchImpl: async () => Response.json({}, { status: 503 }) });
  assert.equal(error.status, 'error');
  assert.equal(error.resolved, false);
}));

test('missing providers, timeouts and repeated tasks cannot score', () => {
  const missing = run('.', ['evaluate', '--provider', 'openai', '--tasks', '056'], 1);
  assert.equal(missing.arms.before.notRun, 1);
  assert.equal(missing.delta, null);
  const timeout = run('.', ['evaluate', '--tasks', '056', '--max-steps', '1'], 1);
  assert.equal(timeout.arms.after.statusCounts.max_steps, 1);
  assert.equal(timeout.delta, null);
  assert.match(run('.', ['evaluate', '--tasks', '056,056-filter-results'], 2), /repeated/);
});

test('device observations cannot override grades or refer to a different artifact', () => temporary(async dir => {
  const args = ['evaluate', '--tasks', '056'];
  const before = run('.', args);
  const item = before.arms.after.results[0];
  const device = join(dir, 'device.json');
  const observation = { arm: 'after', task: item.task, artifact: item.artifact, status: 'passed' };
  writeFileSync(device, JSON.stringify([observation]));
  const checked = run('.', [...args, '--device', device]);
  assert.equal(checked.arms.before.device.notRun, 1);
  assert.equal(checked.arms.after.device.passed, 1);
  assert.equal(checked.arms.after.resolvedRate, 0);
  writeFileSync(device, JSON.stringify([{ ...observation, artifact: 'stale' }]));
  assert.match(run('.', [...args, '--device', device], 2), /stale/);
}));

test('design probe compares the configured Skill without modifying it', async () => {
  const entry = readFileSync(join(config.skill, 'SKILL.md'), 'utf8');
  assert.equal(selectGuide('Rokid Color map', entry), 'references/design/full-color.md');
  assert.equal(selectGuide('unknown display', entry), undefined);
  const result = run('.', ['improve']);
  assert.equal(result.passed, true);
  assert.equal(readFileSync(join(config.skill, 'SKILL.md'), 'utf8'), entry);
  assert.equal(result.train.after.total, 3);
  assert.equal(result.holdout.after.total, 2);
  if (result.arms.before.fingerprint === result.arms.after.fingerprint) {
    assert.deepEqual(result.train.before, result.train.after);
    assert.deepEqual(result.holdout.before, result.holdout.after);
    assert.equal(result.delta, 0);
  }
});

test('a temporary Skill exercises guide selection and held-out regressions', () => temporary(async dir => {
  const aliases = ['RokidGlasses1', 'RokidGlasses2'], guide = guidePath, other = 'references/design/full-color.md';
  const skill = join(dir, 'fixture');
  mkdirSync(join(skill, 'references/design'), { recursive: true });
  const color = 'Rokid Color [alternate](./' + other + ')\n';
  writeFileSync(join(skill, 'SKILL.md'), color);
  cpSync(join(config.skill, other), join(skill, other));
  git(dir, 'init', '-q');
  git(dir, 'add', 'fixture');
  git(dir, '-c', 'user.name=Test', '-c', 'user.email=test@example.invalid', '-c', 'commit.gpgsign=false',
    'commit', '-qm', 'fixture');
  const entry = color + aliases.join(' / ') + ' [guide](./' + guide + ')\n';
  writeFileSync(join(skill, 'SKILL.md'), entry);
  cpSync(join(config.skill, guide), join(skill, guide));
  git(dir, 'add', 'fixture/' + guide);
  for (const alias of aliases) assert.equal(selectGuide(alias + ' weather panel', entry), guide);
  assert.equal(selectGuide('Rokid Color map', entry), other);
  assert.equal(selectGuide('unknown display', entry), undefined);
  cpSync('bench/src', join(dir, 'bench/src'), { recursive: true });
  mkdirSync(join(dir, '.teachkit'));
  writeFileSync(join(dir, '.teachkit/config.json'), JSON.stringify({ skill: 'fixture' }));
  writeFileSync(join(dir, 'bench/teachkit.mjs'), 'export * from ' + JSON.stringify(new URL('../teachkit.mjs', import.meta.url).href));
  const result = run(dir, ['improve']);
  assert.equal(result.passed, true);
  assert.equal(result.train.before.readGuide, 0);
  assert.equal(result.train.after.total, 3);
  assert.equal(result.train.after.readGuide, 3);
  assert.ok(result.train.after.requiredPassed > result.train.before.requiredPassed);
  assert.equal(result.holdout.after.total, 2);
  assert.equal(result.holdout.after.readGuide, 2);
  assert.notEqual(result.arms.before.fingerprint, result.arms.after.fingerprint);
  assert.equal(result.arms.after.rankable, false);
  for (const row of result.arms.after.results) assert.equal(row.regression.passed, row.regression.total);
}));

test('create denies ambient reads, requires pins and runs the distributed example in another project', () => temporary(async dir => {
  const args = ['create', '--package', 'packages/cloud-integration'];
  const preview = run('.', args);
  assert.equal(preview.status, 'review');
  const out = join(dir, preview.name);
  assert.match(run('.', [...args, '--out', out, '--confirm', '0'.repeat(64)], 2), /confirmation/);
  assert.equal(existsSync(out), false);
  const approved = [...args, '--out', out, '--confirm', preview.review];
  const built = run('.', approved);
  assert.equal(built.deniedReads, 3);
  assert.equal(built.modelEvaluation, 'not-run');
  assert.match(run('.', approved, 2), /new external/);
  const project = join(dir, 'consumer');
  const skill = join(project, '.agents/skills', preview.name);
  cpSync(out, skill, { recursive: true });
  const entry = readFileSync(join(skill, 'SKILL.md'), 'utf8');
  for (const [, link] of entry.matchAll(/\]\((\.\/[^)]+)\)/g)) assert.ok(existsSync(join(skill, link)));
  assert.doesNotMatch(entry, /aiui-dev|task\.json|bench\/|history/);
  const sdk = join(project, 'node_modules', built.package);
  mkdirSync(sdk, { recursive: true });
  for (const role of ['manifest', 'source']) {
    const [file, pin] = built.inputs[role];
    writeFileSync(join(sdk, file.split('/').at(-1)), git('.', 'cat-file', 'blob', pin));
  }
  // Socket code must never run in a notification example. No services or credentials are needed.
  writeFileSync(join(project, 'consumer.mjs'), [
    "import { registerHooks } from 'node:module';",
    "import assert from 'node:assert/strict';",
    "registerHooks({ resolve(s, c, next) { return s === 'ws' ? {shortCircuit:true,url:'data:text/javascript,export default class Socket { constructor(){throw Error()} }'} : next(s,c); } });",
    "let requests = 0;",
    "globalThis.fetch = async (_, options) => {",
    "  assert.equal(JSON.parse(options.body).account_id, 'local-account');",
    "  requests++; return Response.json({code:1, data:{success:true}});",
    "};",
    "await import('./.agents/skills/" + preview.name + "/assets/example.mjs');",
    "assert.equal(requests, 1);",
    "const { CloudIntegration } = await import('" + built.package + "');",
    "assert.throws(() => new CloudIntegration({}));",
  ].join('\n'));
  const stdout = execFileSync(process.execPath, ['--permission', '--allow-fs-read=' + realpathSync(project), 'consumer.mjs'],
    { cwd: project, encoding: 'utf8', env: { ROKID_SK: 'mock', ROKID_ACCOUNT_ID: 'local-account', AIUI_AGENT_ID: 'local-agent' } });
  assert.equal(stdout.trim(), 'true');
}));

function put(dir, file, source) {
  mkdirSync(dirname(join(dir, file)), { recursive: true });
  writeFileSync(join(dir, file), source);
}

function exampleBenchmark(dir, runner) {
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
  git(dir, 'add', '.');
  git(dir, '-c', 'user.name=Test', '-c', 'user.email=test@example.invalid',
    '-c', 'commit.gpgsign=false', 'commit', '-qm', 'existing benchmark');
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
  const evaluation = run(dir, ['evaluate']);
  assert.equal(evaluation.passed, true);
  assert.equal(evaluation.delta, 0);
  assert.equal(evaluation.arms.after.rankable, false);
  assert.notEqual(evaluation.arms.before.fingerprint, evaluation.arms.after.fingerprint);
  assert.equal(run(dir, ['improve']).delta, 1);
  assert.equal(run(dir, ['init']).status, 'preserved');
  put(dir, 'bench/teachkit.mjs', '// local edits');
  assert.equal(run(dir, ['init']).status, 'preserved');
  assert.equal(readFileSync(entry, 'utf8'), '// local edits');
  assert.equal(existsSync(join(dir, '.teachkit')), false);
}));
