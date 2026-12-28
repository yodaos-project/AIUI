/**
 * Model tool-calling driver. Each infer run sees one task description, a
 * prepared workspace, and the selected aiui-dev skill. The trace records
 * model/tool traffic without saving or exposing the API key.
 * @module infer
 */
import { createHash, randomUUID } from 'node:crypto';
import { readFile, readdir, realpath } from 'node:fs/promises';
import path from 'node:path';
import { executeTool, toolDefinitions } from './agent-tools.js';
import { grade } from './grader.js';
import { chatCompletions, modelConfig, openaiCompletion } from './model-provider.js';
import { outcome } from './outcomes.js';
import { estimateRequestCost, PRICING_AS_OF, PRICING_SOURCE } from './pricing.js';

const API_URL = 'https://api.deepseek.com/chat/completions';
/** Normalize Error and non-Error throws before putting them in a result. */
const errorText = error => String(error?.message ?? error);

/**
 * Hash sorted skill-relative paths and contents, excluding symlinks. This
 * identifies the exact skill revision supplied to an infer run.
 * @returns {Promise<string>} SHA-256 fingerprint prefixed with sha256:.
 */
export async function skillFingerprint(skill) {
  const hash = createHash('sha256');

  async function visit(directory, prefix = '') {
    const entries = await readdir(directory, { withFileTypes: true });
    entries.sort((a, b) => a.name.localeCompare(b.name));

    for (const entry of entries) {
      if (entry.isSymbolicLink()) continue;
      const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        await visit(path.join(directory, entry.name), relative);
      } else if (entry.isFile()) {
        hash.update(relative);
        hash.update('\0');
        hash.update(await readFile(path.join(directory, entry.name)));
      }
    }
  }

  await visit(skill);
  return `sha256:${hash.digest('hex')}`;
}

/**
 * Make one non-streaming Chat Completions request with the workspace tools.
 * @param {{apiKey: string, model: string, messages: object[], fetchImpl?: typeof fetch}} options
 * @returns {Promise<{message: object, finishReason: string, usage: object | null, requestedAt: Date}>}
 * @throws {Error} On HTTP failure or an unsupported response shape.
 */
export async function deepseekCompletion({ apiKey, model, messages, fetchImpl = fetch }) {
  const requestedAt = new Date();
  const response = await fetchImpl(API_URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      messages,
      tools: toolDefinitions,
      tool_choice: 'auto',
      thinking: { type: 'disabled' },
      max_tokens: 4096,
      stream: false,
    }),
    signal: AbortSignal.timeout(120_000),
  });
  if (!response.ok) throw new Error(`DeepSeek API returned HTTP ${response.status}`);

  const body = await response.json();
  const choice = body.choices?.[0];
  if (!choice?.message || !['stop', 'tool_calls'].includes(choice.finish_reason)) {
    throw new Error(`DeepSeek returned unsupported finish reason: ${choice?.finish_reason ?? 'missing'}`);
  }
  return { message: choice.message, finishReason: choice.finish_reason, usage: body.usage || null, requestedAt };
}

/** Convert a tool exception into a response the model can inspect and repair. */
async function executeToolCall(call, context) {
  try {
    const args = JSON.parse(call.function?.arguments || '{}');
    const value = await executeTool(call.function?.name, args, context);
    if (call.function?.name === 'validate_workspace') {
      for (const issue of value.issues) {
        issue.message = issue.message.replaceAll(context.workspace, '[workspace]').replaceAll(process.execPath, '[node]');
      }
    }
    return { ok: true, value };
  } catch (error) {
    return { ok: false, error: error.code || errorText(error)
      .replaceAll(context.workspace, '[workspace]').replaceAll(context.skill, '[skill]') };
  }
}

/**
 * Run one task for at most maxSteps assistant turns, then grade the resulting
 * workspace and fingerprint its skill. Provider, grader, and fingerprint
 * failures become status:error records; reaching the limit yields max_steps.
 * Grading may be null only when grading itself fails. The API key is used only
 * in request headers and never copied into trace/result fields.
 *
 * @param {{id: string, description: string}} task Loaded task.
 * @param {string} workspace Prepared project root.
 * @param {{apiKey: string, model?: string, provider?: string, apiProtocol?: string, baseUrl?: string, skill: string, skillMode?: 'inline'|'on-demand', maxSteps?: number, fetchImpl?: typeof fetch}} options
 * @returns {Promise<object>} Trace, token usage, status, grading, and metadata.
 */
export async function infer(task, workspace, { apiKey, skill, skillMode = 'inline', maxSteps = 30, fetchImpl = fetch, ...options }) {
  const config = modelConfig(options);
  if (!apiKey) throw new Error(`${config.keyEnv} is required for infer`);
  if (!Number.isInteger(maxSteps) || maxSteps < 1 || maxSteps > 100) {
    throw new Error('maxSteps must be between 1 and 100');
  }

  const startedAt = new Date().toISOString();
  const skillRoot = await realpath(skill);
  const workspaceRoot = await realpath(workspace);
  if (!['inline', 'on-demand'].includes(skillMode)) throw new Error('invalid skill mode');
  const skillText = skillMode === 'inline' ? await readFile(path.join(skillRoot, 'SKILL.md'), 'utf8')
    : 'Use read_skill with path SKILL.md to consult the entrypoint on demand.';
  const isOpenAI = config.provider === 'openai';
  const hasPublicPricing = config.provider === 'deepseek';
  const requestCompletion = { deepseek: deepseekCompletion, openai: openaiCompletion, custom: chatCompletions }[config.provider];
  const messages = [
    { role: isOpenAI ? 'developer' : 'system', content: 'You are an AIUI coding agent. Work only through the provided workspace and skill tools. Read relevant skill references before coding. Never assume browser or Mini Program APIs are available. You cannot see benchmark grading rules. Use delete_workspace to remove obsolete or temporary files, and validate_workspace for the available public source and syntax checks. There is no shell, test runner, build command, runtime preview, or device tool; do not create helper scripts you cannot execute. After the requested edits and available checks are complete, finish with a concise summary and report unavailable execution or visual checks as unverified.' },
    { role: 'user', content: `Task: ${task.description}\n\nEvery declared page must resolve to a non-blank AIX tool description. Set a page description or provide a navigationBarTitleText when description is missing or null.\n\nAIUI skill entrypoint:\n${skillText}\n\nUse list_skill/read_skill for linked references. Use list_workspace/read_workspace/write_workspace for project files.` },
  ];
  const trace = [];
  const usage = { promptTokens: 0, completionTokens: 0, promptCacheHitTokens: 0, promptCacheMissTokens: 0 };
  const cost = {
    currency: 'USD',
    estimatedUsd: 0,
    knownUsd: 0,
    complete: true,
    pricedRequests: 0,
    unpricedRequests: 0,
    pricingSource: hasPublicPricing ? PRICING_SOURCE : null,
    pricingAsOf: hasPublicPricing ? PRICING_AS_OF : null,
  };
  let status = 'max_steps';
  let finalMessage = '';
  let errorMessage;
  let steps = 0;

  for (let step = 1; step <= maxSteps; step++) {
    let completion;
    try {
      completion = await requestCompletion({ endpoint: config.endpoint, apiKey, model: config.model, messages, fetchImpl });
    } catch (error) {
      status = 'error';
      errorMessage = errorText(error);
      cost.complete = false;
      cost.unpricedRequests++;
      break;
    }
    steps++;

    usage.promptTokens += completion.usage?.prompt_tokens || 0;
    usage.completionTokens += completion.usage?.completion_tokens || 0;
    const cacheHit = completion.usage?.prompt_cache_hit_tokens
      ?? completion.usage?.prompt_tokens_details?.cached_tokens;
    const cacheMiss = completion.usage?.prompt_cache_miss_tokens
      ?? (Number.isInteger(cacheHit) ? completion.usage.prompt_tokens - cacheHit : undefined);
    usage.promptCacheHitTokens += cacheHit ?? 0;
    usage.promptCacheMissTokens += cacheMiss ?? 0;
    const requestCost = hasPublicPricing ? estimateRequestCost({
      model: config.model, usage: completion.usage, at: completion.requestedAt,
    }) : null;
    if (requestCost) {
      cost.knownUsd += requestCost.estimatedUsd;
      cost.pricedRequests++;
    } else {
      cost.complete = false;
      cost.unpricedRequests++;
    }
    const assistant = completion.message;
    const calls = assistant.tool_calls || [];

    trace.push({
      step,
      assistant: assistant.content || '',
      toolCalls: calls.map(call => ({
        id: call.id,
        name: call.function?.name,
        arguments: call.function?.arguments,
      })),
      usage: completion.usage,
      cost: requestCost,
    });
    if (!calls.length) {
      if (completion.finishReason !== 'stop') {
        status = 'error';
        errorMessage = `${config.label} stopped without a final answer`;
        break;
      }
      status = 'completed';
      finalMessage = assistant.content || '';
      break;
    }

    if (isOpenAI) {
      // Replay every item in order, including reasoning and assistant phases.
      for (const item of completion.output) messages.push(item);
    } else {
      messages.push({ role: 'assistant', content: assistant.content || '', tool_calls: calls });
    }
    for (const call of calls) {
      const result = await executeToolCall(call, { workspace: workspaceRoot, skill: skillRoot });
      trace.push({ step, tool: call.function?.name, arguments: call.function?.arguments, result });
      const output = JSON.stringify(result);
      messages.push(isOpenAI
        ? { type: 'function_call_output', call_id: call.id, output }
        : { role: 'tool', tool_call_id: call.id, content: output });
    }
  }

  if (!cost.complete) cost.estimatedUsd = null;
  else cost.estimatedUsd = cost.knownUsd;

  let grading = null;
  let fingerprint = null;
  try {
    grading = await grade(task, workspaceRoot);
  } catch (error) {
    status = 'error';
    errorMessage = [errorMessage, `grading failed: ${errorText(error)}`].filter(Boolean).join('; ');
  }
  try {
    fingerprint = await skillFingerprint(skillRoot);
  } catch (error) {
    status = 'error';
    errorMessage = [errorMessage, `skill fingerprint failed: ${errorText(error)}`].filter(Boolean).join('; ');
  }

  return {
    schemaVersion: 1,
    attemptId: randomUUID(),
    task: task.id,
    provider: config.provider,
    model: config.model,
    workspace: workspaceRoot,
    startedAt,
    finishedAt: new Date().toISOString(),
    skillFingerprint: fingerprint,
    skillMode,
    ...outcome({ status, grading }),
    ...(errorMessage ? { error: errorMessage } : {}),
    steps,
    usage,
    cost,
    finalMessage,
    grading,
    trace,
  };
}
