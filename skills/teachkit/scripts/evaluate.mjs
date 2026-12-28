import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { git, hash, json, publicPath, snapshot, temporary, workingFile } from './teachkit.mjs';

function files(dir, prefix = '') {
  return readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name)).flatMap(entry => {
    const name = join(prefix, entry.name);
    if (entry.isDirectory()) return files(join(dir, entry.name), name);
    if (!entry.isFile()) throw new Error('Regular inputs required');
    return [[name, hash(readFileSync(join(dir, entry.name)))]];
  });
}

function stagedSkills({ baseline, skill }, dir) {
  const before = join(dir, 'before'), after = join(dir, 'after');
  snapshot(baseline, skill, before);
  // Git tracks the candidate allowlist. Do not sweep untracked notes into a live request.
  const current = git('.', 'ls-files', '-z', '--', skill + '/').split('\0').filter(Boolean);
  if (!current.includes(skill + '/SKILL.md')) throw new Error('Missing tracked Skill entry');
  for (const [file] of files(before)) publicPath(file);
  for (const file of current) {
    const dest = join(after, file.slice(skill.length + 1));
    const data = workingFile(file);
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, data, { flag: 'wx' });
  }
  return { before, after };
}

export function publicInputs(task, tracked) {
  const root = join(task.directory, 'workspace');
  const inputs = files(root);
  // A local scratch file must never ride along with an otherwise public live attempt.
  if (inputs.some(([file]) => /(^|[\\/])(\.|task\.json$|.*\.(?:infer|grade)\.json$|scenario-solutions\.json$)/i.test(file)
    || (tracked && !tracked.has(relative('.', join(root, file)).split(sep).join('/'))))) {
    throw new Error('Unexpected private file in public workspace');
  }
  return inputs;
}

// Device observations belong to exact artifacts. They never affect hidden grades.
export function deviceStatus(observations, arm, row) {
  const matching = observations.filter(o => o.arm === arm && o.task === row.task);
  if (!matching.length) return 'not-run';
  const [record] = matching;
  if (matching.length !== 1 || record.artifact !== row.artifact || !row.artifact ||
      !['passed', 'failed', 'unverified'].includes(record.status)) throw new Error('Ambiguous or stale device observation');
  return record.status;
}

// For an offline project without a reporting layer, count only outcomes its runner actually graded.
function offlineCounts(rows, total) {
  const statusCounts = { completed: 0, missing: total - rows.length, error: 0, cli_error: 0, max_steps: 0, unknown: 0 };
  for (const row of rows) statusCounts[Object.hasOwn(statusCounts, row.status) ? row.status : 'unknown']++;
  const resolved = rows.filter(row => row.status === 'completed' && row.resolved === true).length;
  return { total, statusCounts, resolved, resolvedRate: resolved / total };
}

export function summarize(planned, rows, offline, { summarizeOutcomes = offlineCounts, GRADING_VERSION }) {
  const stats = summarizeOutcomes(rows, planned.length);
  const attempts = rows.map(row => row.attemptId).filter(Boolean);
  const complete = new Set(attempts).size === attempts.length && planned.length > 0 && new Set(planned).size === planned.length && rows.length === planned.length
    && !stats.invalidReason && rows.every((row, i) => row.task === planned[i] && row.status === 'completed'
      && typeof row.resolved === 'boolean' && row.gradingVersion === GRADING_VERSION);
  return {
    ...stats, complete, rankable: complete && !offline, resolvedRate: complete ? stats.resolvedRate : null,
    invalidReason: complete ? null : stats.invalidReason || 'Incomplete or mismatched plan',
    publicPassed: rows.filter(r => r.public?.valid).length,
    notRun: stats.statusCounts.missing,
    modelFailures: rows.filter(r => r.failure === 'model').length,
    hiddenUnverified: rows.filter(r => r.unverified).length,
    device: { passed: rows.filter(r => r.device === 'passed').length,
      failed: rows.filter(r => r.device === 'failed').length,
      unverified: rows.filter(r => r.device === 'unverified').length,
      notRun: rows.filter(r => r.device === 'not-run').length }, results: rows,
  };
}

export async function evaluate(config, args, bench, offlinePolicy) {
  const { GRADING_VERSION, skillFingerprint = dir => hash(JSON.stringify(files(dir))) } = bench;
  const catalog = await bench.tasks();
  const plan = args.tasks ? args.tasks.split(',').map(id => {
    const matches = catalog.filter(t => t.id === id || t.id.split('-')[0] === id);
    if (matches.length !== 1) throw new Error('Unknown or ambiguous task');
    return matches[0];
  }) : catalog;
  if (!plan.length || plan.some(t => !t || !/^[\w-]+$/.test(t.id)) || new Set(plan.map(task => task.id)).size !== plan.length) throw new Error('Unknown or repeated task');
  const planned = plan.map(t => t.id);
  const observations = args.device ? json(args.device) : [];
  if (!Array.isArray(observations) || observations.some(o => !planned.includes(o?.task) || !['before', 'after'].includes(o.arm))) {
    throw new Error('Device observations do not match this plan');
  }
  const offline = !args.provider;
  const tracked = offline ? null : new Set(git('.', 'ls-files', '-z', '--', 'bench/tasks').split('\0'));
  const inputs = plan.map(task => publicInputs(task, tracked));
  const { meta: selection, enabled, attempt } = bench.benchmark(args, offlinePolicy);
  const runner = ['bench/src', 'bench/teachkit'].filter(existsSync).map(dir => [dir, files(dir)]);
  // Generated adapters can re-export runner modules directly from the benchmark root.
  for (const file of git('.', 'ls-files', '-z', '--', 'bench').split('\0')) {
    if (/^bench\/[\w-]+\.m?[jt]s$/.test(file) && file !== 'bench/teachkit.mjs') {
      runner.push([file, hash(workingFile(file))]);
    }
  }
  const meta = {
    ...selection, skill: config.skill, planned, gradingVersion: GRADING_VERSION,
    runner: hash(JSON.stringify(runner)),
    adapter: hash(readFileSync('bench/teachkit.mjs')),
    evaluator: hash(readFileSync(import.meta.filename)),
    catalog: hash(JSON.stringify(plan.map(({ directory, ...task }, i) => [task, inputs[i]]))),
    checkout: git('.', 'rev-parse', 'HEAD').trim(), scope: args.tasks ? 'subset' : 'catalog',
  };
  return temporary(async dir => {
    const skills = stagedSkills(config, dir);
    const arms = {};
    for (const [arm, skill] of Object.entries(skills)) {
      const fingerprint = await skillFingerprint(skill);
      const rows = [];
      for (const [index, task] of plan.entries()) {
        const workspace = join(dir, 'projects', arm, task.id);
        const row = { task: task.id, status: 'missing', resolved: false, public: null, device: 'not-run' };
        rows.push(row);
        if (!enabled) { row.reason = 'Missing provider key'; continue; }
        try {
          let verified = false;
          const checkInputs = () => {
            if (JSON.stringify(files(workspace)) !== JSON.stringify(inputs[index])) throw new Error('Workspace changed');
            verified = true;
          };
          const outcome = await attempt({ task, workspace, skill, fingerprint, checkInputs });
          if (!verified || await skillFingerprint(skill) !== fingerprint) throw new Error('Unverified inputs');
          Object.assign(row, outcome, { task: task.id, artifact: hash(JSON.stringify(files(workspace))) });
        } catch {
          row.status = 'cli_error';
          row.resolved = false;
        }
        row.device = deviceStatus(observations, arm, row);
      }
      arms[arm] = { fingerprint, ...summarize(planned, rows, offline || Boolean(args.tasks), bench) };
    }
    const complete = arms.before.complete && arms.after.complete;
    const delta = complete ? arms.after.resolvedRate - arms.before.resolvedRate : null;
    return { ...meta, arms, delta, passed: complete };
  });
}
