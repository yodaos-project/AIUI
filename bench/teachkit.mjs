// Bind the portable TeachKit workflows to this benchmark's catalog, tools and grading contracts.
import { tasks } from './src/schema.js';
import { prepare } from './src/workspace.js';
import { infer, skillFingerprint } from './src/infer.js';
import { GRADING_VERSION } from './src/grader.js';
import { executeTool } from './src/agent-tools.js';
import { modelConfig } from './src/model-provider.js';
import { summarizeOutcomes } from './src/outcomes.js';
import { parseMaxSteps } from './src/cli-utils.js';
import { guidePath } from './teachkit/design.mjs';

export { tasks, GRADING_VERSION, skillFingerprint, summarizeOutcomes };
export { replay, verify } from './teachkit/regressions.mjs';
export { designPolicy, designTasks } from './teachkit/design.mjs';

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

export function benchmark(args, offlinePolicy) {
  const offline = !args.provider;
  if (offline && args.model) throw new Error('A live model requires an explicit provider');
  const selection = offline ? { provider: 'deepseek', model: 'offline' }
    : { provider: args.provider, model: args.model, ...(args.provider === 'custom'
      ? { apiProtocol: 'chat-completions', baseUrl: process.env.AIUI_BENCHMARK_API_BASE_URL } : {}) };
  const { model, provider, keyEnv } = modelConfig(selection);
  const apiKey = offline ? 'offline' : process.env[keyEnv];
  const skillMode = args.mode || 'inline';
  if (!['inline', 'on-demand'].includes(skillMode)) throw new Error('Unknown Skill mode');
  const maxSteps = parseMaxSteps(args['max-steps']);
  return {
    enabled: Boolean(apiKey),
    meta: {
      provider: offline ? 'scripted' : provider,
      model: offline ? (offlinePolicy ? 'design-probe' : 'no-edits') : model,
      skillMode, maxSteps,
    },
    async attempt({ task, workspace, skill, fingerprint, checkInputs }) {
      await prepare(task, workspace);
      checkInputs();
      const result = await infer(task, workspace, {
        ...selection, apiKey, maxSteps, skill, skillMode,
        ...(offline ? { fetchImpl: scripted(offlinePolicy) } : {}),
      });
      if (result.skillFingerprint !== fingerprint) throw new Error('Skill changed during run');
      const checks = result.trace.filter(step => step.tool === 'validate_workspace');
      const reads = result.trace.filter(step => step.tool === 'read_skill' && step.result.ok);
      const validation = await executeTool('validate_workspace', {}, { workspace });
      return {
        attemptId: result.attemptId, status: result.status, resolved: result.resolved,
        gradingVersion: result.grading?.gradingVersion, artifactPassed: result.grading?.resolved,
        ...(result.status === 'error' ? { failure: result.grading && result.skillFingerprint ? 'model' : 'runner' } : {}),
        public: { valid: validation.valid, issues: validation.issues.map(issue => issue.rule),
          notVerified: validation.notVerified, agentChecks: checks.length },
        entryRead: reads.some(r => r.result.value.path === 'SKILL.md'),
        designRead: reads.some(r => r.result.value.path === guidePath),
        ...details(result.grading),
      };
    },
  };
}
