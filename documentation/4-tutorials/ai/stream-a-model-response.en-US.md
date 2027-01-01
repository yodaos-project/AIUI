# Display a Language Model Response as It Streams

Show each piece of text as soon as it arrives from the language model.

## Append Each Text Delta to the Response

<!-- aiui-tutorial-step -->

Save this page as `pages/index/index.ink` in an AIUI project with a configured language model. Each `read()` polls for a text delta. Before the first chunk or between chunks, it can return `{ done: false, value: undefined }`. Wait 50 ms before polling again so timers and recording callbacks can run. Only append text and call `setData()` when a nonempty chunk arrives.

```html
<script def>
{
  "navigationBarTitleText": "Model Response"
}
</script>

<script setup>
export default {
  data: { answer: '' },

  async generate() {
    if (this.unloaded || this.current) return;
    const request = {};
    this.current = request;

    try {
      const availability = await LanguageModel.availability();
      if (this.current !== request) return;
      if (availability !== 'available') {
        throw new Error('Language model unavailable');
      }

      const session = await LanguageModel.create();
      if (this.current !== request) {
        session.destroy();
        return;
      }

      request.session = session;
      request.stream = session.promptStreaming('Write three sentences about what to bring on a bike ride.');
      let answer = '';

      while (this.current === request) {
        const { value, done } = await request.stream.read();
        if (this.current !== request || done) return;
        if (!value) {
          await new Promise((resolve) => setTimeout(resolve, 50));
          continue;
        }
        answer += value;
        this.setData({ answer });
      }
    } catch (error) {
      if (this.current === request) console.error(error);
    } finally {
      if (this.current === request) {
        this.current = null;
        request.stream = null;
        request.session?.destroy();
      }
    }
  },

  stop() {
    const request = this.current;
    if (!request) return;
    this.current = null;
    const stream = request.stream;
    request.stream = null;
    try {
      stream?.cancel();
    } finally {
      request.session?.destroy();
    }
  },

  onUnload() {
    this.unloaded = true;
    this.stop();
  }
};
</script>

<page>
  <view>
    <button bindtap="generate">Generate response</button>
    <button bindtap="stop">Stop</button>
    <text>{{ answer }}</text>
  </view>
</page>
```

<!-- /aiui-tutorial-step -->

Stop reading on `done: true` or a rejected read. Each generation owns its session. Stopping or unloading the page detaches the current request, cancels its active stream once, then destroys the session. On AIUI 0.22.x, `destroy()` alone can leave a reader polling indefinitely. Checking the request after each wait keeps a late result from overwriting the next reply.

## Verify the Result

Tap “Generate response.” The first chunk replaces the previous answer and each subsequent chunk extends it. Tap “Stop” between chunks, then generate again. The old answer should stop growing. If no text appears, check the console for availability or request errors.

See [LanguageModel](../../3-api/ai/language-model.en-US.md) for the session and stream APIs.
