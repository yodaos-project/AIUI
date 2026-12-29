# Event Source
<!-- aiui-stability: module=1.2 -->

在 AIUI 中，`EventSource` 适合“由服务端持续向前端单向推送增量内容”的通信模式。

如果你已经有一个服务端接口需要持续输出文本流、状态流或任务进度，可以优先考虑 `EventSource`，而不是为了流式输出直接切到 `WebSocket`。

## Event Source 示例

<!-- aiui-api-style default=web -->

**Web**

```javascript api-style=web
const eventSource = new EventSource('https://api.example.com/agent/stream');

eventSource.onmessage = (event) => {
  console.log('收到增量内容:', event.data);
};

eventSource.onerror = () => {
  console.error('Event Source 连接异常');
};
```

**wx**

```javascript api-style=wx
const eventSource = wx.createEventSource({
  url: 'https://api.example.com/agent/stream',
});

eventSource.onMessage(({ data }) => {
  console.log('收到增量内容:', data);
});

eventSource.onError((error) => {
  console.error('Event Source 连接异常', error);
  eventSource.close();
});
```

<!-- /aiui-api-style -->

## 什么时候用 Event Source

- 服务端会持续推送文本增量
- 需要展示任务执行进度
- 只需要服务端单向推送，不需要客户端持续反向发送消息
- 希望保留接近 HTTP 的接入方式，同时获得流式体验

## Event Source 使用建议

- 当服务端只负责持续推送时，优先考虑 `EventSource`。
- 把每条推送消息设计成可独立消费的片段，例如文本增量、阶段状态、进度更新。
- 在界面上明确区分“连接已建立”“流式输出中”“已完成”“已中断”这几种状态。
- 连接结束后及时关闭实例，避免页面切换后继续占用资源。

## 什么时候不用 Event Source

- 只是请求一次完整结果时
- 只是调用普通接口时
- 需要客户端向服务端持续发送实时消息时

如果只需要一次请求一次返回，改用 [HTTPS](/AIUI/api/network-https)。如果需要双向实时通信，改用 [WebSocket](/AIUI/api/network-websocket)。

## 继续阅读

- **[HTTPS](/AIUI/api/network-https)**：查看普通请求响应场景的使用方式。
- **[WebSocket](/AIUI/api/network-websocket)**：查看双向实时长连接场景如何设计与管理。
- **[微信小程序兼容 API](/AIUI/api/weixin-compatible-apis)**：查看 AIUI 支持的 wx API 列表。

## 断线后继续接收更新

标准 `EventSource` 在流结束或遇到暂时性网络错误时会重试。等待期间 `readyState` 为 `CONNECTING`，并会触发 `error`。默认等待三秒，服务端可用有效的 `retry:` 字段调整。连接成功后再次触发 `open`。

```javascript
const source = new EventSource('https://api.example.com/tasks/progress');

source.onmessage = ({ data, lastEventId }) => {
  console.log(lastEventId, data);
};
source.onerror = () => {
  if (source.readyState === EventSource.CONNECTING) {
    console.info('Reconnecting…');
  }
};
// Call source.close() after the task ends or the page unloads.
```

包含 `id:` 的完整事件块会更新续传位置，即使没有 `data:`。重连通过 `Last-Event-ID` 发送非空 ID，空的 `id:` 会清除位置。Web 跨域请求的预检响应需要允许 `Last-Event-ID`。主动关闭、页面卸载、HTTP 204 或无效响应都会停止重试。

`wx.createEventSource()` 和开放服务返回的事件流由应用处理重连。

## API Reference

### `new EventSource(url)`

通过 GET 请求打开 SSE 连接。请传入完整的 HTTP 或 HTTPS URL。相对地址和其他协议会抛出 `SyntaxError`。

### `EventSource` 事件与方法

- `onopen`：连接建立时调用。
- `onmessage`：收到默认消息事件时调用，事件的 `data` 包含消息内容。
- `onerror`：连接发生错误时调用。
- `close()`：关闭连接。

#### `readyState`

`EventSource.CONNECTING`（0）包含等待重连，`OPEN`（1）表示连接已打开，`CLOSED`（2）表示已关闭。消息的 `lastEventId` 是事件流最近收到的事件 ID。

### wx APIs
<!-- aiui-stability: module=2 -->

#### `wx.createEventSource(options)`

| 参数 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `options.url` | `string` | 是 | SSE 服务地址。 |
| `options.method` | `string` | 否 | HTTP 方法，默认为 `GET`。 |
| `options.header` | `object` | 否 | 请求头。 |
| `options.data` / `options.body` | `string \| object \| ArrayBuffer` | 否 | 请求体。 |

**返回值：** `EventSourceTask`。

#### `EventSourceTask`

- `onOpen(callback)`：监听连接建立事件。
- `onMessage(callback)`：监听消息，参数为 `{ data, event, id }`。
- `onError(callback)`：监听错误，参数为 `{ errMsg }`。
- `close()`：关闭连接。

以上方法均返回 `undefined`。
