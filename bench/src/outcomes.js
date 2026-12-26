/** One outcome policy for full infer traces, compact stdout and batch rows. */
export function outcome(record, allowGrade = false) {
  if (record == null) return { status: 'missing', resolved: false };
  const { status } = record;
  if (['max_steps', 'error', 'cli_error', 'missing'].includes(status)) {
    return { status, resolved: false };
  }
  // Full traces contain a separate artifact grade. Legacy compact records
  // only have the top-level boolean, which could be true even on timeout.
  const passed = record.grading === undefined ? record.resolved : record.grading?.resolved;
  if (status === 'completed' && typeof passed === 'boolean') return { status, resolved: passed };
  if (allowGrade && status === undefined && record.grading === undefined && !record.model
    && !record.output && !record.trace && !record.attemptId && typeof passed === 'boolean') {
    return { status: 'graded', resolved: passed };
  }
  return { status: 'unknown', resolved: false };
}

/** Count every planned slot. Loose CLI inputs only describe the files supplied. */
export function summarizeOutcomes(records, plannedTotal = null, allowGrade = false) {
  const planned = Number.isSafeInteger(plannedTotal) && plannedTotal >= 0;
  const total = planned ? plannedTotal : records.length;
  const statusCounts = { completed: 0, max_steps: 0, error: 0, cli_error: 0, missing: 0, unknown: 0 };
  const attempts = new Set();
  let invalidReason = null;
  let completedPassed = 0;
  let gradedPassed = 0;
  for (const record of records) {
    if (record?.attemptId) {
      if (attempts.has(record.attemptId)) invalidReason = 'Duplicate attempt ID';
      attempts.add(record.attemptId);
    }
    const { status, resolved } = outcome(record, allowGrade);
    statusCounts[status] = (statusCounts[status] || 0) + 1;
    if (resolved && status === 'completed') completedPassed++;
    if (resolved && status === 'graded') gradedPassed++;
  }
  statusCounts.missing += Math.max(0, total - records.length);
  const resolved = completedPassed + gradedPassed;
  const completedFailed = statusCounts.completed - completedPassed;
  if (records.length > total) invalidReason = 'More records than planned attempts';
  else if (!statusCounts.completed && !statusCounts.graded) invalidReason = 'No completed attempts with a known grade';
  return {
    coverage: planned ? 'planned' : 'observed-only',
    statusCounts, completedPassed, completedFailed,
    resolved, total, resolvedRate: invalidReason ? null : resolved / total,
    rankable: planned && !invalidReason && !statusCounts.graded,
    invalidReason,
  };
}

/** Recompute archived scores from per-attempt evidence, never a cached rate. */
export function batchOutcomes(summary) {
  const rows = Array.isArray(summary.results) ? summary.results : [];
  const stats = summarizeOutcomes(rows, summary.total);
  if (summary.reportError) {
    stats.invalidReason = summary.reportError;
  } else if (!Array.isArray(summary.results)) {
    stats.statusCounts.unknown = stats.total;
    stats.statusCounts.missing = 0;
    stats.invalidReason = 'Attempt statuses unavailable';
  } else if (stats.coverage !== 'planned' || summary.coverage === 'observed-only') {
    stats.coverage = 'observed-only';
    stats.invalidReason = 'Planned total unavailable';
  }
  if (stats.invalidReason) {
    stats.rankable = false;
    stats.resolvedRate = null;
  }
  return stats;
}

export function formatCounts({ statusCounts: counts, completedPassed, completedFailed }) {
  return [
    `completed ${counts.completed} (${completedPassed} passed, ${completedFailed} failed)`,
    ...['max_steps', 'error', 'cli_error', 'missing', 'unknown'].map(status => `${status} ${counts[status]}`),
  ].join(', ');
}
