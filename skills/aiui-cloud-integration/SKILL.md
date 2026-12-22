---
name: "aiui-cloud-integration"
description: "Integrate server-side AIUI agents with Rokid account lookup, temporary storage, real-time messaging, and Rokid Glasses notifications through @yodaos-pkg/cloud-integration or HTTPS and WebSocket. Invoke for AIUI cloud credentials, cached messages, real-time delivery, offline recovery, notification delivery, or notification-triggered page navigation."
---

# AIUI Cloud Integration

Use this skill for server-side AIUI cloud integrations. Choose the relevant
reference instead of loading every API contract:

- For the system-agent-only account token endpoint, read
  [references/account-services.md](references/account-services.md).
- For temporarily storing a message for an agent to consume once, read
  [references/messaging.md](references/messaging.md).
- For server-side text delivery, WebSocket reception and offline retrieval,
  read [references/realtime-messaging.md](references/realtime-messaging.md).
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

Use `token` only for notifications, `accessToken` for account services and
temporary storage, and `realtimeSk` for signed messaging. Only `messages.send()`
supports explicitly selecting `accessToken` instead of a signature. Keep all
credentials server-side. Never log credentials, signatures, or message content.

For package signatures and current implementation details, read
[`packages/cloud-integration/README.md`](../../packages/cloud-integration/README.md)
when working in this repository.
