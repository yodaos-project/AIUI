// LanguageModel wrapper following the capabilities/chat sample pattern:
// availability() precheck → create({ initialPrompts }) → promptStreaming()
// with a read() poll loop.

const STREAM_POLL_MS = 16;

export function getErrorMessage(error) {
  if (!error) return 'unknown error';
  if (typeof error === 'string') return error;
  if (error.message) return error.message;
  if (error.errMsg) return error.errMsg;
  return String(error);
}

// Locale-neutral failure: a stable `key` (mapped to localized text by the
// page via lib/i18n.js) plus an English message for logs.
function keyedError(key, message) {
  return Object.assign(new Error(message || key), { key });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function createChat() {
  let current = null;

  // The page can start listening while model creation is still pending.
  // Share that start and keep each session's queue separate across restarts.
  function start(systemPrompt) {
    if (current) return current.ready;
    const chat = { queue: Promise.resolve() };
    current = chat;
    chat.ready = openSession(chat, systemPrompt).catch((error) => {
      if (current === chat) current = null;
      throw error;
    });
    return chat.ready;
  }

  async function openSession(chat, systemPrompt) {
    const availability = await LanguageModel.availability();
    if (current !== chat) return;
    if (availability !== 'available') throw keyedError('llmUnavailable', 'LanguageModel not available');
    const session = await LanguageModel.create({
      initialPrompts: [{ role: 'system', content: systemPrompt }],
    });
    if (current !== chat) {
      session.destroy();
      return;
    }
    chat.session = session;
    return session;
  }

  // Serialize turns to preserve context. Only the current turn owns a stream.
  function ask(text, { onDelta } = {}) {
    const chat = current;
    if (!chat?.session) {
      return Promise.reject(keyedError('llmNotStarted', 'chat session not created; call start() first'));
    }
    const result = chat.queue.then(async () => {
      if (current !== chat) return '';
      chat.stream = chat.session.promptStreaming(text);
      let answer = '';
      try {
        while (chat.stream) {
          const { done, value } = await chat.stream.read();
          if (!chat.stream || done) break;
          if (!value) {
            await sleep(STREAM_POLL_MS);
            continue;
          }
          answer += value;
          try {
            onDelta?.(answer);
          } catch (error) {
            // A rendering error can leave an otherwise healthy request active.
            cancelStream(chat);
            throw error;
          }
        }
        return answer;
      } finally {
        chat.stream = null;
      }
    });
    chat.queue = result.catch(() => {});
    return result;
  }

  function cancelStream(chat) {
    const stream = chat.stream;
    chat.stream = null;
    stream?.cancel();
  }

  function destroy() {
    const chat = current;
    if (!chat) return;
    current = null;
    // On 0.22.x, destroy() alone may leave a reader polling indefinitely.
    try {
      cancelStream(chat);
    } finally {
      chat.session?.destroy();
    }
  }

  return { start, ask, destroy };
}
