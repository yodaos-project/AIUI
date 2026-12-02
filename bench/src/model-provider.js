import { toolDefinitions } from './agent-tools.js';

const providers = {
  deepseek: { defaultModel: 'deepseek-flash', keyEnv: 'DEEPSEEK_API_KEY', label: 'DeepSeek' },
  openai: { defaultModel: 'gpt-6.2-sol', keyEnv: 'OPENAI_API_KEY', label: 'OpenAI' },
};

export function modelConfig({ provider, model } = {}) {
  const selected = provider ?? (/^(?:gpt-|o\d)/i.test(model ?? '') ? 'openai' : 'deepseek');
  if (!Object.hasOwn(providers, selected)) {
    throw new Error('provider must be deepseek or openai');
  }
  const { defaultModel, ...config } = providers[selected];
  return { provider: selected, model: model || defaultModel, ...config };
}

const openaiTools = toolDefinitions.map(({ type, function: definition }) => ({
  type,
  ...definition,
  parameters: { required: [], ...definition.parameters },
  strict: true,
}));

/** Adapt one Responses API turn to the benchmark's tool and usage fields. */
export async function openaiCompletion({ apiKey, model, messages, fetchImpl = fetch }) {
  const requestedAt = new Date();
  const response = await fetchImpl('https://api.openai.com/v1/responses', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      input: messages,
      tools: openaiTools,
      tool_choice: 'auto',
      max_output_tokens: 16_384,
      store: false,
    }),
    signal: AbortSignal.timeout(120_000),
  });
  if (!response.ok) throw new Error(`OpenAI API returned HTTP ${response.status}`);

  const body = await response.json();
  if (body?.status !== 'completed' || !Array.isArray(body.output)) {
    const reason = body?.incomplete_details?.reason ?? body?.error?.code ?? body?.status ?? 'missing status';
    throw new Error(`OpenAI returned an unsuccessful response: ${reason}`);
  }

  const calls = [];
  const text = [];
  const finalText = [];
  for (const item of body.output) {
    if (item.type === 'function_call') {
      if (!item.call_id || !item.name || typeof item.arguments !== 'string') {
        throw new Error('OpenAI returned an invalid function call');
      }
      calls.push({ id: item.call_id, function: { name: item.name, arguments: item.arguments } });
    } else if (item.type === 'message' && item.role === 'assistant') {
      for (const content of item.content ?? []) {
        if (content.type === 'output_text') {
          text.push(content.text);
          if (item.phase !== 'commentary') finalText.push(content.text);
        }
      }
    }
  }
  const usage = body.usage && {
    prompt_tokens: body.usage.input_tokens,
    prompt_tokens_details: body.usage.input_tokens_details,
    completion_tokens: body.usage.output_tokens,
    completion_tokens_details: body.usage.output_tokens_details,
  };
  return {
    message: { content: (calls.length ? text : finalText).join('\n'), tool_calls: calls },
    finishReason: calls.length ? 'tool_calls' : finalText.some(value => value?.trim()) ? 'stop' : 'no_final_answer',
    // Preserve order and reasoning while omitting output-only provenance.
    output: body.output.map(({ created_by, ...item }) => item),
    usage: usage ?? null,
    requestedAt,
  };
}
