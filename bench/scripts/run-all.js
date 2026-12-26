#!/usr/bin/env node
/** Run every bench task through the public infer CLI and collect CI artifacts. */
import { spawn } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { modelOptions, optionValue, parseMaxSteps } from '../src/cli-utils.js';
import { modelConfig } from '../src/model-provider.js';
import { formatCounts, outcome, summarizeOutcomes } from '../src/outcomes.js';
import { root, tasks } from '../src/schema.js';

const repository = path.resolve(root, '..');
const cli = path.join(root, 'src/cli.js');

/** Limit simultaneous infer processes while retaining catalog order in reports. */
export async function runConcurrent(catalog, concurrency, run) {
  if (!Number.isInteger(concurrency) || concurrency < 1 || concurrency > 32) {
    throw new Error('--concurrency must be an integer from 1 to 32');
  }
  const results = new Array(catalog.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(concurrency, catalog.length) }, async () => {
    while (next < catalog.length) {
      const index = next++;
      results[index] = await run(catalog[index]);
    }
  });
  // Let all running tasks settle before the caller removes their workspaces.
  const settled = await Promise.allSettled(workers);
  const failure = settled.find(result => result.status === 'rejected');
  if (failure) throw failure.reason;
  return results;
}

/** Reduce a full infer record to fields useful in the aggregate report. */
function resultFor(task, infer, exitCode) {
  return {
    task,
    attemptId: infer.attemptId,
    ...outcome(infer),
    exitCode,
    gradingVersion: infer.grading?.gradingVersion ?? null,
    unverifiedChecks: ['required', 'regression', 'constraints'].reduce((sum, group) => sum + (infer.grading?.[group]?.unverified || 0), 0),
    required: infer.grading?.required && {
      passed: infer.grading.required.passed,
      total: infer.grading.required.total,
    },
    regression: infer.grading?.regression && {
      passed: infer.grading.regression.passed,
      total: infer.grading.regression.total,
    },
    constraintViolations: infer.grading?.constraints?.violations ?? null,
    usage: infer.usage || { promptTokens: 0, completionTokens: 0 },
    cost: infer.cost || null,
    ...(infer.error ? { error: infer.error } : {}),
  };
}

/**
 * Summarize all catalog entries, including runs that failed before writing an
 * infer JSON file. A missing record must never inflate the resolved rate.
 */
export function summarizeRuns(records, model, startedAt, finishedAt, provider = modelConfig({ model }).provider) {
  const results = Array.from(records, record => ({ ...record, ...outcome(record) }));
  const gradingVersions = [...new Set(results.map(result => result.gradingVersion ?? null))];
  const usage = results.reduce((total, result) => ({
    promptTokens: total.promptTokens + (result.usage?.promptTokens || 0),
    completionTokens: total.completionTokens + (result.usage?.completionTokens || 0),
  }), { promptTokens: 0, completionTokens: 0 });
  const knownUsd = results.reduce((total, result) => total + (result.cost?.knownUsd || 0), 0);
  const unpricedTasks = results.filter(result => !result.cost?.complete).length;

  return {
    schemaVersion: 1,
    gradingVersion: gradingVersions.length === 1 ? gradingVersions[0] : null,
    gradingVersions,
    provider,
    model,
    startedAt,
    finishedAt,
    ...summarizeOutcomes(results, results.length),
    usage,
    cost: {
      currency: 'USD',
      estimatedUsd: unpricedTasks ? null : knownUsd,
      knownUsd,
      complete: unpricedTasks === 0,
      unpricedTasks,
      pricingSource: results.find(result => result.cost?.pricingSource)?.cost.pricingSource ?? null,
      pricingAsOf: results.find(result => result.cost?.pricingAsOf)?.cost.pricingAsOf ?? null,
    },
    results,
  };
}

/** Keep small token charges visible without rounding the stored USD amount. */
function displayUsd(amount) {
  return Number.isFinite(amount) ? `$${amount.toFixed(6)}` : 'N/A';
}

/** Render a GitHub job summary and a matching artifact report. */
export function markdownReport(summary) {
  const rows = summary.results.map(result => {
    const required = result.required ? `${result.required.passed}/${result.required.total}` : '—';
    const regression = result.regression ? `${result.regression.passed}/${result.regression.total}` : '—';
    return `| \`${result.task}\` | ${result.status} | ${result.resolved ? 'yes' : 'no'} | ${required} | ${regression} | ${result.constraintViolations ?? '—'} | ${displayUsd(result.cost?.estimatedUsd)} |`;
  });
  const failures = summary.results.filter(result => !result.resolved).map(result => {
    const failed = result.error || `required ${result.required?.passed ?? '—'}/${result.required?.total ?? '—'}, constraints ${result.constraintViolations ?? '—'}${result.unverifiedChecks ? `, unverified checks ${result.unverifiedChecks}` : ''}`;
    return `- \`${result.task}\`: ${String(failed).replace(/[\r\n|]/g, ' ')}`;
  });

  return [
    '# AIUI Coding Benchmark',
    '',
    `Model: \`${summary.model}\``,
    `Grading version: ${summary.gradingVersion ?? 'unknown or mixed'}; compare runs only after grading their artifacts with the same rules.`,
    summary.rankable
      ? `Resolved: **${summary.resolved}/${summary.total} (${(summary.resolvedRate * 100).toFixed(1)}%)**`
      : `**Unranked** — ${summary.invalidReason} (${summary.total} planned)`,
    `Attempts: ${formatCounts(summary)}`,
    `Tokens: ${summary.usage.promptTokens} prompt, ${summary.usage.completionTokens} completion`,
    `Estimated API cost (USD): **${displayUsd(summary.cost.estimatedUsd)}**${summary.cost.complete ? '' : ` (known subtotal ${displayUsd(summary.cost.knownUsd)}; ${summary.cost.unpricedTasks} task(s) unavailable)`}`,
    summary.cost.pricingSource
      ? `Pricing uses [published USD token rates](${summary.cost.pricingSource}), snapshot ${summary.cost.pricingAsOf || 'unknown'}. Estimates may differ from billed charges.`
      : 'No pricing snapshot is available for this run.',
    '',
    '| Task | Status | Resolved | Required | Regression | Violations | Est. cost (USD) |',
    '| --- | --- | --- | ---: | ---: | ---: | ---: |',
    ...rows,
    ...(failures.length ? ['', '## Unresolved or failed', '', ...failures] : []),
    '',
    'The artifact contains each infer trace, the generated workspaces, and summary.json.',
    '',
  ].join('\n');
}

/** Invoke the existing infer command once, retaining stdout and stderr. */
async function runTask(task, workspaceRoot, outputDir, { model, provider, apiProtocol, maxSteps, env }) {
  const id = task.id;
  const outputFile = path.join(outputDir, `${id}.infer.json`);
  const args = [
    cli, 'infer', id,
    '--workspace', path.join(workspaceRoot, id),
    '--provider', provider,
    '--model', model,
    '--max-steps', String(maxSteps),
    '--output', outputFile,
  ];
  if (apiProtocol) args.push('--api-protocol', apiProtocol);
  const child = spawn(process.execPath, args, { cwd: repository, env, stdio: ['ignore', 'pipe', 'pipe'] });
  let stdout = '';
  let stderr = '';
  child.stdout.on('data', chunk => { stdout += chunk; });
  child.stderr.on('data', chunk => { stderr += chunk; });
  const exitCode = await new Promise((resolve, reject) => {
    child.once('close', resolve);
    child.once('error', reject);
  }).catch(error => {
    stderr += String(error?.message ?? error);
    return null;
  });

  await writeFile(path.join(outputDir, `${id}.stdout.json`), stdout);
  if (stderr) await writeFile(path.join(outputDir, `${id}.stderr.txt`), stderr);
  try {
    const infer = JSON.parse(await readFile(outputFile, 'utf8'));
    if (infer?.task !== id) throw new Error('missing or mismatched task in infer record');
    return resultFor(id, infer, exitCode);
  } catch (error) {
    // A CLI crash can leave no trace. Also retain malformed or lost records.
    const status = exitCode !== 0 && exitCode !== 1 ? 'cli_error'
      : error.code === 'ENOENT' ? 'missing' : 'unknown';
    return { task: id, status, resolved: false, exitCode, error: stderr.trim() || error.message };
  }
}

async function main(args) {
  const selection = modelOptions(args);
  const { model, provider, keyEnv } = modelConfig(selection);
  if (!process.env[keyEnv]?.trim()) {
    throw new Error(`${keyEnv} is missing`);
  }

  const maxSteps = parseMaxSteps(optionValue(args, '--max-steps'));
  const { apiProtocol, baseUrl } = selection;
  // Pass the URL through the environment so it stays out of each child command line.
  const env = baseUrl === undefined ? process.env : { ...process.env, AIUI_BENCHMARK_API_BASE_URL: baseUrl };
  const concurrency = Number(optionValue(args, '--concurrency') ?? 4);
  if (!Number.isInteger(concurrency) || concurrency < 1 || concurrency > 32) {
    throw new Error('--concurrency must be an integer from 1 to 32');
  }
  const outputDir = path.resolve(optionValue(args, '--output-dir') || path.join(root, 'results', `run-${Date.now()}`));
  const catalog = await tasks();
  if (catalog.length === 0) throw new Error('no benchmark tasks found');

  await mkdir(path.dirname(outputDir), { recursive: true });
  await mkdir(outputDir);
  const workspaceRoot = await mkdtemp(path.join(process.env.RUNNER_TEMP || os.tmpdir(), 'aiui-bench-'));
  const startedAt = new Date().toISOString();
  let results;

  try {
    results = await runConcurrent(catalog, concurrency, async task => {
      const result = await runTask(task, workspaceRoot, outputDir, { model, provider, apiProtocol, maxSteps, env });
      process.stdout.write(`${task.id}: ${result.status}, resolved=${result.resolved}\n`);
      return result;
    });

    await cp(workspaceRoot, path.join(outputDir, 'workspaces'), { recursive: true });
  } finally {
    await rm(workspaceRoot, { recursive: true, force: true });
  }

  const summary = summarizeRuns(results, model, startedAt, new Date().toISOString(), provider);
  const report = markdownReport(summary);
  await writeFile(path.join(outputDir, 'summary.json'), `${JSON.stringify(summary, null, 2)}\n`);
  await writeFile(path.join(outputDir, 'report.md'), report);
  const outcomeText = summary.rankable ? `Resolved ${summary.resolved}/${summary.total}` : `Unranked — ${summary.invalidReason}`;
  process.stdout.write(`${outcomeText}; results: ${outputDir}\n`);
  if (summary.resolved !== summary.total) process.exitCode = 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    await main(process.argv.slice(2));
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 2;
  }
}
