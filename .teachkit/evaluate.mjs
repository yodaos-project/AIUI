import { lstatSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { git, hash, json, snapshot, temporary } from '../skills/teachkit/scripts/teachkit.mjs';
import { tasks } from '../bench/src/schema.js';
import { prepare } from '../bench/src/workspace.js';
import { infer, skillFingerprint } from '../bench/src/infer.js';
import { GRADING_VERSION } from '../bench/src/grader.js';
import { executeTool } from '../bench/src/agent-tools.js';
import { modelConfig } from '../bench/src/model-provider.js';
import { summarizeOutcomes } from '../bench/src/outcomes.js';
import { parseMaxSteps } from '../bench/src/cli-utils.js';

function files(dir, prefix = '') {
  return readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name)).flatMap(entry => {
    const name = join(prefix, entry.name);
    if (entry.isDirectory()) return files(join(dir, entry.name), name);
    if (!entry.isFile()) throw new Error('Regular inputs required');
    return [[name, hash(readFileSync(join(dir, entry.name)))]];
  });
}

// A local provider substitute. Only the same public request a provider would see reaches the policy.
export function scripted(policy) {
  let turn = 0;
  return async (_, { body }) => {
    const { messages } = JSON.parse(body);
    const calls = policy ? policy(messages, turn) : turn === 0 ? [
      ['read_skill', { path: 'SKILL.md' }], ['list_workspace'], ['validate_workspace'],
    ] : [];
    const tool_calls = calls.map(([name, args = {}], i) => ({
      id: 'call_' + turn + '_' + i, type: 'function', function: { name, arguments: JSON.stringify(args) },
    }));
    turn++;
    return Response.json({ choices: [{
      finish_reason: calls.length ? 'tool_calls' : 'stop',
      message: { role: 'assistant', content: '', tool_calls },
    }] });
  };
}

function stagedSkills(config, dir) {
  const before = join(dir, 'before'), after = join(dir, 'after');
  snapshot(config.baseline, config.skill, before);
  // Do not copy an entire working directory, which may include stray notes or results.
  const paths = new Set([...files(before).map(([file]) => file), ...config.newSkillFiles]);
  for (const file of paths) {
    if (file.split(/[\\/]/).some(part => !part || part === '..' || part.startsWith('.'))) {
      throw new Error('Invalid Skill file');
    }
    const src = join(config.skill, file);
    if (file.split('/').some((_, i, parts) => lstatSync(join(config.skill, ...parts.slice(0, i + 1))).isSymbolicLink())) {
      throw new Error('Skill links forbidden');
    }
    const dest = join(after, file);
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, readFileSync(src), { flag: 'wx' });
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

function details(grading) {
  if (!grading) return { unverified: true, failed: ['grading'] };
  const groups = ['required', 'regression', 'constraints'];
  return {
    required: { passed: grading.required.passed, total: grading.required.total },
    regression: { passed: grading.regression.passed, total: grading.regression.total },
    unverified: groups.some(key => grading[key].unverified > 0),
    failed: [...new Set(groups.flatMap(key => grading[key].checks.filter(c => c.passed !== true).map(c => key + '/' + c.id))
      .concat(grading.constraints.details.map(item => item.rule)))],
  };
}

export function summarize(planned, rows, offline) {
  const stats = summarizeOutcomes(rows, planned.length);
  const complete = new Set(planned).size === planned.length && rows.length === planned.length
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

export async function evaluate(config, args, offlinePolicy) {
  const catalog = await tasks();
  const plan = args.tasks ? args.tasks.split(',').map(id => catalog.find(t => t.id === id || t.id.split('-')[0] === id)) : catalog;
  if (plan.some(t => !t) || new Set(plan).size !== plan.length) throw new Error('Unknown or repeated task');
  const planned = plan.map(t => t.id);
  const observations = args.device ? json(args.device) : [];
  if (!Array.isArray(observations) || observations.some(o => !planned.includes(o?.task) || !['before', 'after'].includes(o.arm))) {
    throw new Error('Device observations do not match this plan');
  }
  const offline = !args.provider;
  const tracked = offline ? null : new Set(git('.', 'ls-files', '-z', '--', 'bench/tasks').split('\0'));
  const inputs = plan.map(task => publicInputs(task, tracked));
  if (offline && args.model) throw new Error('A live model requires an explicit provider');
  const selection = offline ? { provider: 'deepseek', model: 'offline' }
    : { provider: args.provider, model: args.model, ...(args.provider === 'custom'
      ? { apiProtocol: 'chat-completions', baseUrl: process.env.AIUI_BENCHMARK_API_BASE_URL } : {}) };
  const { model, provider, keyEnv } = modelConfig(selection);
  const apiKey = offline ? 'offline' : process.env[keyEnv];
  const skillMode = args.mode || 'inline';
  if (!['inline', 'on-demand'].includes(skillMode)) throw new Error('Unknown Skill mode');
  const maxSteps = parseMaxSteps(args['max-steps']);
  const meta = {
    provider: offline ? 'scripted' : provider, model: offline ? (offlinePolicy ? 'design-probe' : 'no-edits') : model,
    skillMode, maxSteps, planned, gradingVersion: GRADING_VERSION,
    runner: hash(JSON.stringify(files('bench/src'))),
    adapter: hash(readFileSync(import.meta.filename)),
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
        if (!apiKey) { row.reason = 'Missing provider key'; continue; }
        try {
          await prepare(task, workspace);
          if (JSON.stringify(files(workspace)) !== JSON.stringify(inputs[index])) throw new Error('Workspace changed');
          const result = await infer(task, workspace, {
            ...selection, apiKey, maxSteps, skill, skillMode,
            ...(offline ? { fetchImpl: scripted(offlinePolicy) } : {}),
          });
          const checks = result.trace.filter(step => step.tool === 'validate_workspace');
          const reads = result.trace.filter(step => step.tool === 'read_skill' && step.result.ok);
          const validation = await executeTool('validate_workspace', {}, { workspace });
          Object.assign(row, {
            artifact: hash(JSON.stringify(files(workspace))),
            attemptId: result.attemptId, status: result.status, resolved: result.resolved,
            gradingVersion: result.grading?.gradingVersion, artifactPassed: result.grading?.resolved,
            ...(result.status === 'error' ? { failure: result.grading && result.skillFingerprint ? 'model' : 'runner' } : {}),
            public: { valid: validation.valid, issues: validation.issues.map(issue => issue.rule),
              notVerified: validation.notVerified, agentChecks: checks.length },
            entryRead: reads.some(r => r.result.value.path === 'SKILL.md'),
            designRead: reads.some(r => r.result.value.path === config.design.guide),
            ...details(result.grading),
          });
          if (result.skillFingerprint !== fingerprint) throw new Error('Skill changed during run');
        } catch {
          row.status = 'cli_error';
          row.resolved = false;
        }
        row.device = deviceStatus(observations, arm, row);
      }
      arms[arm] = { fingerprint, ...summarize(planned, rows, offline || Boolean(args.tasks)) };
    }
    const complete = arms.before.complete && arms.after.complete;
    const delta = complete ? arms.after.resolvedRate - arms.before.resolvedRate : null;
    return { ...meta, arms, delta, passed: complete };
  });
}
