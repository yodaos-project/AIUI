# Cloud Overview

AIUI Cloud provides server-side integration capabilities that connect third-party systems with Rokid cloud services and Glasses devices. Business services, scheduled jobs, and external agents can use it to turn cloud events into information that users can receive and act on through their Glasses.

## Integration options

Use the `@yodaos-pkg/cloud-integration` package in a Node.js service or call the HTTPS endpoints directly from another server environment. For live delivery, use a WebSocket client that can set handshake headers.

Both options follow the same endpoint contracts. Account endpoints use `access_token`, while notification delivery uses a Rokid account SK. These are distinct server-side credentials and must not be mixed.

## Install the npm package

Use Node.js 20 or later. Real-time messaging requires SDK 1.2.0 or later.

```bash
npm install @yodaos-pkg/cloud-integration
```

The following configuration covers account lookup, temporary storage and Glasses notifications.

```js
import { CloudIntegration } from '@yodaos-pkg/cloud-integration'

const cloud = new CloudIntegration({
  token: process.env.ROKID_SK,
  accessToken: process.env.ACCOUNT_ACCESS_TOKEN,
  aiuiEndpoint: process.env.AIUI_ENDPOINT,
})
```

For real-time messaging alone, use `new CloudIntegration({ realtimeSk: process.env.AIUI_REALTIME_SK })`. The SDK uses the agent's developer SK to sign sends, unread retrieval and WebSocket handshakes.

Configure only the credentials required by the methods you call. Store credentials in server-side environment variables or a secret manager, and never include them in AIUI page code, client bundles, source control, or logs.

## Install the Cloud Integration Skill

The `aiui-cloud-integration` Skill gives AI coding assistants integration context for HTTPS, WebSocket, page navigation, and error handling. Add it with:

```bash
npx skills add https://github.com/yodaos-project/AIUI/tree/main/skills/aiui-cloud-integration
```

The Skill assists development and code generation. It does not replace the SK or send notifications automatically.

## Next step

| Task | Successful result |
| --- | --- |
| [Get an account token](./account-token.en-US.md) for a system agent | `getToken()` returns an opaque string. |
| [Store a temporary message](./messaging.en-US.md#temporary-message-storage) for one account and agent | `saveTemporaryMessage()` returns `code: 1`. The latest value replaces the previous one and can be consumed once within 10 minutes. |
| [Send real-time messages](./messaging.en-US.md#real-time-messaging) | `cloud.connectMessages()` returns a `messages` object bound to an account and agent. `messages.send()` returns `code: 0` and `data: true`. |
| [Receive updates over WebSocket](./messaging.en-US.md#receive-updates-over-websocket) | Register `messages.onMessage(handler)`, then `await messages.open()` to wait for the connection. |
| [Retrieve offline messages](./messaging.en-US.md#retrieve-offline-messages) | `messages.pullUnread()` returns `code: 0` and a `data` array, marking those messages as read without opening a WebSocket. |
| [Send a Glasses notification](./notifications.en-US.md) with optional page navigation | `sendNotification()` returns `code: 1` and `data.success: true`. |
