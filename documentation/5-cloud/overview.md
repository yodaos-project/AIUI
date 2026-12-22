# Cloud 能力概览

AIUI Cloud 为第三方系统提供连接 Rokid 云服务和 Glasses 设备的服务端集成能力。它适合由业务服务、定时任务或外部 Agent 发起调用，将云端事件转化为用户在 Glasses 上可以接收和处理的信息。

## 集成方式

可以在 Node.js 服务中使用 `@yodaos-pkg/cloud-integration`，也可以在其他服务端环境直接调用 HTTPS 接口。实时接收需要支持设置握手请求头的 WebSocket 客户端。

账号查询和消息暂存使用 `accessToken`，实时消息签名使用 `realtimeSk`，眼镜通知使用 `token`。在实时消息接口中，仅发送操作可以显式选择 `accessToken` 代替签名。

## 安装 npm 包

请使用 Node.js 20 或更高版本。实时消息推送需要 SDK 1.2.0 或更高版本。

```bash
npm install @yodaos-pkg/cloud-integration
```

```js
import { CloudIntegration } from '@yodaos-pkg/cloud-integration'

const cloud = new CloudIntegration({
  token: process.env.ROKID_SK,
  realtimeSk: process.env.AIUI_REALTIME_SK,
  accessToken: process.env.ACCOUNT_ACCESS_TOKEN,
  aiuiEndpoint: process.env.AIUI_ENDPOINT,
})
```

只需要配置实际调用的方法所需的凭据。SK 和账号认证信息都是敏感凭据，请将它们保存在服务端环境变量或密钥管理服务中，不要写入 AIUI 页面代码、客户端包、源码仓库或日志。

## 安装 Cloud Integration Skill

`aiui-cloud-integration` Skill 为 AI 编码助手提供 HTTPS、WebSocket、页面跳转和错误处理的集成上下文。可以通过以下命令添加：

```bash
npx skills add https://github.com/yodaos-project/AIUI/tree/main/skills/aiui-cloud-integration
```

Skill 用于辅助开发和生成集成代码，不会代替 SK，也不会自动发送通知。

## 下一步

| 任务 | 成功结果 |
| --- | --- |
| 系统智能体[获取账号 Token](./account-token.md) | `getToken()` 返回不透明字符串。 |
| 按账号和智能体进行[消息暂存](./messaging.md#消息暂存) | `saveTemporaryMessage()` 返回 `code: 1`。新值覆盖旧值，10 分钟内可消费一次。 |
| [实时消息推送](./messaging.md#实时消息推送) | `cloud.connectMessages()` 返回绑定账号和智能体的 `messages` 对象。`messages.send()` 返回 `code: 0` 和 `data: true`。 |
| [通过 WebSocket 实时接收](./messaging.md#通过-websocket-实时接收) | 先用 `messages.onMessage(handler)` 注册回调，再调用 `await messages.open()` 等待连接就绪。 |
| [补收离线消息](./messaging.md#补收离线消息) | `messages.pullUnread()` 返回 `code: 0` 和 `data` 数组并消费该批消息，无需打开 WebSocket。 |
| 向眼镜[下发通知](./notifications.md)，可在点击后打开页面 | `sendNotification()` 返回 `code: 1` 和 `data.success: true`。 |
