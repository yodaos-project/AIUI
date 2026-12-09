# Language models

Use `LanguageModel` to answer questions, summarize content, or understand an image in your agent. Use `prompt()` for a complete answer or `promptStreaming()` to display it as it arrives.

## Get an answer

Call this function from an async page method. Check the console for a short answer. If the model is unavailable or the request fails, show a message and give the user a way to retry.

```javascript
async function askModel(question) {
  if (await LanguageModel.availability() !== 'available') {
    throw new Error('The language model is unavailable');
  }

  const session = await LanguageModel.create({
    initialPrompts: [{ role: 'system', content: 'Answer briefly in English.' }],
  });
  try {
    return await session.prompt(question);
  } finally {
    session.destroy();
  }
}

console.log(await askModel('Explain AIUI in one sentence'));
```

Omitting `model` selects the AIUI default. To choose a specific model, use its ID from the [model list](/AIUI/api/ai/language-model#available-models). For a multi-turn conversation, reuse the session and wait for each request to finish before sending the next one. Call `destroy()` when the conversation ends.

## Update the page as text arrives

Call `promptStreaming()` on an existing session. Append each text chunk and update the page. If a read has no value yet, wait briefly before reading again.

```javascript
async function streamReply(session, question, update) {
  const stream = session.promptStreaming(question);
  let text = '';

  while (true) {
    const { done, value } = await stream.read();
    if (done) return text;
    if (value === undefined) {
      await new Promise((resolve) => setTimeout(resolve, 50));
      continue;
    }

    text += value;
    update(text);
  }
}
```

For example, use `await streamReply(session, question, (reply) => this.setData({ reply }))` to update the answer on the page. Keep the session while the page needs it and release it after the final request.

## Ask about an image

Choose a model that accepts images. Put the question and the image in one user message, replacing the example address with an HTTPS image URL that the model can reach.

```javascript
const answer = await session.prompt([{
  role: 'user',
  content: [
    { type: 'text', text: 'What is in this image?' },
    { type: 'image_url', image_url: { url: 'https://example.com/photo.jpg' } },
  ],
}]);
console.log(answer);
```

You can convert a local image to a Data URL. See the [language model API](/AIUI/api/ai/language-model) for model selection, image conversion, tool declarations, and the `toolcall` event.
