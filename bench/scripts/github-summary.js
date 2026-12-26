#!/usr/bin/env node
/** Combine model reports into one GitHub Actions job summary. */
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { batchOutcomes, formatCounts } from '../src/outcomes.js';
import { tasks } from '../src/schema.js';

/** Escape model names in both Markdown tables and HTML disclosure labels. */
function displayModel(model) {
  return String(model).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('|', '&#124;');
}

/** An incomplete cost estimate cannot be presented as a model average. */
function averageCost(summary) {
  const total = summary.cost?.estimatedUsd;
  return summary.total > 0 && !summary.statusCounts.missing && summary.cost?.complete && Number.isFinite(total)
    ? `$${(total / summary.total).toFixed(6)}`
    : 'N/A';
}

/** Keep the standalone report's contents while avoiding repeated page titles. */
export function markdownActionSummary(reports) {
  if (reports.length === 0) {
    return '# AIUI Coding Benchmark\n\nNo benchmark reports were produced. Check the preceding steps.\n';
  }

  const ranked = [];
  const unranked = [];
  for (const { summary, report = 'Detailed report unavailable.' } of reports) {
    const stats = batchOutcomes(summary);
    const entry = { summary: { ...summary, ...stats }, report };
    if (stats.rankable) ranked.push(entry);
    else unranked.push(entry);
  }
  ranked.sort((a, b) => b.summary.resolvedRate - a.summary.resolvedRate);
  const rows = ranked.map(({ summary }) => {
    const score = (summary.resolvedRate * 100).toFixed(1);
    return `| \`${displayModel(summary.model)}\` | ${score} | ${averageCost(summary)} | ${formatCounts(summary)} |`;
  });
  const excluded = unranked.map(({ summary }) =>
    `- \`${displayModel(summary.model)}\` — ${summary.invalidReason}. ${formatCounts(summary)}`);
  const details = [...ranked, ...unranked].flatMap(({ summary, report }) => [
    '<details>',
    `<summary>${displayModel(summary.model)} — ${summary.rankable ? `${summary.resolved}/${summary.total} resolved` : 'Unranked'}</summary>`,
    '',
    // Older reports could label an outage as 0%. Keep their task diagnostics.
    report.replace(/^# AIUI Coding Benchmark\s*\n/, '').replace(/^Resolved: .*$/m, '').trim(),
    '',
    '</details>',
    '',
  ]);

  return [
    '# AIUI Coding Benchmark',
    '',
    ...(rows.length ? [
      '| Model | Resolved | Avg. cost (USD / task) | Attempts |',
      '| --- | ---: | ---: | --- |',
      ...rows,
      '',
      'Average cost is the estimated total divided by all tasks for that model. It is N/A if any task lacks a cost estimate.',
      '',
    ] : []),
    ...(excluded.length ? ['## Unranked', '', ...excluded, ''] : []),
    '## Details',
    '',
    ...details,
  ].join('\n');
}

/** A failed setup may leave a selected model with no directory at all. */
async function readReports(directory, selected) {
  const entries = await readdir(directory, { withFileTypes: true }).catch(error => {
    if (error.code === 'ENOENT') return [];
    throw error;
  });
  const names = new Set([...selected, ...entries.filter(entry => entry.isDirectory()).map(entry => entry.name)]);
  const reports = [];
  for (const name of [...names].sort()) {
    const modelDirectory = path.join(directory, name);
    let summary;
    try {
      summary = JSON.parse(await readFile(path.join(modelDirectory, 'summary.json'), 'utf8'));
    } catch (error) {
      if (error.code !== 'ENOENT' && !(error instanceof SyntaxError)) throw error;
    }
    if (!summary?.model) {
      const total = selected.includes(name) ? (await tasks()).length : null;
      summary = { model: name, results: [], total, reportError: 'Batch summary missing or invalid' };
    }
    const report = await readFile(path.join(modelDirectory, 'report.md'), 'utf8').catch(error => {
      if (error.code === 'ENOENT') return 'Detailed report unavailable. Check the preceding steps.';
      throw error;
    });
    reports.push({ summary, report });
  }
  return reports;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const directory = path.resolve(process.argv[2] || 'bench/results/github-actions');
  process.stdout.write(markdownActionSummary(await readReports(directory, process.argv.slice(3))));
}
