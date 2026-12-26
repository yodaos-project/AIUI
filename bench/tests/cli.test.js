import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { lstat, mkdir, mkdtemp, readFile, realpath, rm, symlink, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { assertOutsideRepository, parseMaxSteps, resolvedRate } from '../src/cli-utils.js';

const benchRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const repository = path.resolve(benchRoot, '..');
const cli = path.join(benchRoot, 'src/cli.js');
function run(args, env = {}) {
  return spawnSync(process.execPath, [cli, ...args], { cwd: repository, encoding: 'utf8', env: { ...process.env, DEEPSEEK_API_KEY: 'test-key', ...env } });
}
async function absent(file) { return lstat(file).then(() => false, error => error.code === 'ENOENT'); }

test('CLI rejects missing option values before creating a workspace', async () => {
  const missing = run(['infer', '001-create-page', '--workspace', '--model', 'deepseek-flash']);
  assert.equal(missing.status, 2);
  assert.match(missing.stderr, /--workspace requires a value/);
  const prepare = run(['prepare', '001-create-page', '--workspace', '--model']);
  assert.equal(prepare.status, 2);
  assert.match(prepare.stderr, /--workspace requires a value/);
});

test('CLI rejects explicit zero and non-numeric max steps before preparing', async () => {
  const parent = await mkdtemp(path.join(os.tmpdir(), 'aiui-cli-steps-'));
  try {
    for (const value of ['0', 'abc', '101']) {
      const destination = path.join(parent, `run-${value}`);
      const result = run(['infer', '001-create-page', '--workspace', destination, '--max-steps', value]);
      assert.equal(result.status, 2);
      assert.match(result.stderr, /maxSteps must be between 1 and 100/);
      assert.equal(await absent(destination), true);
    }
    assert.equal(parseMaxSteps(undefined), 30);
    assert.equal(parseMaxSteps('1'), 1);
  } finally { await rm(parent, { recursive: true, force: true }); }
});

test('CLI reports an empty key file even when an environment key exists', async () => {
  const parent = await mkdtemp(path.join(os.tmpdir(), 'aiui-cli-key-'));
  try {
    const keyFile = path.join(parent, 'empty.key');
    const destination = path.join(parent, 'workspace');
    await writeFile(keyFile, '  \n');
    const result = run(['infer', '001-create-page', '--workspace', destination, '--api-key-file', keyFile]);
    assert.equal(result.status, 2);
    assert.match(result.stderr, /API key file is empty/);
    assert.equal(await absent(destination), true);
  } finally { await rm(parent, { recursive: true, force: true }); }
});

test('CLI selects the OpenAI credential for GPT models before preparing a workspace', async () => {
  const parent = await mkdtemp(path.join(os.tmpdir(), 'aiui-cli-openai-'));
  try {
    const destination = path.join(parent, 'workspace');
    const result = run(['infer', '001-create-page', '--workspace', destination, '--model', 'gpt-6.2-sol'], {
      OPENAI_API_KEY: ' ',
    });
    assert.equal(result.status, 2);
    assert.match(result.stderr, /set OPENAI_API_KEY or pass --api-key-file/);
    assert.equal(await absent(destination), true);
  } finally { await rm(parent, { recursive: true, force: true }); }
});

test('CLI rejects a symlinked path into the repository before preparing', async () => {
  const parent = await mkdtemp(path.join(os.tmpdir(), 'aiui-cli-path-'));
  try {
    const alias = path.join(parent, 'repo-alias');
    await symlink(repository, alias, 'dir');
    const destination = path.join(alias, 'bench', `guard-${path.basename(parent)}`);
    const canonicalRepository = await realpath(repository);
    await assert.rejects(assertOutsideRepository(canonicalRepository, destination), /outside the AIUI repository/);
    const result = run(['infer', '001-create-page', '--workspace', destination]);
    assert.equal(result.status, 2);
    assert.match(result.stderr, /outside the AIUI repository/);
    assert.equal(await absent(destination), true);
  } finally { await rm(parent, { recursive: true, force: true }); }
});

test('empty grade sets have a finite zero resolved rate', () => {
  assert.equal(resolvedRate(0, 0), 0);
  assert.equal(resolvedRate(2, 4), 0.5);
});

test('summary counts completed infer records and plain grade results', async () => {
  const parent = await mkdtemp(path.join(os.tmpdir(), 'aiui-cli-summary-'));
  try {
    const gradeFile = path.join(parent, 'grade.json');
    const inferFile = path.join(parent, 'infer.json');
    const incompleteFile = path.join(parent, 'incomplete.json');
    await writeFile(gradeFile, JSON.stringify({ resolved: true }));
    await writeFile(inferFile, JSON.stringify({ task: '001-create-page', status: 'completed', grading: { resolved: true }, cost: { complete: true, knownUsd: 0.01, estimatedUsd: 0.01 } }));
    await writeFile(incompleteFile, JSON.stringify({ task: '002-create-counter', status: 'max_steps', grading: { resolved: true }, cost: { complete: true, knownUsd: 0.02, estimatedUsd: 0.02 } }));

    const result = run(['summary', gradeFile, inferFile, incompleteFile]);
    assert.equal(result.status, 0);
    const summary = JSON.parse(result.stdout);
    assert.equal(summary.resolved, 2);
    assert.equal(summary.total, 3);
    assert.equal(summary.statusCounts.graded, 1);
    assert.equal(summary.completedPassed, 1);
    assert.equal(summary.rankable, false);
    assert.equal(summary.resolvedRate, 2 / 3);
    assert.equal(summary.cost.estimatedUsd, null);
    assert.ok(Math.abs(summary.cost.knownUsd - 0.03) < 1e-12);
    assert.equal(summary.cost.unpricedTasks, 1);
    assert.deepEqual(summary.cost.taskCosts, [
      { task: 'grade', estimatedUsd: null },
      { task: '001-create-page', estimatedUsd: 0.01 },
      { task: '002-create-counter', estimatedUsd: 0.02 },
    ]);
    assert.match(summary.display, /Estimated API cost \(USD\): N\/A/);
  } finally {
    await rm(parent, { recursive: true, force: true });
  }
});

test('infer stdout and traces agree across repeated attempts with passing and failing artifacts', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'aiui-outcomes-'));
  try {
    const mock = path.join(dir, 'offline.mjs');
    await writeFile(mock, `
      globalThis.fetch = async () => {
        if (process.env.MODE === 'error') return { ok: false, status: 503 };
        const message = { role: 'assistant', content: 'Done' };
        if (process.env.MODE === 'max_steps') {
          message.tool_calls = [{ id: '1', function: { name: 'list_workspace', arguments: '{}' } }];
        }
        return { ok: true, json: async () => ({ choices: [{ finish_reason: message.tool_calls ? 'tool_calls' : 'stop', message }] }) };
      };
    `);
    const task = '001-create-page';
    const workspace = path.join(dir, 'workspace');
    assert.equal(run(['prepare', task, '--workspace', workspace]).status, 0);
    const page = path.join(workspace, 'pages/index/index.ink');
    await mkdir(path.dirname(page), { recursive: true });
    await writeFile(page, '<script def>{"description":"Hello"}</script><script setup>export default { data: { message: "Hello AIUI" } };</script><page><text>{{message}}</text></page><style></style>');
    const full = [];
    const brief = [];
    for (const [status, passed, code] of [['completed', true, 0], ['max_steps', true, 1], ['error', true, 2], ['completed', false, 1]]) {
      if (!passed) await rm(page);
      const output = path.join(dir, `${full.length}.json`);
      const stdout = path.join(dir, `${brief.length}.brief.json`);
      const result = run(['infer', task, '--workspace', workspace, '--output', output, '--max-steps', '1'], {
        NODE_OPTIONS: `--import=${pathToFileURL(mock)}`, MODE: status,
      });
      assert.equal(result.status, code, result.stderr);
      const trace = JSON.parse(await readFile(output, 'utf8'));
      const compact = JSON.parse(result.stdout);
      assert.equal(trace.status, status);
      assert.equal(trace.grading.resolved, passed);
      assert.equal(trace.resolved, code === 0);
      assert.equal(compact.resolved, trace.resolved);
      assert.ok(trace.attemptId && trace.attemptId === compact.attemptId);
      await writeFile(stdout, result.stdout);
      full.push(output);
      brief.push(stdout);
    }
    for (const files of [full, brief]) {
      const stats = JSON.parse(run(['summary', ...files]).stdout);
      assert.equal(stats.coverage, 'observed-only');
      assert.equal(stats.resolved, 1);
      assert.equal(stats.total, 4);
      assert.equal(stats.resolvedRate, 0.25);
    }
    assert.equal(run(['summary', full[0], brief[0]]).status, 2);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('summary retains planned failures, rejects duplicates and labels loose files', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'aiui-planned-'));
  try {
    const results = Array.from({ length: 80 }, (_, i) => ({
      task: String(i), status: i === 79 ? 'cli_error' : 'completed', resolved: i < 30,
    }));
    const batch = path.join(dir, 'summary.json');
    await writeFile(batch, JSON.stringify({ model: 'model', total: 80, resolved: 30, results }));
    const traces = await Promise.all(results.slice(0, 79).map(async row => {
      const file = path.join(dir, row.task + '.infer.json');
      await writeFile(file, JSON.stringify({ ...row, grading: { resolved: row.resolved } }));
      return file;
    }));
    for (const files of [[batch], traces]) {
      const stats = JSON.parse(run(['summary', ...files]).stdout);
      assert.equal(stats.coverage, 'planned');
      assert.equal(stats.rankable, true);
      assert.equal(stats.resolvedRate, 30 / 80);
      assert.equal(stats.statusCounts.cli_error, 1);
    }
    for (const files of [[batch, traces[0]], [traces[0], traces[0]]]) {
      assert.equal(run(['summary', ...files]).status, 2);
    }
    await writeFile(traces[0], '{');
    const partial = JSON.parse(run(['summary', traces[0], traces[1]]).stdout);
    assert.equal(partial.resolvedRate, 1 / 80);
    assert.equal(partial.statusCounts.unknown, 1);
    assert.equal(partial.statusCounts.missing, 77);
    await rm(batch);
    const loose = JSON.parse(run(['summary', traces[0], traces[1]]).stdout);
    assert.equal(loose.coverage, 'observed-only');
    assert.equal(loose.rankable, false);
    assert.equal(loose.resolvedRate, 1 / 2);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('legacy compact success flags cannot override incomplete or unrecognized statuses', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'aiui-legacy-'));
  try {
    const files = await Promise.all(['error', 'max_steps', 'cli_error', 'unexpected'].map(async status => {
      const file = path.join(dir, status + '.json');
      await writeFile(file, JSON.stringify({ status, resolved: true }));
      return file;
    }));
    const stats = JSON.parse(run(['summary', ...files]).stdout);
    assert.equal(stats.resolved, 0);
    assert.equal(stats.total, 4);
    assert.equal(stats.resolvedRate, null);
    assert.equal(stats.rankable, false);
    assert.deepEqual(stats.statusCounts, { completed: 0, max_steps: 1, error: 1, cli_error: 1, missing: 0, unknown: 1 });
    assert.match(stats.display, /Unranked/);
    const archive = path.join(dir, 'summary.json');
    await writeFile(archive, JSON.stringify({ model: 'legacy', resolved: 70, total: 80, resolvedRate: 0.875 }));
    const legacy = JSON.parse(run(['summary', archive]).stdout);
    assert.equal(legacy.resolvedRate, null);
    assert.equal(legacy.statusCounts.unknown, 80);
    assert.match(legacy.invalidReason, /unavailable/);
  } finally { await rm(dir, { recursive: true, force: true }); }
});
