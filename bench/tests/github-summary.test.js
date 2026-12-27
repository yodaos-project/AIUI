import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { markdownActionSummary } from '../scripts/github-summary.js';
import { tasks } from '../src/schema.js';

const script = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../scripts/github-summary.js');

function completed(total, passed) {
  return Array.from({ length: total }, (_, i) => ({ task: String(i), status: 'completed', resolved: i < passed }));
}

test('Actions summary compares selected models before their detailed reports', () => {
  const output = markdownActionSummary([
    {
      summary: { model: 'model-a', resolved: 18, total: 19, results: completed(19, 18), resolvedRate: 18 / 19, cost: { complete: true, estimatedUsd: 1.9 } },
      report: '# AIUI Coding Benchmark\n\nModel: `model-a`\n\n| Task | Status |\n| --- | --- |\n| 001-create-page | completed |\n',
    },
    {
      summary: { model: 'model-b', resolved: 17, total: 19, results: completed(19, 17), resolvedRate: 17 / 19, cost: { complete: false, estimatedUsd: null } },
      report: '# AIUI Coding Benchmark\n\nModel: `model-b`\n\n| Task | Status |\n| --- | --- |\n| 002-create-counter | max_steps |\n',
    },
  ].reverse());

  assert.match(output, /^# AIUI Coding Benchmark\n\n\| Model \| Resolved \| Avg\. cost/);
  assert.match(output, /\| `model-a` \| 94\.7 \| \$0\.100000 \|/);
  assert.match(output, /\| `model-b` \| 89\.5 \| N\/A \|/);
  assert.ok(output.indexOf('| `model-a`') < output.indexOf('| `model-b`'));
  assert.equal(output.match(/<details>/g)?.length, 2);
  assert.ok(output.indexOf('## Details') < output.indexOf('001-create-page'));
  assert.ok(output.indexOf('001-create-page') < output.indexOf('002-create-counter'));
  assert.equal(output.match(/# AIUI Coding Benchmark/g)?.length, 1);
});

test('Actions summary explains when no model report exists', () => {
  assert.match(markdownActionSummary([]), /No benchmark reports were produced/);
});

test('Actions summary command reads one row per completed model report', async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'aiui-actions-summary-'));
  try {
    for (const [model, cost] of [['model-a', 0.4], ['model-b', 0.8]]) {
      const output = path.join(directory, model);
      await mkdir(output);
      await writeFile(path.join(output, 'summary.json'), JSON.stringify({
        model, resolved: 1, total: 2, results: completed(2, 1), resolvedRate: 0.5,
        cost: { complete: true, estimatedUsd: cost },
      }));
      await writeFile(path.join(output, 'report.md'), `# AIUI Coding Benchmark\n\n${model} task details\n`);
    }
    const run = spawnSync(process.execPath, [script, directory], { encoding: 'utf8' });
    assert.equal(run.status, 0, run.stderr);
    assert.match(run.stdout, /\| `model-a` \| 50\.0 \| \$0\.200000 \|/);
    assert.match(run.stdout, /\| `model-b` \| 50\.0 \| \$0\.400000 \|/);
    assert.equal(run.stdout.match(/<details>/g)?.length, 2);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('Actions ranks verified zeros, excludes all errors and retains unverified historical reports', () => {
  const batch = (model, status, passes) => ({
    summary: {
      model, total: 80, resolved: passes, resolvedRate: passes / 80,
      results: Array.from({ length: 80 }, (_, i) => ({ task: String(i), status, resolved: i < passes })),
    },
    report: '# AIUI Coding Benchmark\n\nResolved: **0/80 (0%)**\n\nSaved diagnostic',
  });
  const invalid = batch('outage', 'error', 0);
  const output = markdownActionSummary([
    invalid, batch('zero', 'completed', 0), batch('ok', 'completed', 70),
    { summary: { model: 'legacy', total: 80, resolved: 70, resolvedRate: 0.875 }, report: 'Archived details' },
  ]);
  const [ranking, unranked] = output.split('## Unranked');
  assert.match(ranking, /\| `ok` \| 87\.5 \|/);
  assert.match(ranking, /\| `zero` \| 0\.0 \|/);
  assert.doesNotMatch(ranking, /outage|legacy/);
  assert.match(unranked, /outage.*no completed.*error.*80/i);
  assert.match(unranked, /legacy.*unavailable/i);
  assert.match(unranked, /Saved diagnostic/);
  const alone = markdownActionSummary([invalid]);
  assert.match(alone, /Unranked/);
  assert.doesNotMatch(alone, /\| 0\.0 \||0%/);
});

test('Actions CLI retains missing models, damaged summaries and reports without Markdown', async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'aiui-actions-failed-'));
  try {
    await mkdir(path.join(directory, 'broken'));
    await writeFile(path.join(directory, 'broken/summary.json'), '{');
    await writeFile(path.join(directory, 'broken/report.md'), 'Trace diagnostics');
    await mkdir(path.join(directory, 'partial'));
    await writeFile(path.join(directory, 'partial/summary.json'), JSON.stringify({
      model: 'partial', total: 80, resolvedRate: 1, results: completed(79, 30),
    }));
    const run = spawnSync(process.execPath, [script, directory, 'missing-model', 'broken', 'partial'], { encoding: 'utf8' });
    assert.equal(run.status, 0, run.stderr);
    assert.match(run.stdout, /\| `partial` \| 37\.5 .*missing 1/);
    const catalogSize = (await tasks()).length;
    for (const model of ['missing-model', 'broken']) {
      assert.match(run.stdout, new RegExp(`${model}.*summary missing.*missing ${catalogSize}\\b`));
    }
    assert.match(run.stdout, /Trace diagnostics/);
    assert.match(run.stdout, /Detailed report unavailable/);
  } finally { await rm(directory, { recursive: true, force: true }); }
});
