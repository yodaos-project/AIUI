# Messaging

Choose how to deliver an update from your server.

- Use [temporary message storage](#temporary-message-storage) to leave a single value for an agent to read when a page opens.
- Use [real-time messaging](#real-time-messaging) to send text to an account. Your service can [receive updates over WebSocket](#receive-updates-over-websocket) and [retrieve offline messages](#retrieve-offline-messages) after reconnecting.
- Use [notifications](./notifications.en-US.md) to display an alert on Glasses or open a page when the user selects it.

## Temporary message storage

The message cache endpoint lets a server store one message for the current account and a specific AIUI agent. A later page or process consumes it once through `getAIUICacheMessage`. This endpoint is not part of the AIUI OpenAPI.

### Use the npm package

```js
import { CloudIntegration } from '@yodaos-pkg/cloud-integration'

const cloud = new CloudIntegration({
  accessToken: process.env.ACCOUNT_ACCESS_TOKEN,
  aiuiEndpoint: process.env.AIUI_ENDPOINT,
})

await cloud.saveTemporaryMessage('7665068936018264064', '/pages/agent/message', {
  customData: 'custom-data',
  content: 'You have a new agent message.',
})
```

`targetAgentId`, `path`, `data.customData`, and `data.content` are required non-empty strings. The SDK maps `targetAgentId` to `agentId` in the HTTP request body. Authentication determines the current account; do not send `accountId` or place `access_token` in the JSON body.

### Use HTTP

```text
POST https://<aiui-host>/metis/openApi/v1/cacheAIUIMessage
```

```bash
curl --location 'https://<aiui-host>/metis/openApi/v1/cacheAIUIMessage' \
  --header 'Content-Type: application/json' \
  --header 'access_token: <ACCOUNT_ACCESS_TOKEN>' \
  --data '{
    "agentId": "7665068936018264064",
    "path": "/pages/agent/message",
    "customData": "custom-data",
    "content": "You have a new agent message."
  }'
```

### Cache and response semantics

- The cache is isolated by the current account ID and `agentId`, and expires after 10 minutes.
- A later write for the same account and agent replaces the previous message; this endpoint is not a queue.
- `getAIUICacheMessage` atomically deletes the cached message after reading it, so callers must not expect repeated reads.
- The common success response contains `code`, `msg`, a millisecond `timestamp`, request `uuid`, and object-valued `data`.
- Only `code === 1` indicates business success. Diagnose other values with redacted `msg` and `uuid` data.

Validate the length, format, and business route of `path`, `customData`, and `content`; never use untrusted values directly for navigation or rendering. Credentials must come from environment variables or a secret manager.

## Real-time messaging

Use `const messages = cloud.connectMessages({ accountId, agentId })` to create a message object for one recipient and agent. The method returns immediately without connecting. `messages.send()` and `messages.pullUnread()` use HTTPS with the bound IDs. A successful send confirms acceptance. To verify live delivery, register a receiver, open the WebSocket, then send and match the incoming `messageId`.

### Test delivery from a Node.js server

Set three server-side environment variables. Use `AIUI_AGENT_ID` for the agent ID, `AIUI_REALTIME_SK` for the corresponding developer secret key (SK), and `ROKID_ACCOUNT_ID` for the target Rokid account ID. Before publication, the agent can send only to its developer. A published agent can also send to linked users.

Use Node.js 20 or later with `@yodaos-pkg/cloud-integration` 1.2.0 or later. The SDK uses built-in `fetch` and the Node.js `ws` client. The standard browser WebSocket API cannot set custom handshake headers. Connect from your server and keep the SK out of web pages, agents, client bundles, and logs.

```bash
npm install @yodaos-pkg/cloud-integration@^1.2.0
```

To use a local checkout instead, run `npm pack ./packages/cloud-integration` from the AIUI repository root. In your server project, run `npm install` with the path to the generated `.tgz` file.

Save the following as `messages.mjs`. Use a dedicated test account and agent to avoid replacing an active connection or consuming unrelated messages.

```js
import { randomUUID } from 'node:crypto'
import { setTimeout as delay } from 'node:timers/promises'
import { CloudIntegration } from '@yodaos-pkg/cloud-integration'

async function run() {
  const cloud = new CloudIntegration({ realtimeSk: process.env.AIUI_REALTIME_SK })
  const target = { accountId: process.env.ROKID_ACCOUNT_ID, agentId: process.env.AIUI_AGENT_ID }
  const messageId = randomUUID().replaceAll('-', '')

  if (process.argv[2] === 'offline') {
    const messages = cloud.connectMessages(target)
    await messages.send({ messageId, message: 'Offline update', expiration: 2 })
    const { data } = await messages.pullUnread()
    if (!data.some(item => item.messageId === messageId)) throw new Error('Missing update')
    console.log('Offline update retrieved')
    return
  }

  let finish
  const result = new Promise(resolve => { finish = resolve })
  const messages = cloud.connectMessages({
    ...target,
    client: 'node-demo',
    onError() { finish('error') },
  })
  const unsubscribe = messages.onMessage(frame => {
    if (frame.messageId === messageId) finish('received')
  })

  try {
    await messages.open()
    await messages.send({ messageId, message: 'Live update' })
    const outcome = await Promise.race([
      result,
      messages.closed.then(() => 'closed'),
      delay(10000, 'timeout', { ref: false }),
    ])
    if (outcome !== 'received') throw new Error('No live update')
    console.log('Live update received')
  } finally {
    unsubscribe()
    await messages.close()
  }
}

run().catch(error => {
  console.error('Messaging failed', error.name, {
    status: error.response?.status,
    code: error.payload?.code,
  })
  process.exitCode = 1
})
```

1. Run `node messages.mjs`. The example registers a handler with `messages.onMessage()` and awaits `messages.open()` before sending. It prints `Live update received` when it receives the matching `messageId`, then closes the connection.
2. Disconnect all receivers for the account and agent, then run `node messages.mjs offline`. This sends a different message with a new ID and fetches unread messages without calling `open()`. It prints `Offline update retrieved` on a match. This operation consumes the entire returned batch.

### Send text from your server

`messages.send({ messageId, message, expiration })` makes the following HTTPS request. The SDK supplies `accountId` and `agentId`. You can omit `expiration`. For direct requests, replace the values in angle brackets.

```http
POST https://rcs.rokid.com/metis/openservice/ws/sendMessage
Content-Type: application/json
sign: <computed value>

{"messageId":"<unique ID>","agentId":"<agent ID>","accountId":"<account ID>","message":"Task complete","expiration":2}
```

| Field | Requirements |
| --- | --- |
| `messageId` | Required nonempty string of up to 32 characters. Generate a new ID for each new message. |
| `agentId` | Required nonempty string identifying the sending agent. |
| `accountId` | Required nonempty string identifying the recipient's Rokid account. |
| `message` | Required nonempty plain text of up to 1024 characters. |
| `expiration` | Optional integer. Unread messages expire after 1 to 7 days. Defaults to 1 day. |

On success, the SDK returns the full response with `code: 0`, `msg`, a millisecond `timestamp`, request identifier `uuid`, and `data: true`. The service permanently deduplicates by `agentId` and `messageId`. Duplicates also return success. Reuse the original ID for retries. Use a new ID for a different recipient or new content, even after the original message expires.

### Receive updates over WebSocket

Pass `client` and `onError` when creating the message object. Register a listener with `messages.onMessage(handler)`, then call `await messages.open()` to connect to the address below. Concurrent calls to `open()` share one handshake.

For direct connections, URL-encode each of the three query values. Supply `sign` in the handshake request header and keep it out of the URL.

```text
wss://rcs.rokid.com/metis/openservice/ws/message?accountId=<account ID>&agentId=<agent ID>&client=<client ID>
```

`accountId` and `agentId` select the recipient and agent. Supply a nonempty client identifier in `client`. A new connection with the same three values replaces the previous one. Different client IDs can coexist. The connection is receive-only. Heartbeat and close control frames are allowed. Sending application data closes the connection.

The SDK passes each valid JSON frame to your handler as an object. Registering the same function twice still invokes it once per frame. The `timestamp` field is Unix time in milliseconds.

```json
{
  "messageId": "<unique ID>",
  "agentId": "<agent ID>",
  "accountId": "<account ID>",
  "timestamp": 1800000000000,
  "message": "Task complete"
}
```

- A failed handshake rejects `messages.open()`. After opening, transport errors, invalid frames and handler failures trigger `onError`. If `onError` itself fails, the SDK closes the connection.
- Call the function returned by `messages.onMessage(handler)` to unsubscribe. Removing the last listener closes a pending or active connection. You can also call `await messages.close()`. Await `messages.closed` for the close code.
- Closing or failing the handshake clears the listeners. To reconnect, create a new message object, register a handler and call `open()`. The original object can still send and fetch unread messages over HTTPS.

### Retrieve offline messages

Delivery to any online receiver marks the message as read. When no receiver is online, the service retains up to five unread messages per account, dropping the oldest on overflow. Call `messages.pullUnread()` to recover messages from the outage. You can do this without opening a WebSocket.

```http
POST https://rcs.rokid.com/metis/openservice/ws/pullUnread
Content-Type: application/json
sign: <computed value>

{"accountId":"<account ID>","agentId":"<agent ID>"}
```

The SDK supplies both required nonempty ID strings in the request body. Success returns `code: 0` and a `data` array of objects matching the WebSocket frame above. An empty inbox returns `[]`. Retrieval marks the returned messages as read. Messages delivered over WebSocket are already read and will not appear here. Process or save the whole batch promptly. If the response is lost, a retry may not recover it.

### Authenticate HTTPS requests and WebSocket handshakes

Use HTTPS and WebSocket clients that support custom headers. By default, the SDK signs with the dedicated `realtimeSk` credential. It never substitutes the notification `token`. For direct requests, compute the header as follows.

1. For HTTPS, select only nonempty strings and numbers actually present in the body. Ignore empty strings, booleans, objects, arrays, and `null`. Omit an absent `expiration` from the calculation and include an explicit `1`. For WebSocket, use the original `accountId`, `agentId`, and `client` values before URL encoding.
2. Sort by ascending field name and concatenate the values without separators, using decimal strings for numbers. For sends, the order is `accountId`, `agentId`, optional `expiration`, `message`, and `messageId`.
3. Append the developer SK. Use a standard library to compute MD5 over the UTF-8 bytes of the combined string. Put the 32 lowercase hexadecimal digits in the `sign` request header. Never transmit the SK or log signatures or message content.

Only the send operation accepts an `access_token` header in place of `sign`. To select this mode, configure `accessToken` and pass `auth: 'access_token'` to `messages.send()`. The SDK omits this option from the JSON body. Retrieval and WebSocket connections always require a signature.

### Handle real-time messaging errors

The SDK throws `CloudIntegrationValidationError` for invalid input and `CloudIntegrationError` for request, parsing, or business failures. On HTTP errors, inspect `error.response?.status` and `error.payload?.code`. Direct callers should check the HTTP status, business code, and type of `data`.

| Code | HTTP status | Action |
| --- | --- | --- |
| `1001`–`1003` | 400 | Check JSON syntax, missing fields, and field types. |
| `1004`–`1006` | 400 | Check the message ID length, expiration range, and text length, respectively. |
| `2001` | 401 for sends, 500 otherwise | Check credentials, field order, UTF-8 encoding, and whether the request included expiration. |
| `2002` | 500 | Check publication status and the recipient's link to the agent. |
| `2003` | 500 | Slow down. The default rate limit is 100 requests per second for each SK, each agent, and each account. |
| `2004`, `2005` | 500 | For upstream or service errors, back off and limit retries. Keep the original message ID when resending. |
