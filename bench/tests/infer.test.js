import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { getTask, root } from '../src/schema.js';
import { prepare } from '../src/workspace.js';
import { executeTool } from '../src/agent-tools.js';
import { infer } from '../src/infer.js';

async function withWorkspace(callback) {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'aiui-infer-test-'));
  const workspace = path.join(directory, 'workspace');
  const task = await getTask('001-create-page');
  try { await prepare(task, workspace); return await callback(task, workspace, directory); }
  finally { await rm(directory, { recursive: true, force: true }); }
}

const solution = `<script def>{"navigationBarTitleText":"Hello"}</script>
<script setup>export default { data: { message: 'Hello AIUI' } };</script>
<page><view><text>{{message}}</text></view></page>
<style>.root { display: flex; }</style>`;

test('DeepSeek infer writes workspace through tools then grades it', async () => withWorkspace(async (task, workspace) => {
  const requests = [];
  const replies = [
    { choices: [{ finish_reason: 'tool_calls', message: { role: 'assistant', content: '', tool_calls: [{ id: 'call_1', type: 'function', function: { name: 'write_workspace', arguments: JSON.stringify({ path: 'pages/index/index.ink', content: solution }) } }] } }], usage: { prompt_tokens: 100, prompt_cache_hit_tokens: 20, prompt_cache_miss_tokens: 80, completion_tokens: 20 } },
    { choices: [{ finish_reason: 'stop', message: { role: 'assistant', content: 'Done.' } }], usage: { prompt_tokens: 120, prompt_cache_hit_tokens: 40, prompt_cache_miss_tokens: 80, completion_tokens: 5 } },
  ];
  const fetchImpl = async (url, options) => {
    requests.push({ url, options });
    return { ok: true, json: async () => replies.shift() };
  };
  const result = await infer(task, workspace, { apiKey: 'test-key', model: 'deepseek-v4-pro', skill: path.resolve(root, '../skills/aiui-dev'), fetchImpl });
  assert.equal(result.status, 'completed');
  assert.equal(result.grading.resolved, true);
  assert.equal(result.model, 'deepseek-v4-pro');
  assert.equal(JSON.parse(requests[0].options.body).model, 'deepseek-v4-pro');
  assert.equal(result.usage.promptTokens, 220);
  assert.equal(result.usage.promptCacheHitTokens, 60);
  assert.equal(result.usage.promptCacheMissTokens, 160);
  assert.equal(result.cost.currency, 'USD');
  assert.equal(result.cost.complete, true);
  assert.equal(result.cost.pricedRequests, 2);
  assert.ok(result.cost.estimatedUsd > 0);
  assert.equal(result.cost.estimatedUsd, result.trace.filter(entry => entry.cost).reduce((total, entry) => total + entry.cost.estimatedUsd, 0));
  assert.equal(requests.length, 2);
  assert.equal(JSON.parse(requests[1].options.body).messages.at(-1).role, 'tool');
  assert.ok(!JSON.stringify(result).includes('test-key'));
  assert.equal(await readFile(path.join(workspace, 'pages/index/index.ink'), 'utf8'), solution);
}));

test('OpenAI replays Responses items and matches tool outputs to call IDs', async () => withWorkspace(async (task, workspace) => {
  const reasoning = { type: 'reasoning', id: 'rs_1', summary: [], encrypted_content: 'encrypted-test-state' };
  const commentary = {
    type: 'message', id: 'msg_1', role: 'assistant', phase: 'commentary',
    content: [{ type: 'output_text', text: 'Writing the Page.' }],
  };
  const write = {
    type: 'function_call', id: 'fc_1', call_id: 'call_1', name: 'write_workspace',
    arguments: JSON.stringify({ path: 'pages/index/index.ink', content: solution }),
  };
  const validate = { type: 'function_call', id: 'fc_2', call_id: 'call_2', name: 'validate_workspace', arguments: '{}' };
  const requests = [];
  const replies = [
    { status: 'completed', output: [{ ...reasoning, created_by: 'agent_1' }, commentary, write, validate], usage: {
      input_tokens: 150, input_tokens_details: { cached_tokens: 100 }, output_tokens: 30, output_tokens_details: { reasoning_tokens: 10 },
    } },
    { status: 'completed', output: [commentary, {
      type: 'message', role: 'assistant', phase: 'final_answer',
      content: [{ type: 'output_text', text: 'Done.' }],
    }], usage: { input_tokens: 200, input_tokens_details: { cached_tokens: 150 }, output_tokens: 5 } },
  ];
  const result = await infer(task, workspace, {
    apiKey: 'test-key',
    model: 'gpt-6.2-sol',
    skill: path.resolve(root, '../skills/aiui-dev'),
    fetchImpl: async (url, options) => {
      requests.push(JSON.parse(options.body));
      assert.equal(url, 'https://api.openai.com/v1/responses');
      assert.equal(options.headers.Authorization, 'Bearer test-key');
      return { ok: true, json: async () => replies.shift() };
    },
  });
  assert.equal(result.status, 'completed', result.error);
  assert.equal(result.grading.resolved, true);
  assert.equal(result.provider, 'openai');
  assert.equal(result.finalMessage, 'Done.');
  assert.equal(result.steps, 2);
  assert.deepEqual(result.usage, {
    promptTokens: 350, completionTokens: 35, promptCacheHitTokens: 250, promptCacheMissTokens: 100,
  });
  assert.equal(result.cost.estimatedUsd, null);
  assert.equal(result.cost.pricingSource, null);
  assert.equal(result.trace[0].usage.completion_tokens_details.reasoning_tokens, 10);
  assert.ok(!JSON.stringify(result).includes('test-key'));
  assert.ok(!JSON.stringify(result).includes(reasoning.encrypted_content));
  assert.equal(requests[0].model, 'gpt-6.2-sol');
  assert.equal(requests[0].store, false);
  assert.equal(requests[0].input[0].role, 'developer');
  assert.ok(requests[0].tools.every(tool => tool.type === 'function' && tool.strict && tool.name && !tool.function));
  assert.deepEqual(requests[1].input.slice(0, 6), [...requests[0].input, reasoning, commentary, write, validate]);
  const outputs = requests[1].input.slice(6);
  assert.deepEqual(outputs.map(({ type, call_id }) => [type, call_id]), [
    ['function_call_output', 'call_1'], ['function_call_output', 'call_2'],
  ]);
  assert.equal(JSON.parse(outputs[0].output).ok, true);
  assert.equal(JSON.parse(outputs[1].output).value.valid, true);
}));

test('gateway infer uses the configured base and model and replays Chat Completions tools', async () => withWorkspace(async (task, workspace) => {
  const baseUrl = 'https://gateway.example.test/api/v1/';
  const toolCall = {
    id: 'call_1', type: 'function',
    function: { name: 'write_workspace', arguments: JSON.stringify({ path: 'pages/index/index.ink', content: solution }) },
  };
  const replies = [
    { finish_reason: 'tool_calls', message: { role: 'assistant', content: null, tool_calls: [toolCall] } },
    { finish_reason: 'stop', message: { role: 'assistant', content: 'Done.' } },
  ];
  const requests = [];
  const result = await infer(task, workspace, {
    provider: 'custom', apiProtocol: 'chat-completions', model: 'gpt-custom-alias', baseUrl, apiKey: 'fixture-gateway-key',
    skill: path.resolve(root, '../skills/aiui-dev'),
    fetchImpl: async (url, options) => {
      assert.equal(url, baseUrl + 'chat/completions');
      assert.equal(options.redirect, 'error');
      assert.equal(options.headers.Authorization, 'Bearer fixture-gateway-key');
      requests.push(JSON.parse(options.body));
      return Response.json({ choices: [replies.shift()], usage: { prompt_tokens: 30, completion_tokens: 5 } });
    },
  });
  assert.equal(result.status, 'completed', result.error);
  assert.equal(result.grading.resolved, true);
  assert.equal(result.provider, 'custom');
  assert.equal(result.model, 'gpt-custom-alias');
  assert.equal(requests[0].model, result.model);
  assert.equal(requests[0].messages[0].role, 'system');
  assert.ok(requests[0].tools.some(tool => tool.function.name === 'write_workspace'));
  assert.deepEqual(requests[1].messages.at(-2).tool_calls, [toolCall]);
  assert.equal(requests[1].messages.at(-1).tool_call_id, toolCall.id);
  assert.equal(JSON.parse(requests[1].messages.at(-1).content).ok, true);
  assert.equal(result.usage.promptTokens, 60);
  assert.equal(result.cost.estimatedUsd, null);
  assert.equal(result.cost.pricingSource, null);
  assert.ok(!JSON.stringify(result).includes(baseUrl));
  assert.ok(!JSON.stringify(result).includes('fixture-gateway-key'));
}));

test('gateway errors omit private request and response details', async () => withWorkspace(async (task, workspace) => {
  const options = {
    provider: 'custom', apiProtocol: 'chat-completions', model: 'custom-model', baseUrl: 'https://gateway.example.test/v1',
    apiKey: 'fixture-gateway-key', skill: path.resolve(root, '../skills/aiui-dev'),
  };
  const fixtures = [
    [() => { throw new Error(options.baseUrl); }, 'Chat Completions gateway request failed'],
    [() => new Response(options.apiKey, { status: 401 }), 'Chat Completions gateway returned HTTP 401'],
    [() => new Response(options.apiKey), 'Chat Completions gateway returned an unsupported response'],
  ];
  for (const [fetchImpl, expected] of fixtures) {
    const result = await infer(task, workspace, { ...options, fetchImpl });
    assert.equal(result.status, 'error');
    assert.equal(result.error, expected);
    assert.equal(result.steps, 0);
  }
}));

test('OpenAI incomplete responses do not execute partial tool calls', async () => withWorkspace(async (task, workspace) => {
  const page = path.join(workspace, 'pages/index/index.ink');
  const result = await infer(task, workspace, {
    apiKey: 'test-key', provider: 'openai', skill: path.resolve(root, '../skills/aiui-dev'),
    fetchImpl: async () => ({ ok: true, json: async () => ({
      status: 'incomplete',
      incomplete_details: { reason: 'max_output_tokens' },
      output: [{
        type: 'function_call', call_id: 'call_1', name: 'write_workspace',
        arguments: JSON.stringify({ path: 'pages/index/index.ink', content: solution }),
      }],
    }) }),
  });
  assert.equal(result.model, 'gpt-6.2-sol');
  assert.equal(result.status, 'error');
  assert.match(result.error, /max_output_tokens/);
  await assert.rejects(readFile(page), { code: 'ENOENT' });
}));

test('infer can remove obsolete files, validate public source, and finish without a shell', async () => withWorkspace(async (task, workspace) => {
  await mkdir(path.join(workspace, 'pages/index'), {recursive: true});
  await writeFile(path.join(workspace, 'pages/index/index.js'), 'obsolete');
  const operations = [
    ['delete_workspace', {path: 'pages/index/index.js'}],
    ['write_workspace', {path: 'pages/index/index.ink', content: solution}],
    ['validate_workspace', {}],
  ];
  let validated;
  const fetchImpl = async (_, options) => {
    const request = JSON.parse(options.body);
    assert.match(request.messages[0].content, /no shell, test runner/);
    if (operations.length) {
      const [name, args] = operations.shift();
      return {ok: true, json: async () => ({choices: [{finish_reason: 'tool_calls', message: {tool_calls: [{id: name, type: 'function', function: {name, arguments: JSON.stringify(args)}}]}}]})};
    }
    validated = JSON.parse(request.messages.at(-1).content);
    return {ok: true, json: async () => ({choices: [{finish_reason: 'stop', message: {content: 'Static checks passed; device rendering unverified.'}}]})};
  };
  const result = await infer(task, workspace, {apiKey: 'test-key', skill: path.resolve(root, '../skills/aiui-dev'), fetchImpl});
  assert.equal(validated.value.valid, true);
  assert.equal(validated.value.grading, undefined);
  assert.equal(result.status, 'completed');
  assert.equal(result.steps, 4);
  assert.equal(result.grading.resolved, true);
  assert.equal(result.grading.gradingVersion, 2);
}));

test('agent tools reject traversal and symlink writes', async () => withWorkspace(async (_, workspace, directory) => {
  const options = { workspace, skill: path.resolve(root, '../skills/aiui-dev') };
  await assert.rejects(executeTool('write_workspace', { path: '../escape', content: 'x' }, options), /project-relative/);
  await symlink(directory, path.join(workspace, 'outside'));
  await assert.rejects(executeTool('write_workspace', { path: 'outside/escape', content: 'x' }, options), /symlinks/);
  await assert.rejects(executeTool('read_workspace', { path: 'outside/escape' }, options), /symlink outside/);
}));

test('workspace listing marks truncation only after a 201st file', async () => {
  const workspace = await mkdtemp(path.join(os.tmpdir(), 'aiui-list-test-'));
  const options = { workspace, skill: workspace };
  try {
    await mkdir(path.join(workspace, 'empty'));
    await symlink(workspace, path.join(workspace, 'linked'));
    for (let index = 0; index < 201; index++) {
      await writeFile(path.join(workspace, `file-${String(index).padStart(3, '0')}.txt`), 'x');
      if (index === 198 || index === 199 || index === 200) {
        const listing = await executeTool('list_workspace', {}, options);
        assert.equal(listing.files.length, Math.min(index + 1, 200));
        assert.equal(listing.truncated, index === 200);
      }
    }
  } finally { await rm(workspace, { recursive: true, force: true }); }
});

test('provider failure is recorded without pretending the task completed', async () => withWorkspace(async (task, workspace) => {
  let request;
  const result = await infer(task, workspace, { apiKey: 'test-key', skill: path.resolve(root, '../skills/aiui-dev'), fetchImpl: async (_, options) => { request = JSON.parse(options.body); return { ok: false, status: 401 }; } });
  assert.equal(result.status, 'error');
  assert.equal(result.error, 'DeepSeek API returned HTTP 401');
  assert.equal(result.grading.resolved, false);
  assert.equal(result.cost.complete, false);
  assert.equal(result.cost.estimatedUsd, null);
  assert.equal(request.model, 'deepseek-flash');
  assert.deepEqual(request.thinking, { type: 'disabled' });
}));

test('non-Error provider throws retain a diagnostic', async () => withWorkspace(async (task, workspace) => {
  const result = await infer(task, workspace, { apiKey: 'test-key', skill: path.resolve(root, '../skills/aiui-dev'), fetchImpl: async () => { throw 'transport reset'; } });
  assert.equal(result.status, 'error');
  assert.equal(result.error, 'transport reset');
  assert.equal(result.grading.resolved, false);
}));

test('grader failures become recorded errors with absent grading', async () => withWorkspace(async (task, workspace) => {
  const malformed = { ...task, grading: { required: [{ id: 'bad', type: 'unknown' }], regression: [], constraints: [] } };
  const fetchImpl = async () => ({ ok: true, json: async () => ({ choices: [{ finish_reason: 'stop', message: { role: 'assistant', content: 'Done.' } }] }) });
  const result = await infer(malformed, workspace, { apiKey: 'test-key', skill: path.resolve(root, '../skills/aiui-dev'), fetchImpl });
  assert.equal(result.status, 'error');
  assert.match(result.error, /grading failed: unsupported check type: unknown/);
  assert.equal(result.grading, null);
}));

test('skill fingerprint failures become recorded errors', async () => withWorkspace(async (task, workspace, directory) => {
  const skill = path.join(directory, 'skill');
  await mkdir(skill);
  await writeFile(path.join(skill, 'SKILL.md'), '# Skill');
  const fetchImpl = async () => { await rm(skill, { recursive: true }); return { ok: true, json: async () => ({ choices: [{ finish_reason: 'stop', message: { role: 'assistant', content: 'Done.' } }] }) }; };
  const result = await infer(task, workspace, { apiKey: 'test-key', skill, fetchImpl });
  assert.equal(result.status, 'error');
  assert.match(result.error, /skill fingerprint failed:/);
  assert.equal(result.skillFingerprint, null);
  assert.equal(result.grading.resolved, false);
}));

test('skill tool reads the selected skill revision without workspace access', async () => withWorkspace(async (_, workspace) => {
  const options = { workspace, skill: path.resolve(root, '../skills/aiui-dev') };
  const entry = await executeTool('read_skill', { path: 'SKILL.md' }, options);
  assert.match(entry.content, /AIUI Development/);
  await assert.rejects(executeTool('read_skill', { path: '../tasks/create/001-create-page/task.json' }, options), /project-relative/);
}));

test('step limit records an incomplete run and grades current files', async () => withWorkspace(async (task, workspace) => {
  const fetchImpl = async () => ({ ok: true, json: async () => ({ choices: [{ finish_reason: 'tool_calls', message: { role: 'assistant', content: '', tool_calls: [{ id: 'call_1', type: 'function', function: { name: 'list_workspace', arguments: '{}' } }] } }] }) });
  const result = await infer(task, workspace, { apiKey: 'test-key', skill: path.resolve(root, '../skills/aiui-dev'), fetchImpl, maxSteps: 1 });
  assert.equal(result.status, 'max_steps');
  assert.equal(result.steps, 1);
  assert.equal(result.grading.resolved, false);
}));
