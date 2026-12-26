/** Input handling for bench summary. Batch reports are never individual attempts. */
import { readFile, realpath } from 'node:fs/promises';
import path from 'node:path';
import { batchOutcomes, summarizeOutcomes } from './outcomes.js';

async function readResult(file) {
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return { status: 'missing' };
    if (error instanceof SyntaxError) return { status: 'unknown' };
    throw error;
  }
}

/** The same task may have many independent runs, but only one vote per attempt. */
async function checkDuplicates(inputs) {
  const seen = new Set();
  for (const { file, record } of inputs) {
    const keys = [file];
    if (record?.attemptId) keys.push(`id:${record.attemptId}`);
    // Older compact records point to the corresponding full trace.
    if (!record?.attemptId && typeof record?.output === 'string') {
      keys.push(await realpath(record.output).catch(() => path.resolve(record.output)));
    }
    if (!record?.attemptId && record?.workspace && record.startedAt) {
      keys.push(`run:${record.workspace}:${record.startedAt}`);
    }
    for (const key of keys) {
      if (seen.has(key)) throw new Error(`duplicate summary input or attempt: ${file}`);
      seen.add(key);
    }
  }
}

/** A run-all glob omits CLI failures with no trace. Recover slots from its manifest. */
async function batchForTraces(inputs) {
  const directory = path.dirname(inputs[0].file);
  if (!inputs.every(({ file }) => path.dirname(file) === directory && /\.(infer|stdout)\.json$/.test(file))) return;
  const batch = await readResult(path.join(directory, 'summary.json'));
  if (!batch?.model || !Array.isArray(batch.results)) return;
  const byTask = new Map();
  for (const { file, record } of inputs) {
    const task = path.basename(file).replace(/\.(infer|stdout)\.json$/, '');
    if (byTask.has(task) || (record?.task && record.task !== task)) throw new Error(`duplicate or mismatched batch task: ${task}`);
    byTask.set(task, record);
  }
  const results = batch.results.map(row => {
    const trace = byTask.get(row?.task);
    byTask.delete(row?.task);
    if (row?.attemptId && trace?.attemptId && row.attemptId !== trace.attemptId) {
      throw new Error(`trace does not match batch attempt: ${row.task}`);
    }
    if (row?.status === 'cli_error') return row;
    return { task: row?.task, ...(trace ?? { status: 'missing' }) };
  });
  if (byTask.size) throw new Error('trace outside the batch plan');
  return { ...batch, results };
}

export async function summarizeFiles(files) {
  if (!files.length) throw new Error('summary requires result JSON files');
  const inputs = await Promise.all(files.map(async file => ({
    file: await realpath(file).catch(() => path.resolve(file)),
    record: await readResult(file),
  })));
  await checkDuplicates(inputs);
  const aggregate = inputs.find(({ record }) => record?.results !== undefined
    || (typeof record?.resolved === 'number' && record.total !== undefined));
  if (aggregate && (files.length !== 1 || !aggregate.record.model)) {
    throw new Error('use one run-all summary.json alone, or supply individual grade or infer records');
  }
  const batch = aggregate?.record ?? await batchForTraces(inputs);
  const results = batch ? (Array.isArray(batch.results) ? batch.results : []) : inputs.map(({ record }) => record);
  const stats = batch ? batchOutcomes(batch) : summarizeOutcomes(results, null, true);
  const { resolved, total, resolvedRate, invalidReason } = stats;
  const knownUsd = results.reduce((total, result) => total + (result?.cost?.knownUsd || 0), 0);
  const taskCosts = results.map((result, index) => ({
    task: result?.task || (batch ? `attempt-${index + 1}` : path.basename(inputs[index].file, '.json')),
    estimatedUsd: result?.cost?.complete ? result.cost.estimatedUsd : null,
  }));
  const unpricedTasks = taskCosts.filter(result => result.estimatedUsd === null).length + Math.max(0, total - results.length);
  const estimatedUsd = unpricedTasks ? null : knownUsd;
  const rate = invalidReason ? `Unranked — ${invalidReason}` : `Resolved Rate: ${(resolvedRate * 100).toFixed(1)}%`;
  const scope = stats.statusCounts.graded ? `${stats.coverage}, includes artifact grades` : stats.coverage;
  return {
    ...stats,
    cost: { currency: 'USD', estimatedUsd, knownUsd, complete: unpricedTasks === 0, unpricedTasks, taskCosts },
    display: `Resolved: ${resolved} / ${total} (${scope})\n${rate}\nEstimated API cost (USD): ${estimatedUsd === null ? 'N/A' : `$${estimatedUsd.toFixed(6)}`}`,
  };
}
