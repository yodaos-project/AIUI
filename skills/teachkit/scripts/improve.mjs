import { readFileSync } from 'node:fs';
import { evaluate } from './evaluate.mjs';
import { hash } from './teachkit.mjs';

export async function improve(config, args, bench) {
  const catalog = await bench.tasks();
  if (Boolean(args.train) !== Boolean(args.holdout)) throw new Error('Set both train and holdout');
  const split = args.train
    ? { train: args.train.split(','), holdout: args.holdout.split(',') }
    : bench.designTasks(catalog);
  if (!split.train.length || !split.holdout.length) throw new Error('Empty design split');
  const ids = [...split.train, ...split.holdout];
  const report = await evaluate(config, { tasks: ids.join(','), mode: 'on-demand' }, bench, bench.designPolicy);
  // Evaluate rejects duplicates across the full plan, including mixed short and full IDs.
  const group = planned => Object.fromEntries(Object.entries(report.arms).map(([name, arm]) => {
    const rows = arm.results.filter(r => planned.includes(r.task));
    return [name, { total: rows.length, readGuide: rows.filter(r => r.designRead).length,
      requiredPassed: rows.reduce((total, r) => total + (r.required?.passed || 0), 0),
      requiredTotal: rows.reduce((total, r) => total + (r.required?.total || 0), 0),
      resolved: rows.filter(r => r.resolved).length, publicPassed: rows.filter(r => r.public?.valid).length }];
  }));
  const n = split.train.length;
  return { ...report, policy: hash(String(bench.designPolicy) + readFileSync(import.meta.filename)),
    train: group(report.planned.slice(0, n)), holdout: group(report.planned.slice(n)), blind: false };
}
