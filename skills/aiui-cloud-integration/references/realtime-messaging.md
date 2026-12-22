# Real-time messaging

Use this service to send text to an account, receive live updates on a server,
and recover unread messages after an outage. For a single temporary page value
see [temporary message storage](messaging.md). For alerts on Glasses see
[notifications](notifications.md).

Use `@yodaos-pkg/cloud-integration` 1.2.0 or later on Node.js 20 or later.
Configure `const cloud = new CloudIntegration({ realtimeSk: process.env.AIUI_REALTIME_SK })`
with the agent's developer SK. Never infer it from the notification `token`.
Keep the SK and signatures off clients and out of logs. Browser WebSocket
cannot supply the required handshake header.

Use `const messages = cloud.connectMessages({ accountId, agentId })` for each
destination. The object binds both IDs synchronously. Only `open()`
starts a WebSocket. Keep send and unread retrieval on this object.

- For live delivery, also pass `client` and `onError` to `cloud.connectMessages()`.
  Register `const unsubscribe = messages.onMessage(handler)` before
  `await messages.open()`, then send. A new connection with the same three
  identifiers replaces the previous one. Handle rejected handshakes, later
  errors via `onError` and closure via `messages.closed`. Call `unsubscribe()`
  to remove the handler. Removing the last handler or calling
  `await messages.close()` stops reception. Create a new object to reconnect.
  Never send application data upstream over WebSocket.
- Use `messages.send({ messageId, message, expiration })`.
  Generate `messageId` with `randomUUID().replaceAll('-', '')` from `node:crypto`.
  Reuse it only for retries of the same message. Deduplication is permanent
  per agent. Limit text to 1024 characters. Omit `expiration` for one day
  or pass an integer from 1 to 7. Success is `code === 0 && data === true`,
  including duplicates. Only sends can select `auth: 'access_token'` with
  a configured `accessToken`.
- For an offline example, disconnect every receiver and send a different
  message with a fresh ID. Call `messages.pullUnread()` without
  opening the receiver. It returns `code === 0` with a `data` array of frames
  and consumes that batch.
  Each frame has `messageId`, `agentId`, `accountId`, `timestamp` (milliseconds),
  and `message`. At most five unread items remain per account. Delivery
  to any online receiver marks the item read.

For direct HTTPS requests and WSS, follow the
[public messaging contract and executable example](https://github.com/yodaos-project/AIUI/blob/main/documentation/5-cloud/messaging.en-US.md#real-time-messaging).
Send `sign` only in a header. Do not include credentials in URLs.
