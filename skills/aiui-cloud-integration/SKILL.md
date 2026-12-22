---
name: "aiui-cloud-integration"
description: "Integrate server-side AIUI agents with Rokid account lookup, temporary storage, real-time messaging, and Rokid Glasses notifications through @yodaos-pkg/cloud-integration or HTTPS and WebSocket. Invoke for AIUI cloud credentials, cached messages, real-time delivery, offline recovery, notification delivery, or notification-triggered page navigation."
---

# AIUI Cloud Integration

Use this skill for server-side AIUI cloud integrations. Choose the relevant
reference instead of loading every API contract:

- For the system-agent-only account token endpoint, read
  [references/account-services.md](references/account-services.md).
- For a value an agent will consume once, read
  [Temporary message storage](references/messaging.md#temporary-message-storage).
- For server-side text delivery, WebSocket reception and offline retrieval,
  read [Real-time messaging](references/messaging.md#real-time-messaging).
- For Rokid Glasses notification delivery and notification-triggered page
  navigation, read [references/notifications.md](references/notifications.md).

## Package

Use Node.js 20 or later. Real-time messaging requires version 1.2.0 or later.

```bash
npm install @yodaos-pkg/cloud-integration
```

Choose credentials for the requested operation. For example, use the Rokid
account SK to send a Glasses notification.

```js
import { randomUUID } from 'node:crypto'
import { CloudIntegration } from '@yodaos-pkg/cloud-integration'

const cloud = new CloudIntegration({
  token: process.env.ROKID_SK,
})

await cloud.sendNotification({
  messageId: randomUUID().replaceAll('-', ''),
  accountId: 'target-account-id',
  message: {
    agentId: 'agent-id',
    content: 'Notification text shown on the Glasses.',
  },
})
```

For other server environments, use the HTTPS and WebSocket contracts in
the relevant reference. Preserve the documented header and field names.

The account `accessToken` and notification `token` (Rokid account SK) are
different credentials. Keep both server-side in environment variables or a
secret manager. Never copy either into page code, client bundles, source
control, logs, or user-visible errors.

Use a separate developer SK as `realtimeSk` for all real-time messaging.
Sign sends, unread retrieval and WebSocket handshakes on the server.
Never log credentials, signatures, or message content.

For package signatures and current implementation details, read
[`packages/cloud-integration/README.md`](../../packages/cloud-integration/README.md)
when working in this repository.
