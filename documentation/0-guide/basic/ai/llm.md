# 大语言模型

用 `LanguageModel` 在智能体中问答、总结内容或理解图片。通过 `prompt()` 获取完整回答，或通过 `promptStreaming()` 在生成时逐段显示。

## 获取一条回答

从页面的异步方法调用下面的函数。在控制台检查是否输出一条短回答。如果模型不可用或请求失败，可以把错误提示显示在页面上，并提供重试入口。

```javascript
async function askModel(question) {
  if (await LanguageModel.availability() !== 'available') {
    throw new Error('大语言模型当前不可用');
  }

  const session = await LanguageModel.create({
    initialPrompts: [{ role: 'system', content: '请用简洁中文回答。' }],
  });
  try {
    return await session.prompt(question);
  } finally {
    session.destroy();
  }
}

console.log(await askModel('请用一句话解释什么是 AIUI'));
```

省略 `model` 时使用 AIUI 的默认模型。需要使用指定模型时，传入[模型列表](/AIUI/api/ai/language-model#可用模型)里的模型 ID。多轮问答可以复用会话，每次等当前请求结束后再发送下一条。对话结束时调用 `destroy()`。

## 边生成边更新页面

在已创建的会话上调用 `promptStreaming()`。将收到的文本增量拼接起来，再更新页面。流还没收到文本时，`read()` 可能返回没有值的结果，此时短暂等待再读。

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

例如，用 `await streamReply(session, question, (reply) => this.setData({ reply }))` 更新页面上的回答。保留页面上的会话，在请求结束且不再需要会话时释放它。

## 针对图片提问

选择支持图像输入的模型，把问题和图片一起放入一条用户消息。把示例地址换成模型可以访问的 HTTPS 图片地址。

```javascript
const answer = await session.prompt([{
  role: 'user',
  content: [
    { type: 'text', text: '这张图片里有什么？' },
    { type: 'image_url', image_url: { url: 'https://example.com/photo.jpg' } },
  ],
}]);
console.log(answer);
```

本地图片可以转成 Data URL 再传入。模型选择、图片转换、工具声明和 `toolcall` 事件见[大语言模型 API](/AIUI/api/ai/language-model)。
