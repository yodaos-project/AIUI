# Cloud Overview

AIUI Cloud provides server-side integration capabilities that connect third-party systems with Rokid cloud services and Glasses devices. Business services, scheduled jobs, and external agents can use it to turn cloud events into information that users can receive and act on through their Glasses.

## Integration options

Use the `@yodaos-pkg/cloud-integration` package in a Node.js service or call the HTTPS endpoints directly from another server environment. For live delivery, use a WebSocket client that can set handshake headers.

Account lookup and temporary storage use `access_token`. Notifications use the Rokid account SK. Real-time messaging uses the agent’s developer SK. These credentials are not interchangeable.

## Install the npm package

Use Node.js 20 or later. Choose one installation method and run its commands in your **server project directory**.

**For notifications only**, you can use version 1.0.0 from npm. Its only method is `sendNotification()`.

```bash
npm install @yodaos-pkg/cloud-integration@1.0.0
```

**For account lookup, temporary storage, or real-time messaging**, install version 1.2.0 from the [AIUI repository](https://github.com/yodaos-project/AIUI). It also supports notifications. The commands below assume you downloaded the repository into an `AIUI` folder alongside your server project.

```bash
npm pack ../AIUI/packages/cloud-integration
npm install ./yodaos-pkg-cloud-integration-1.2.0.tgz
npm ls @yodaos-pkg/cloud-integration
```

Adjust the first path to match your checkout. `npm pack` creates an archive in the current directory. Use its filename in the second command. For this example, `npm ls` should show `@yodaos-pkg/cloud-integration@1.2.0`. If it still shows 1.0.0, check that you installed the archive in the same project that runs your script.

This configuration uses 1.2.0 for account lookup (system agents only), temporary storage, and notifications.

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

Optionally, install `aiui-cloud-integration` to help your coding assistant with HTTPS, WebSockets, page navigation, and error handling. Check the [Skills CLI prerequisites](../0-guide/quickstart/ai-dev.en-US.md#install-the-skill) before running this command in your server project.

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
