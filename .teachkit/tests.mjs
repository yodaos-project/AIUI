import assert from 'node:assert/strict';
import test from 'node:test';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { create } from '../skills/teachkit/scripts/create.mjs';
import { sync } from '../skills/teachkit/scripts/sync.mjs';
import { git, json, learn, temporary } from '../skills/teachkit/scripts/teachkit.mjs';
import { infer } from '../bench/src/infer.js';
import { getTask } from '../bench/src/schema.js';
import { prepare } from '../bench/src/workspace.js';
import { deviceStatus, evaluate, publicInputs, scripted, summarize } from './evaluate.mjs';
import { improve, selectGuide } from './improve.mjs';

const config = json('.teachkit/config.json');
const cli = resolve('skills/teachkit/scripts/teachkit.mjs');
function run(cwd, argv, code = 0) {
  const result = spawnSync(process.execPath, [cli, ...argv], { cwd, env: { PATH: process.env.PATH }, encoding: 'utf8' });
  assert.equal(result.status, code, result.stderr);
  return code === 2 ? result.stderr : JSON.parse(result.stdout);
}

test('sync binds approval to the exact range and changes, advances once, and resumes', () => temporary(async dir => {
  const source = join(dir, 'upstream');
  mkdirSync(source);
  const exec = (...args) => execFileSync('git', ['-C', source, '-c', 'user.name=Test',
    '-c', 'user.email=test@example.invalid', '-c', 'commit.gpgsign=false', ...args], { stdio: 'ignore' });
  exec('init', '-q');
  exec('remote', 'add', 'origin', 'https://example.invalid/org/sdk.git');
  mkdirSync(join(dir, '.teachkit'));
  const targets = ['guide.md'];
  const rules = [{ terms: ['render'], targets, evidence: 'guide.md' }];
  exec('init', '-q', dir);
  const state = join(dir, '.teachkit/state.json');
  writeFileSync(join(dir, 'guide.md'), 'review');
  exec('-C', dir, 'add', 'guide.md');
  exec('-C', dir, 'commit', '-qm', 'baseline');
  writeFileSync(join(dir, '.teachkit/config.json'), JSON.stringify({ baseline: git(dir, 'rev-parse', 'HEAD').trim(), sync: { rules } }));
  for (const tag of ['one', 'two', 'three']) {
    for (const name of ['source.js', 'sdk.d.ts', 'notes.md', 'example.ts']) {
      writeFileSync(join(source, name), 'render requestPageLayer ' + tag + ' private-marker\n');
    }
    if (tag === 'one') writeFileSync(join(source, 'old.js'), 'moved\n');
    if (tag === 'two') exec('mv', 'old.js', 'moved.js');
    exec('add', '.');
    exec('commit', '-qm', tag);
    exec('tag', tag);
  }
  const identity = 'example.invalid/org/sdk';
  const preview = sync(config, { repo: source, identity, from: 'one', to: 'two' }, state);
  assert.equal(preview.impacts[0].hits.requestPageLayer.added, 4);
  assert.ok(preview.impacts[0].evidence.digest);
  assert.ok(preview.impacts[0].targets.every(target => target.digest));
  const command = ['sync', '--repo', source, '--identity', identity];
  const args = [...command, '--from', 'one', '--to', 'two'];
  run(dir, ['sync', '--repo', source, '--identity', 'wrong'], 2);
  const draft = run(dir, args);
  assert.deepEqual(run(dir, args), draft);
  assert.equal(draft.impacts[0].hits.render.added, 4);
  assert.equal(draft.impacts[0].hits.render.removed, 4);
  assert.equal(JSON.stringify(draft).includes('private-marker'), false);
  assert.deepEqual(draft.groups.source, { files: 2, added: 1, removed: 1 });
  for (const key of ['api', 'docs', 'examples']) assert.equal(draft.groups[key].files, 1);
  assert.equal(existsSync(state), false);
  writeFileSync(join(dir, 'guide.md'), 'adopted');
  run(dir, [...args, '--confirm', draft.review], 2);
  assert.equal(existsSync(state), false);
  const review = run(dir, args).review;
  run(dir, [...args, '--confirm', review]);
  assert.equal(json(state).commit, draft.to);
  const saved = readFileSync(state);
  assert.equal(run(dir, [...args, '--confirm', review]).status, 'unchanged');
  assert.equal(run(dir, [...command, '--to', 'two']).status, 'unchanged');
  assert.equal(run(dir, [...command, '--to', 'three']).from, draft.to);
  assert.deepEqual(readFileSync(state), saved);
  assert.equal(git(source, 'status', '--porcelain'), '');
}));

test('learn reproduces the historical misses and deduplicates reviewed reports', async () => {
  const feedback = [...config.feedback, config.feedback[0]];
  const report = await learn({ ...config, feedback }, {}, await import('./learn.mjs'));
  assert.equal(report.passed, true);
  assert.equal(report.results.length, 2);
  assert.equal(report.results[0].sources.length, 1);
  assert.deepEqual(report.results[0].results.removed, { publicValid: true, before: true, after: false, versions: [4, 5] });
  const audio = report.results[1];
  assert.equal(audio.sources[0].kind, 'public-issue');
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

test('public inputs exclude untracked workspace files and scoring material', () => temporary(async dir => {
  const task = { directory: dir };
  const root = join(dir, 'workspace');
  mkdirSync(root);
  writeFileSync(join(root, 'notes.txt'), 'local');
  assert.throws(() => publicInputs(task, new Set()), /private file/);
  writeFileSync(join(root, 'task.json'), '{}');
  assert.throws(() => publicInputs(task), /private file/);
}));

test('on-demand trace has only public inputs, even after tool errors. No provider calls leave the test', () => temporary(async dir => {
  const task = await getTask('056-filter-results');
  task.grading.required[0].id = 'hidden-marker';
  const workspace = join(dir, 'project');
  await prepare(task, workspace);
  const skill = resolve(config.skill);
  const seen = [];
  const result = await infer(task, workspace, { apiKey: 'mock', skill, skillMode: 'on-demand',
    fetchImpl: scripted((messages, step) => {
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

test('incomplete, wrong-version and duplicated runs cannot score', async () => {
  const pass = { status: 'completed', resolved: true, gradingVersion: 5, task: 'a', attemptId: 'one' };
  for (const other of [null, { status: 'error', failure: 'model' }, { status: 'max_steps' },
    { status: 'cli_error' }, { gradingVersion: 4 }, { task: 'a' }, { attemptId: 'one' }]) {
    const rows = other ? [pass, { ...pass, task: 'b', attemptId: 'two', ...other }] : [pass];
    const stats = summarize(['a', 'b'], rows, false);
    assert.equal(stats.total, 2);
    assert.equal(stats.rankable, false);
    assert.equal(stats.resolvedRate, null);
  }
  const missing = run('.', ['evaluate', '--provider', 'openai', '--tasks', '056'], 1);
  assert.equal(missing.arms.before.notRun, 1);
  assert.equal(missing.delta, null);
  const timeout = await evaluate(config, { tasks: '056', 'max-steps': '1' });
  assert.equal(timeout.arms.after.statusCounts.max_steps, 1);
  assert.equal(timeout.delta, null);
  await assert.rejects(evaluate(config, { tasks: '056,056-filter-results' }), /repeated/);
});

test('device evidence is separate, bound to one artifact and never changes the score', () => {
  const row = { task: 'example', artifact: 'digest', status: 'completed', resolved: false, gradingVersion: 5 };
  const observation = { task: row.task, arm: 'after', artifact: row.artifact, status: 'passed' };
  assert.equal(deviceStatus([observation], 'before', row), 'not-run');
  assert.throws(() => deviceStatus([observation], 'after', { ...row, artifact: 'different' }), /stale/);
  row.device = deviceStatus([observation], 'after', row);
  const stats = summarize([row.task], [row], true);
  assert.equal(stats.device.passed, 1);
  assert.equal(stats.resolvedRate, 0);
});

test('design probe compares the configured Skill without modifying it', async () => {
  const entry = readFileSync(join(config.skill, 'SKILL.md'), 'utf8');
  assert.equal(selectGuide('Rokid Color map', entry), config.design.other);
  assert.equal(selectGuide('unknown display', entry), undefined);
  const result = await improve(config);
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
  const { aliases, guide, other } = config.design;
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
  for (const alias of aliases) assert.equal(selectGuide(alias + ' weather panel', entry), guide);
  assert.equal(selectGuide('Rokid Color map', entry), other);
  assert.equal(selectGuide('unknown display', entry), undefined);
  cpSync('bench/src', join(dir, 'bench/src'), { recursive: true });
  mkdirSync(join(dir, '.teachkit'));
  writeFileSync(join(dir, '.teachkit/config.json'), JSON.stringify({
    baseline: git(dir, 'rev-parse', 'HEAD').trim(), skill: 'fixture', newSkillFiles: [guide],
    design: config.design, adapters: { improve: resolve(config.adapters.improve) },
  }));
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
  const out = join(dir, config.create.name);
  const altered = structuredClone(config);
  altered.create.files.docs[1] = '0'.repeat(40);
  assert.throws(() => create(altered, { out }), /Unreviewed/);
  const built = create(config, { out });
  assert.equal(built.deniedReads, 3);
  assert.throws(() => create(config, { out }), { code: 'EEXIST' });
  const project = join(dir, 'consumer');
  const skill = join(project, '.agents/skills', config.create.name);
  cpSync(out, skill, { recursive: true });
  const entry = readFileSync(join(skill, 'SKILL.md'), 'utf8');
  for (const [, link] of entry.matchAll(/\]\((\.\/[^)]+)\)/g)) assert.ok(existsSync(join(skill, link)));
  assert.doesNotMatch(entry, /aiui-dev|task\.json|bench\/|history/);
  const sdk = join(project, 'node_modules', built.package);
  mkdirSync(sdk, { recursive: true });
  for (const role of ['manifest', 'source']) {
    const [file, pin] = config.create.files[role];
    writeFileSync(join(sdk, file), git('.', 'cat-file', 'blob', pin));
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
    "await import('./.agents/skills/" + config.create.name + "/assets/example.mjs');",
    "assert.equal(requests, 1);",
    "const { CloudIntegration } = await import('" + built.package + "');",
    "assert.throws(() => new CloudIntegration({}));",
  ].join('\n'));
  const stdout = execFileSync(process.execPath, ['--permission', '--allow-fs-read=' + realpathSync(project), 'consumer.mjs'],
    { cwd: project, encoding: 'utf8', env: { ROKID_SK: 'mock', ROKID_ACCOUNT_ID: 'local-account', AIUI_AGENT_ID: 'local-agent' } });
  assert.equal(stdout.trim(), 'true');
}));
