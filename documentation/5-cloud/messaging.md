# 消息服务

根据接收方使用消息的方式，选择合适的服务端接口。

- 如果智能体要在页面打开时读取一次数据，使用[消息暂存](#消息暂存)。
- 如果要向指定账号发送文本，使用[实时消息推送](#实时消息推送)。接收服务可以[通过 WebSocket 实时接收](#通过-websocket-实时接收)，也可以在恢复连接后[补收离线消息](#补收离线消息)。
- 如果要在眼镜上显示提醒，或在用户点击后打开页面，使用[通知下发](./notifications.md)。

## 消息暂存

暂存消息接口让服务端按当前账号和指定智能体暂存一条消息，供后续页面或进程通过 `getAIUICacheMessage` 一次性消费。它不属于 AIUI 侧 OpenAPI。

### 使用 npm 包

```js
import { CloudIntegration } from '@yodaos-pkg/cloud-integration'

const cloud = new CloudIntegration({
  accessToken: process.env.ACCOUNT_ACCESS_TOKEN,
  aiuiEndpoint: process.env.AIUI_ENDPOINT,
})

await cloud.saveTemporaryMessage('7665068936018264064', '/pages/agent/message', {
  customData: 'custom-data',
  content: '您有一条新的智能体消息',
})
```

`targetAgentId`、`path`、`data.customData` 和 `data.content` 都是必填非空字符串。SDK 会把 `targetAgentId` 映射为 HTTP 请求体中的 `agentId`。当前账号由认证上下文确定，不要传入 `accountId`，也不要把 `access_token` 放进 JSON 请求体。

### 使用 HTTP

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
    "content": "您有一条新的智能体消息"
  }'
```

### 缓存与响应语义

- 缓存按当前账号 ID 和 `agentId` 隔离，有效期为 10 分钟。
- 同一账号、同一智能体再次写入时，新消息覆盖旧消息；该接口不是消息队列。
- `getAIUICacheMessage` 获取消息后会原子删除缓存，不能假设可以重复读取。
- 成功响应使用通用结构，包含 `code`、`msg`、毫秒时间戳 `timestamp`、请求 `uuid` 和对象类型的 `data`。
- 仅 `code === 1` 表示业务成功。其他值应结合脱敏后的 `msg` 和 `uuid` 排查。

服务端应校验 `path`、`customData` 和 `content` 的长度、格式及业务路由，不要把不可信数据直接用于页面跳转或渲染。认证凭据只能来自环境变量或密钥管理系统。

## 实时消息推送

用 `const messages = cloud.connectMessages({ accountId, agentId })` 创建绑定接收账号和智能体的消息对象。这个方法同步返回，不建立网络连接。`messages.send()` 和 `messages.pullUnread()` 通过 HTTPS 使用已绑定的两个 ID。发送成功只表示服务已接受请求。要验证实时投递，请先注册接收回调并打开 WebSocket，再发送消息并核对收到的 `messageId`。

### 在 Node.js 服务端验证收发

准备智能体 ID、该智能体对应的开发者密钥（SK）和目标 Rokid 账号 ID，分别设为服务端环境变量 `AIUI_AGENT_ID`、`AIUI_REALTIME_SK` 和 `ROKID_ACCOUNT_ID`。智能体上架前只能发送给开发者本人，上架后还可发送给已绑定的用户。

使用 Node.js 20 或更高版本和 `@yodaos-pkg/cloud-integration` 1.2.0 或更高版本。SDK 使用内置 `fetch` 和 Node.js 的 `ws` 客户端。浏览器标准 WebSocket 不能自定义握手请求头。请在服务端建立连接，切勿把 SK 放进网页、智能体、客户端包或日志。

```bash
npm install @yodaos-pkg/cloud-integration@^1.2.0
```

也可以从本地源码安装。在 AIUI 仓库根目录运行 `npm pack ./packages/cloud-integration`，然后在服务端项目中运行 `npm install`，参数为生成的 `.tgz` 文件路径。

将以下代码保存为 `messages.mjs`。使用专门的测试账号和智能体，避免挤掉已有连接或消费其他业务的未读消息。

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

1. 运行 `node messages.mjs`。示例先通过 `messages.onMessage()` 注册回调，等待 `messages.open()` 完成后再发送。收到匹配的 `messageId` 后输出 `Live update received`，随后关闭连接。
2. 确认同一账号和智能体的所有接收端都已断开，再运行 `node messages.mjs offline`。示例不调用 `open()`，用新 ID 发送另一条消息并拉取未读，匹配成功后输出 `Offline update retrieved`。这次拉取会消费返回的整批消息。

### 从服务端发送文本

`messages.send({ messageId, message, expiration })` 调用以下 HTTPS 接口。SDK 自动填入 `accountId` 和 `agentId`，`expiration` 可以省略。直接调用时请替换尖括号中的值。

```http
POST https://rcs.rokid.com/metis/openservice/ws/sendMessage
Content-Type: application/json
sign: <computed value>

{"messageId":"<unique ID>","agentId":"<agent ID>","accountId":"<account ID>","message":"Task complete","expiration":2}
```

| 字段 | 要求 |
| --- | --- |
| `messageId` | 必填非空字符串，最多 32 个字符。每条新消息生成一个 ID。 |
| `agentId` | 必填非空字符串，发送方智能体 ID。 |
| `accountId` | 必填非空字符串，接收方 Rokid 账号 ID。 |
| `message` | 必填非空纯文本，最多 1024 个字符。 |
| `expiration` | 可选整数，未读有效期为 1 到 7 天，省略时为 1 天。 |

成功时 SDK 返回完整响应，含 `code: 0`、`msg`、毫秒时间戳 `timestamp`、请求标识 `uuid` 和 `data: true`。服务永久按 `agentId` 和 `messageId` 去重，重复请求也会返回成功。重试同一条消息要复用原 ID，给其他账号发新消息也要换 ID。未读过期后仍不能复用旧 ID 发送新内容。

### 通过 WebSocket 实时接收

创建消息对象时传入 `client` 和 `onError`。先用 `messages.onMessage(handler)` 注册回调，再调用 `await messages.open()` 连接以下地址。并发调用 `open()` 共用一次握手。

直接接入时，对三个查询参数的值分别进行 URL 编码，在握手请求头中传递 `sign`，不要把签名放进 URL。

```text
wss://rcs.rokid.com/metis/openservice/ws/message?accountId=<account ID>&agentId=<agent ID>&client=<client ID>
```

`accountId` 和 `agentId` 指定接收范围，`client` 是非空客户端标识。三者相同的新连接会替换旧连接。不同的 `client` 可以同时在线。连接仅用于接收消息，允许心跳和关闭控制帧，上行业务消息会导致断开。

SDK 把每条有效的 JSON 消息解析为对象并传给回调。重复注册同一个函数只会收到一次通知。`timestamp` 为 Unix 毫秒时间戳。

```json
{
  "messageId": "<unique ID>",
  "agentId": "<agent ID>",
  "accountId": "<account ID>",
  "timestamp": 1800000000000,
  "message": "Task complete"
}
```

- 握手失败时，`messages.open()` 返回的 Promise 会被拒绝。连接打开后，传输错误、无效消息和消息回调失败会触发 `onError`。如果 `onError` 本身失败，SDK 会关闭连接。
- 调用 `messages.onMessage(handler)` 返回的函数可取消注册。移除最后一个回调会关闭正在建立或已打开的连接。也可以主动调用 `await messages.close()`。通过 `await messages.closed` 获取关闭码。
- 关闭或握手失败后，SDK 会清理监听器。要重新接收，请创建新消息对象、注册回调并调用 `open()`。原对象仍可通过 HTTPS 发送和补收消息。

### 补收离线消息

只要有一个在线接收端成功收到消息，服务就会将它标为已读。无人在线时保留未读，每个账号最多保留 5 条，超出时丢弃最早的一条。调用 `messages.pullUnread()` 补收离线期间的消息，无需打开 WebSocket。

```http
POST https://rcs.rokid.com/metis/openservice/ws/pullUnread
Content-Type: application/json
sign: <computed value>

{"accountId":"<account ID>","agentId":"<agent ID>"}
```

请求体中的两个 ID 均为必填非空字符串，由 SDK 自动填入。成功时返回 `code: 0`，`data` 是与实时消息结构相同的数组，没有未读时为 `[]`。返回的消息随即标为已读，已通过 WebSocket 投递的消息也不会再次返回。请及时处理或保存整批结果，拉取响应丢失时无法保证能再次取回。

### 为 HTTPS 请求和 WebSocket 握手鉴权

使用支持自定义请求头的 HTTPS 和 WebSocket 客户端。SDK 默认使用独立的 `realtimeSk` 生成 `sign`，不会使用眼镜通知的 `token`。直接调用时按以下规则生成请求头。

1. 对 HTTPS 请求，只选择实际提交的非空字符串和数字。忽略空字符串、布尔值、对象、数组和 `null`。省略的 `expiration` 不参与计算，显式传入的 `1` 参与计算。对 WebSocket，使用编码前的 `accountId`、`agentId`、`client`。
2. 按字段名字典序升序排列，无分隔符地拼接各字段的值，数字用十进制字符串表示。发送时的顺序是 `accountId`、`agentId`、可选的 `expiration`、`message`、`messageId`。
3. 在末尾追加开发者 SK，使用标准库对整个字符串的 UTF-8 字节计算 MD5，将 32 位小写十六进制结果放入 `sign` 请求头。不要传输 SK，也不要记录签名或消息内容。

仅发送接口还可使用 `access_token` 请求头代替 `sign`。在 SDK 中配置 `accessToken` 并在调用 `messages.send()` 时显式指定 `auth: 'access_token'`。该选项不会进入 JSON 请求体。拉取和连接始终要求签名。

### 处理实时消息错误

SDK 在参数错误时抛出 `CloudIntegrationValidationError`，在请求、解析或业务失败时抛出 `CloudIntegrationError`。HTTP 失败时可检查 `error.response?.status` 和 `error.payload?.code`。直接调用时同时检查 HTTP 状态、业务码和 `data` 类型。

| 业务码 | HTTP 状态 | 处理方式 |
| --- | --- | --- |
| `1001`–`1003` | 400 | 检查 JSON、缺失字段和字段类型。 |
| `1004`–`1006` | 400 | 分别检查消息 ID 长度、有效期和文本长度。 |
| `2001` | 发送时 401，其他操作 500 | 核对凭据、字段顺序、UTF-8 编码及有效期是否实际提交。 |
| `2002` | 500 | 检查智能体上架状态和目标用户的绑定关系。 |
| `2003` | 500 | 降低请求速率。SK、智能体和账号三个维度默认各限每秒 100 次。 |
| `2004`、`2005` | 500 | 上游或服务暂时出错。延迟并限制重试次数，重发时沿用原消息 ID。 |
