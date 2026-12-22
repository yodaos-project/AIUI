# Messaging

<a name="temporary-messaging"></a>

## Temporary message storage

Use this capability when a server needs to temporarily store one message for a
specific agent and a later page or process will consume it once. It uses an
account-center credential in the `access_token` header and is not an AIUI-side
OpenAPI method.

With the npm package, configure `accessToken` and an explicit `aiuiEndpoint`;
the contract does not specify a universal AIUI host:

```js
const cloud = new CloudIntegration({
  accessToken: process.env.ACCOUNT_ACCESS_TOKEN,
  aiuiEndpoint: process.env.AIUI_ENDPOINT,
})

await cloud.saveTemporaryMessage('agent-id', '/pages/agent/message', {
  customData: 'custom-data',
  content: 'You have a new agent message.',
})
```

The equivalent direct request is:

```bash
curl --location "${AIUI_ENDPOINT}/metis/openApi/v1/cacheAIUIMessage" \
  --header 'Content-Type: application/json' \
  --header "access_token: ${ACCOUNT_ACCESS_TOKEN}" \
  --data '{
    "agentId": "agent-id",
    "path": "/pages/agent/message",
    "customData": "custom-data",
    "content": "You have a new agent message."
  }'
```

The HTTP form is `POST /metis/openApi/v1/cacheAIUIMessage`, with
`Content-Type: application/json` and `access_token`. The SDK maps
`targetAgentId` to the HTTP body's `agentId`; `targetAgentId`, `path`,
`data.customData`, and `data.content` are required non-empty strings.
Authentication determines the account; never add `accountId` or `access_token`
to the JSON body.

The stored message is isolated by authenticated account ID and `agentId`,
expires after 10 minutes, and is replaced by a later value for the same pair.
It is not a queue. `getAIUICacheMessage` atomically consumes and deletes the
value, so do not design for repeated reads.

The common response contains numeric `code`, string `msg`, millisecond
`timestamp`, request `uuid`, and object `data`. Only `code === 1` is success.
Validate `path`, `customData`, and `content` before using them for navigation or
rendering. Redact credentials and sensitive payloads from diagnostics.

## Real-time messaging

Use this service to send text to an account, receive live updates on a server,
and recover unread messages after an outage. For a single page value, use
[temporary message storage](#temporary-message-storage). For alerts on Glasses,
see [notifications](notifications.md).

Use `@yodaos-pkg/cloud-integration` 1.2.0 or later on Node.js 20 or later.
Configure `const cloud = new CloudIntegration({ realtimeSk: process.env.AIUI_REALTIME_SK })`
with the agent's developer SK. Never infer it from the notification `token`.
Keep credentials and signatures on the server. Never log them or the message
content. Browser WebSocket cannot supply the required handshake header.

Use `const messages = cloud.connectMessages({ accountId, agentId })` for each
destination. The object binds both IDs synchronously. `messages.send()` and
`messages.pullUnread()` use HTTPS. Only `messages.open()` starts a WebSocket.

For direct HTTPS requests and WSS, follow the
[public messaging contract and executable example](https://github.com/yodaos-project/AIUI/blob/main/documentation/5-cloud/messaging.en-US.md#real-time-messaging).
Send `sign` only in a header. Do not include credentials in URLs.
The handshake follows the documented header contract. Production authentication,
delivery, deduplication and unread retention have not been verified.

### Send text from your server

Call `await messages.send({ messageId, message, expiration })`. Generate a new
`messageId` with `randomUUID().replaceAll('-', '')` from `node:crypto`.
Reuse it only for retries of the same message. Deduplication is permanent
per agent. Limit text to 1024 characters. Omit `expiration` for one day
or pass an integer from 1 to 7. Success is `code === 0 && data === true`,
including duplicates. Only sends can select `auth: 'access_token'` with
a configured `accessToken`.

### Receive updates over WebSocket

For live delivery, also pass `client` and `onError` to `cloud.connectMessages()`.
Register `const unsubscribe = messages.onMessage(handler)` before
`await messages.open()`, then send and match the incoming `messageId`.
Each frame has `messageId`, `agentId`, `accountId`, `timestamp` (milliseconds),
and `message`. A new connection with the same account, agent and client IDs
replaces the previous one. Never send application data upstream over WebSocket.

A failed handshake rejects `messages.open()`. Handle later errors via `onError`
and await `messages.closed` for the close code. Call `unsubscribe()` to remove
the handler. Removing the last handler or calling `await messages.close()`
stops reception. Create a new object to reconnect.

### Retrieve offline messages

Delivery to any online receiver marks the item read. At most five unread items
remain per account. To test offline retrieval, disconnect every receiver and
send a different message with a fresh ID. Call `await messages.pullUnread()`
without opening the receiver. It returns `code === 0` with a `data` array of
WebSocket frames and consumes that batch.
