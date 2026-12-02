import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { lstat, mkdtemp, realpath, rm, symlink, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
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
