# Real-time messaging

Use this service to send text to an account, receive live updates on a server,
and recover unread messages after an outage. For a single temporary page value
see [temporary message storage](messaging.md). For alerts on Glasses see
[notifications](notifications.md).

Use `@yodaos-pkg/cloud-integration` 1.2.0 or later on Node.js 20 or later.
Configure `new CloudIntegration({ realtimeSk: process.env.AIUI_REALTIME_SK })`
with the agent's developer SK. Never infer it from the notification `token`.
Keep the SK and signatures off clients and out of logs. Browser WebSocket
cannot supply the required handshake header.

- For live delivery, await `connectMessages({ accountId, agentId, client, onMessage, onError })`
  before sending. The same three identifiers replace a previous connection.
  Handle rejected handshakes, subsequent errors, and closure via `stream.closed`.
  Use `await stream.close()` to disconnect. Never send application data upstream.
- Use `sendMessage({ accountId, agentId, messageId, message, expiration })`.
  Generate `messageId` with `randomUUID().replaceAll('-', '')` from `node:crypto`.
  Reuse it only for retries of the same message. Deduplication is permanent
  per agent. Limit text to 1024 characters. Omit `expiration` for one day
  or pass an integer from 1 to 7. Success is `code === 0 && data === true`,
  including duplicates. Only sends can select `auth: 'access_token'` with
  a configured `accessToken`.
- For an offline example, disconnect every receiver and send a different
  message with a fresh ID. `pullUnread({ accountId, agentId })` returns
  `code === 0` with a `data` array of frames and consumes that batch.
  Each frame has `messageId`, `agentId`, `accountId`, `timestamp` (milliseconds),
  and `message`. At most five unread items remain per account. Delivery
  to any online receiver marks the item read.

For direct HTTPS requests and WSS, follow the
[public messaging contract and executable example](https://github.com/yodaos-project/AIUI/blob/main/documentation/5-cloud/messaging.en-US.md#real-time-messaging).
Send `sign` only in a header. Do not include credentials in URLs.
