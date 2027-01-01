# 逐段显示语言模型回复

在模型生成回复的过程中，将已经收到的文本显示在页面上。

## 将收到的文本追加到回复

<!-- aiui-tutorial-step -->

在已配置语言模型的 AIUI 项目中，将下面的页面保存为 `pages/index/index.ink`。`read()` 轮询读取文本增量。首段文本到达前或两段文本之间，都可能读到 `{ done: false, value: undefined }`。这时等待 50 毫秒再读，让定时器和录音回调有机会执行。只有读到非空文本时，才追加文本并调用 `setData()`。

```html
<script def>
{
  "navigationBarTitleText": "模型回复"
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
        throw new Error('语言模型不可用');
      }

      const session = await LanguageModel.create();
      if (this.current !== request) {
        session.destroy();
        return;
      }

      request.session = session;
      request.stream = session.promptStreaming('用三句话介绍骑行时要带的物品。');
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
    <button bindtap="generate">生成回复</button>
    <button bindtap="stop">停止</button>
    <text>{{ answer }}</text>
  </view>
</page>
```

<!-- /aiui-tutorial-step -->

读到 `done: true` 或读取失败时结束循环。每次生成使用独立会话。停止生成或卸载页面时，先移除当前请求的引用，对仍在读取的流调用一次 `cancel()`，再销毁会话。在 AIUI 0.22.x 上，单独调用 `destroy()` 可能让读取循环一直轮询。每次等待后检查请求是否仍是当前请求，避免旧结果覆盖新回复。

## 验证效果

点击「生成回复」。第一段文本会替换上次的回复，后续文本会逐段追加。在两段文本之间点击「停止」，然后重新生成，旧回复应停止增长。如果始终没有文本，请在控制台查看模型可用性或请求错误。

会话和流的完整接口参见 [LanguageModel](../../3-api/ai/language-model.md)。
