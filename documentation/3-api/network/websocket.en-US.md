# WebSocket
<!-- aiui-stability: module=2 -->

`WebSocket` is suitable for scenarios where the client and server need bidirectional real-time communication. Compared with `HTTPS` and `SSE`, it is better for frequent message exchange, low-latency interaction, and continuous communication after a connection is established.

If your scenario only needs to request a result once, or only needs the server to keep pushing content, you usually do not need `WebSocket`. Prefer it only when the client also needs to keep sending messages actively and both sides need a long-lived online channel.

## Example

<!-- aiui-api-style default=web -->

**Web**

```javascript api-style=web
const socket = new WebSocket('wss://example.com/realtime');

socket.addEventListener('open', () => {
  socket.send(JSON.stringify({
    type: 'hello',
    sessionId: 'demo-session',
  }));
});

socket.addEventListener('message', (event) => {
  console.log('收到消息:', event.data);
});

socket.addEventListener('close', () => {
  console.log('连接已关闭');
});
```

**wx**

```javascript api-style=wx
const socket = wx.connectSocket({
  url: 'wss://example.com/realtime',
});

socket.onOpen(() => {
  socket.send(JSON.stringify({
    type: 'hello',
    sessionId: 'demo-session',
  }));
});

socket.onMessage(({ data }) => {
  console.log('Message received:', data);
});

socket.onClose(() => {
  console.log('Connection closed');
});
```

<!-- /aiui-api-style -->

## When to Use WebSocket

- Chat, multi-user collaboration, and real-time synchronization
- The client needs to continuously report status to the server
- The server also needs to push messages to the client at any time
- Lower latency and a more stable bidirectional channel are needed compared with polling

## Recommendations

- Split connection setup, message sending, message parsing, and connection teardown into separate logic instead of putting everything into page code.
- Define a stable message format such as `type`, `payload`, and `sessionId` to avoid mixing different messages into the same parsing logic.
- Design reconnect behavior explicitly so the page does not become unavailable for a long time because of network fluctuations.
- Close the connection proactively when the page is destroyed, the session ends, or the user exits.

## Connection Management Recommendations

- Clarify session identity and authentication before establishing the connection.
- Send business messages only after the connection succeeds. Do not assume the connection is available immediately after creation.
- Handle abnormal closure, authentication failure, and server rejection separately instead of reporting them all as "network errors".
- If your business logic depends on long-lived connections, consider adding heartbeat or activity detection.

## When Not to Use WebSocket

- When only calling ordinary APIs
- When only requesting one complete result
- When only needing one-way incremental pushes from the server

For these scenarios, [HTTPS](/AIUI/api/network-https) or [Event Source](/AIUI/api/network-event-source) is usually simpler and easier to maintain.

## Read Next

- **[HTTPS](/AIUI/api/network-https)**: Learn which business scenarios are better suited to request-response.
- **[Event Source](/AIUI/api/network-event-source)**: Learn which business scenarios are better suited to one-way streaming pushes from the server.
- **[WeChat Mini Program Compatible APIs](/AIUI/api/weixin-compatible-apis)**: See the wx APIs supported by AIUI.

## Send a byte slice and inspect closure

A typed array or `DataView` sends only the bytes visible through that view. A `CloseEvent` provides the closing `code`, `reason`, and `wasClean`.

```javascript
const socket = new WebSocket('wss://api.example.com/upload');
socket.addEventListener('open', () => {
  const bytes = new Uint8Array([1, 2, 3, 4]);
  socket.send(new DataView(bytes.buffer, 1, 2)); // Sends 2 and 3.
});
socket.addEventListener('close', ({ code, reason, wasClean }) => {
  console.log(code, reason, wasClean);
});
```

Sending validates the buffer first. Views over shared or resizable buffers raise `TypeError`. Valid data sent while connecting raises `InvalidStateError`. A zero-length view, or a view over a detached fixed-length buffer, sends an empty binary frame.

After closing begins, `send()` discards valid payloads but still immediately adds their byte lengths to `bufferedAmount`. As the transport queue drains, the discarded bytes remain in the total, including after the socket closes.

## API Reference

### `new WebSocket(url, protocols?)`

Creates a Web-standard WebSocket connection. `url` must use the `ws` or `wss` protocol. `protocols` can be one protocol string or an array of strings.

### `WebSocket` Events and Methods

- `addEventListener('open', callback)`: Observes the connection opening.
- `addEventListener('message', callback)`: Observes messages; event `data` contains the payload.
- `addEventListener('close', callback)` receives a `CloseEvent` with `code`, `reason`, and `wasClean`.
- `addEventListener('error', callback)`: Observes connection errors.
- `send(data)` sends a string, `ArrayBuffer`, or `ArrayBufferView`.
- `close(code?, reason?)`: Closes the connection with an optional close code and reason.
- `readyState`: Current connection state, comparable with `CONNECTING`, `OPEN`, `CLOSING`, and `CLOSED`.
- `url`, `protocol`, and `extensions`: Current connection information.
- `bufferedAmount`: Bytes handed to the connection but not yet fully sent.
- `binaryType`: Fixed to `arraybuffer`; binary messages expose an `ArrayBuffer` in `event.data`.
- `onopen` / `onmessage` / `onerror` / `onclose`: Event handler properties. `onopen` receives an object whose `type` is `open`; `onmessage` receives `data` as either a `string` or an `ArrayBuffer`; `onerror` receives an object containing `type` and `message`; `onclose` receives a `CloseEvent` whose `type` is `close`.

`WebSocket` extends `EventTarget`, so event listeners work alongside the `on*` properties. After the socket reaches `CLOSED`, both `onclose` and `addEventListener('close', listener)` receive a `CloseEvent`.

### `CloseEvent`

`CloseEvent` extends `Event` and is available in a Page and an Agent Worker.

#### `new CloseEvent(type, init?)`

Creates a synthetic event. The optional `CloseEventInit` dictionary accepts `bubbles`, `cancelable`, and `composed` from `EventInit`, along with the fields below. The constructor converts `code` to a 16-bit unsigned integer and replaces each unpaired surrogate in `reason` with U+FFFD.

| Member | Type | Description |
| --- | --- | --- |
| `code` | `number` | Read-only close code. Defaults to `0` in the constructor. |
| `reason` | `string` | Read-only close reason. Defaults to an empty string. |
| `wasClean` | `boolean` | Read-only flag indicating whether the connection closed cleanly. Defaults to `false`. |

### wx APIs
<!-- aiui-stability: module=2 -->

#### `wx.connectSocket(options)` / `wx.createSocket(options)`

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `options.url` | `string` | Yes | A `ws` or `wss` service URL. |
| `options.header` | `object` | No | Connection request headers. `Referer` cannot be set. |

**Returns:** `SocketTask`.

#### `SocketTask`

- `onOpen(callback)`, `onMessage(callback)`, `onClose(callback)`, `onError(callback)`: Observe connection events.
- `send(data)`: Sends a `String`, `ArrayBuffer`, or `Uint8Array`.
- `close()`: Closes the connection.

All methods return `undefined`; `send()` throws `TypeError` for other data types.
