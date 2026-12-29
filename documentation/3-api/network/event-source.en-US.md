# Event Source
<!-- aiui-stability: module=1.2 -->

In AIUI, `EventSource` is suitable for communication patterns where the server continuously pushes incremental content to the frontend in a one-way stream.

If you already have a server interface that needs to continuously output a text stream, status stream, or task progress, prefer `EventSource` instead of switching to `WebSocket` just for streaming output.

## Event Source Example

<!-- aiui-api-style default=web -->

**Web**

```javascript api-style=web
const eventSource = new EventSource('https://api.example.com/agent/stream');

eventSource.onmessage = (event) => {
  console.log('Received incremental content:', event.data);
};

eventSource.onerror = () => {
  console.error('Event Source connection error');
};
```

**wx**

```javascript api-style=wx
const eventSource = wx.createEventSource({
  url: 'https://api.example.com/agent/stream',
});

eventSource.onMessage(({ data }) => {
  console.log('Incremental content received:', data);
});

eventSource.onError((error) => {
  console.error('Event Source connection error', error);
  eventSource.close();
});
```

<!-- /aiui-api-style -->

## When to Use Event Source

- The server continuously pushes text deltas
- Task execution progress needs to be displayed
- Only one-way server-to-client pushing is needed, without continuous reverse messages from the client
- You want to keep an HTTP-like integration model while still getting a streaming experience

## Event Source Recommendations

- When the server is only responsible for continuous pushing, prefer `EventSource`.
- Design each pushed message as an independently consumable fragment, such as text deltas, phase states, or progress updates.
- Clearly distinguish UI states such as "connected", "streaming", "completed", and "interrupted".
- Close the instance promptly after the connection ends to avoid continuing to occupy resources after page switches.

## When Not to Use Event Source

- When you only need one complete result
- When you are only calling ordinary APIs
- When the client needs to keep sending real-time messages to the server

If you only need one request and one response, use [HTTPS](/AIUI/api/network-https). If you need bidirectional real-time communication, use [WebSocket](/AIUI/api/network-websocket) instead.

## Read Next

- **[HTTPS](/AIUI/api/network-https)**: Learn how to handle ordinary request-response scenarios.
- **[WebSocket](/AIUI/api/network-websocket)**: Learn how to design and manage bidirectional real-time long connections.
- **[WeChat Mini Program Compatible APIs](/AIUI/api/weixin-compatible-apis)**: See the wx APIs supported by AIUI.

## Resume a stream after a disconnect

The standard `EventSource` constructor retries when a stream ends or has a transient transport error. During the wait, `readyState` is `CONNECTING` and `error` fires. The delay defaults to three seconds and can be changed by a valid server `retry:` field. A successful connection fires `open` again.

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

A complete event block with `id:` updates the resume position, even without `data:`. A nonempty ID is sent as `Last-Event-ID` on reconnect. An empty `id:` clears it. For cross-origin Web requests, allow `Last-Event-ID` in the CORS preflight response. Explicit closure, Page unload, HTTP 204, and invalid responses stop retries.

With `wx.createEventSource()` or a stream returned by Open Services, implement reconnection in the application.

## API Reference

### `new EventSource(url)`

Opens an SSE connection with GET. Pass an absolute HTTP or HTTPS URL. Relative URLs and other schemes throw `SyntaxError`.

### `EventSource` Events and Methods

- `onopen`: Called when the connection opens.
- `onmessage`: Called for default message events; `data` contains the payload.
- `onerror`: Called when a connection error occurs.
- `close()`: Closes the connection.

#### `readyState`

`EventSource.CONNECTING` (0) includes waiting to retry, `OPEN` (1) means connected, and `CLOSED` (2) means closed. A message's `lastEventId` gives the last event ID observed by the stream.

### wx APIs
<!-- aiui-stability: module=2 -->

#### `wx.createEventSource(options)`

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `options.url` | `string` | Yes | SSE service URL. |
| `options.method` | `string` | No | HTTP method. Defaults to `GET`. |
| `options.header` | `object` | No | Request headers. |
| `options.data` / `options.body` | `string \| object \| ArrayBuffer` | No | Request body. |

**Returns:** `EventSourceTask`.

#### `EventSourceTask`

- `onOpen(callback)`: Observes the connection-open event.
- `onMessage(callback)`: Observes messages with `{ data, event, id }`.
- `onError(callback)`: Observes errors with `{ errMsg }`.
- `close()`: Closes the connection.

All methods return `undefined`.
