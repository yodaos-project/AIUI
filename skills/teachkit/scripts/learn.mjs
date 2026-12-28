import { json } from './teachkit.mjs';

const tokens = text => new Set(text.toLowerCase().match(/[a-z0-9_]{3,}/g) || []);

// Only search public catalog fields. Never log the issue text, mutations or solutions.
function locate(catalog, { task, problem = '' }) {
  if (task) return catalog.filter(t => t.id === task || t.id.split('-')[0] === task);
  const query = tokens(problem);
  const explicit = catalog.filter(t => query.has(t.id.split('-')[0]));
  if (explicit.length) return explicit;
  const scored = catalog.map(t => {
    const words = tokens(t.id + ' ' + t.description);
    return { t, score: [...query].filter(word => words.has(word)).length };
  });
  const best = Math.max(...scored.map(row => row.score));
  return scored.filter(row => best >= 2 && row.score === best).map(row => row.t);
}

export async function learn({ baseline }, args, bench) {
  const history = args.input === undefined && args.problem === undefined;
  if ((args.input && (args.case || args.problem || args.omit)) || (history && args.omit)) {
    throw new Error('Use a case, a problem with an optional omission, or one input');
  }
  if (history) {
    if (args.baseline) throw new Error('Historical cases pin their own revisions');
    if (!bench.replay) throw new Error('Use a problem or implement historical replay');
    const results = await bench.replay(args.case);
    if (!results.length) throw new Error('Unknown historical case');
    return { mode: 'replay', baseline: results.length === 1 ? results[0].revision : undefined,
      results, passed: results.every(r => r.reproduced && r.fixed) };
  }
  const entries = args.input ? json(args.input) : { problem: args.problem, task: args.case, omit: args.omit };
  const items = Array.isArray(entries) ? entries : [entries];
  if (!items.length) throw new Error('Empty feedback');
  const catalog = await bench.tasks();
  const unique = new Map();
  for (const item of items) {
    if (typeof item?.problem !== 'string' || !item.problem.trim()
        || (item.task != null && typeof item.task !== 'string')
        || (item.omit != null && (typeof item.omit !== 'string' || !item.omit.trim()))) {
      throw new Error('Expected a problem and optional task and omission strings');
    }
    const candidates = locate(catalog, item);
    const ids = candidates.map(t => t.id);
    // Equal omissions on the same task exercise one counterexample, even for different reports.
    const key = JSON.stringify([ids, item.omit, item.omit && ids.length === 1 ? '' : item.problem.trim().toLowerCase()]);
    if (!unique.has(key)) unique.set(key, { ids, omit: item.omit, reports: 0 });
    unique.get(key).reports++;
  }
  const results = [];
  for (const { ids, omit, reports } of unique.values()) {
    if (ids.length !== 1) {
      results.push({ candidates: ids, reports, status: ids.length ? 'ambiguous' : 'no-match' });
      continue;
    }
    const [task] = ids;
    const check = await bench.verify({ task, baseline, omit });
    // A related test cannot by itself establish that a new report is fixed.
    results.push({ task, reports, ...check,
      status: !check ? 'needs-fixture' : !omit ? 'related-regression' : check.fixed ? 'protected' : 'gap' });
  }
  return { mode: 'feedback', received: items.length, results,
    passed: results.every(row => row.status === 'protected' || (row.status === 'related-regression' && row.fixed)) };
}
