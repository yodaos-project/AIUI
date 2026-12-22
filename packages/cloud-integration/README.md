# @yodaos-pkg/cloud-integration

Use AIUI account services, store temporary messages, send and receive real-time
updates, and deliver notifications to Rokid Glasses users from your server.

## Installation

```bash
npm install @yodaos-pkg/cloud-integration
```

## Usage

Use Node.js 20 or later. The SDK uses built-in `fetch` for HTTPS and `ws` for WebSocket connections.

```js
import { randomUUID } from 'node:crypto'
import { CloudIntegration } from '@yodaos-pkg/cloud-integration'

const client = new CloudIntegration({
  token: process.env.ROKID_SK,
})

const response = await client.sendNotification({
  messageId: randomUUID().replaceAll('-', ''),
  accountId: process.env.ROKID_ACCOUNT_ID,
  message: {
    agentId: process.env.AIUI_AGENT_ID,
    content: '咋说？',
  },
})

console.log(response.data.success)
```

Configure only the credentials needed by your service. Use `token` for
notifications, `accessToken` for account services and temporary storage, and
`realtimeSk` for signed real-time messaging.

## Real-time messaging

Available from version 1.2.0. On the sending server, generate an ID for
each new update and keep it for retries.

```js
import { randomUUID } from 'node:crypto'
import { CloudIntegration } from '@yodaos-pkg/cloud-integration'

const cloud = new CloudIntegration({ realtimeSk: process.env.AIUI_REALTIME_SK })
const messages = cloud.connectMessages({
  accountId: process.env.ROKID_ACCOUNT_ID,
  agentId: process.env.AIUI_AGENT_ID,
})
const update = {
  messageId: randomUUID().replaceAll('-', ''),
  message: 'Task complete',
}
await messages.send(update)
```

This sender uses HTTPS only. For live delivery, provide `client` and
`onError` when calling `cloud.connectMessages()`. Register a handler with
`messages.onMessage(handler)`, then `await messages.open()` before sending.
For offline recovery, send a separate update with all receivers disconnected
and call `messages.pullUnread()` without opening a socket. See the
[Node.js walkthrough and wire formats](https://github.com/yodaos-project/AIUI/blob/main/documentation/5-cloud/messaging.en-US.md#real-time-messaging)
for both examples.

## Account token

`getToken()` calls the official-agent-only account endpoint. Its
`application/json` response has a string schema, and the method resolves with
that string. The protocol does not define JSON fields inside it.

```js
const aiui = new CloudIntegration({
  accessToken: process.env.ACCOUNT_ACCESS_TOKEN,
  aiuiEndpoint: process.env.AIUI_ENDPOINT,
})

const accountInformation = await aiui.getToken()
```

## Temporary message storage

```js
await aiui.saveTemporaryMessage('agent-id', '/pages/agent/message', {
  customData: 'custom-data',
  content: 'You have a new agent message.',
})
```

Messages are isolated by the authenticated account and `agentId`, expire after
10 minutes, and are replaced by a later write for the same pair. A subsequent
`getAIUICacheMessage` call atomically consumes and deletes the cached message.

## Page navigation

Add a `tool` object to open a registered Glasses page and pass parameters when
the user selects the notification:

```js
await client.sendNotification({
  messageId: randomUUID().replaceAll('-', ''),
  accountId: process.env.ROKID_ACCOUNT_ID,
  message: {
    agentId: process.env.AIUI_AGENT_ID,
    content: '查看穿搭建议',
    tool: {
      name: 'pages/cloth/index',
      parameters: {
        type: 'object',
        properties: {
          field: 'value',
        },
      },
    },
  },
})
```

## API

### `new CloudIntegration(options)`

- `options.token` (`string`, optional): Rokid account SK used as the Bearer
  token by `sendNotification()`.
- `options.accessToken` (`string`, optional): Account-center credential sent in
  the `access_token` header by `getToken()`, `saveTemporaryMessage()` and
  explicitly selected token-based `messages.send()` requests.
- `options.realtimeSk` (optional string) is the developer SK for the sending
  agent. The SDK never falls back to the notification credential.
- `options.WebSocket` (optional constructor) accepts a Node `ws`-compatible
  client for tests. It must support custom handshake headers.
- `options.endpoint` (`string`, optional): Custom notification endpoint. Defaults to
  `https://rcs.rokid.com/metis/callback/message`.
- `options.aiuiEndpoint` (`string`, optional): AIUI service origin, such as
  `https://<aiui-host>`. Required by the account and cache methods because the
  protocol does not define one universal host.
- `options.fetch` (`Function`, optional): Fetch implementation, primarily
  useful for tests or custom runtimes.

### `cloud.connectMessages({ accountId, agentId, client, onError })`

Returns a message object synchronously. Pass nonempty strings for the
recipient `accountId` and sending `agentId` once. The object uses those IDs
for every operation. Creation, sending and unread retrieval never open a
WebSocket. For live reception, also pass a nonempty client identifier
`client` and an error callback `onError(error)`.

### `messages.send({ messageId, message, expiration, auth })`

Pass a unique `messageId` (up to 32 characters) and nonempty plain text in
`message` (up to 1024 characters). Optional `expiration` is an integer from
1 to 7 days and defaults to 1 on the service. The default `auth: 'sign'`
uses `realtimeSk`. To use the account credential for this operation alone,
configure `accessToken` and pass `auth: 'access_token'` to this method.

The HTTPS request resolves with the full response on `code === 0` and
`data === true`. This confirms acceptance, including duplicates. The service
permanently deduplicates by agent and message ID, even across recipients.

### `messages.onMessage(handler)` and `messages.open()`

Register a handler before calling `await messages.open()`. The handler receives
`{ messageId, accountId, agentId, timestamp, message }` with a millisecond
timestamp. Registering the same function again returns the same unsubscribe
function. Calling it removes the handler. Removing the last handler closes
a pending or active connection to avoid consuming messages without a listener.

`open()` requires `realtimeSk`, `client`, `onError` and at least one handler.
It sends `sign` as a WSS handshake header and resolves when the receiver is
ready. Repeated calls share the same connection. A separate connection with
the same account, agent and client replaces the previous one. A failed
handshake rejects `open()`. After opening, transport errors, invalid frames
and handler failures go to `onError`. If `onError` fails, the receiver closes.

### `messages.close()` and `messages.closed`

`await messages.close()` stops live reception and clears handlers. The
`messages.closed` promise resolves with the close code or `undefined` if no
socket was created. After closing or a failed handshake, use a new object
to reconnect. HTTPS operations remain available on the original object.

### `messages.pullUnread()`

Requires `realtimeSk`. Returns the full HTTPS response on `code === 0`
with an array of message frames in `data`. Delivery to any connected receiver
marks a message read. The service keeps at most five unread messages per
account, dropping the oldest first. Pulling consumes the entire returned batch.

For messaging requests, invalid input raises `CloudIntegrationValidationError`.
Transport, parsing, HTTP or business failures raise `CloudIntegrationError`.
Check `error.response?.status` and `error.payload?.code` when available.

### `client.sendNotification(options)`

- `messageId` (`string`): Caller-generated unique message ID.
- `accountId` (`string`): Target user's account ID.
- `message.agentId` (`string`): Agent ID that sent the notification.
- `message.content` (`string`): Notification text.
- `message.tool` (`object`, optional): Page navigation configuration with
  `name` and `parameters` (`{ type: 'object', properties: object }`).

The method resolves with the complete API response when `code` is `1` and
`data.success` is `true`. It throws `CloudIntegrationValidationError` for
invalid input and `CloudIntegrationError` for transport, HTTP, parsing, or
server-side business failures.

### `client.getToken()`

Calls `GET /account/v1/token` and resolves with the response body as a string.
The endpoint is available only to system agents. It requires
`accessToken` and `aiuiEndpoint`.

### `client.saveTemporaryMessage(targetAgentId, path, data)`

- `targetAgentId` (`string`): Target AIUI agent ID.
- `path` (`string`): Target AIUI page path.
- `data.customData` (`string`): Application-defined message data.
- `data.content` (`string`): Message content.

Calls `POST /metis/openApi/v1/cacheAIUIMessage` and resolves with the common
response only when `code === 1`. It requires `accessToken` and `aiuiEndpoint`.

Use a secret manager or server-side environment variables. Never expose
credentials in client code or log credentials, signatures, or message content.
