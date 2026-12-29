# Cloud 能力概览

AIUI Cloud 为第三方系统提供连接 Rokid 云服务和 Glasses 设备的服务端集成能力。它适合由业务服务、定时任务或外部 Agent 发起调用，将云端事件转化为用户在 Glasses 上可以接收和处理的信息。

## 集成方式

可以在 Node.js 服务中使用 `@yodaos-pkg/cloud-integration`，也可以在其他服务端环境直接调用 HTTPS 接口。实时接收需要支持设置握手请求头的 WebSocket 客户端。

账号查询和消息暂存使用 `access_token`，通知下发使用 Rokid 账号 SK，实时消息使用智能体的开发者 SK。三种凭据不能混用。

## 安装 npm 包

准备 Node.js 20 或更高版本。在**服务端项目目录**中，根据所需功能选择一种安装方式。

**仅下发眼镜通知**时，可使用 npm 上的 1.0.0。这个版本只提供 `sendNotification()`。

```bash
npm install @yodaos-pkg/cloud-integration@1.0.0
```

**查询账号、暂存消息或收发实时消息**时，使用 [AIUI 仓库](https://github.com/yodaos-project/AIUI)中的 1.2.0 源码包。它也支持通知。假设已将仓库下载到与服务端项目同级的 `AIUI` 目录，运行以下命令。

```bash
npm pack ../AIUI/packages/cloud-integration
npm install ./yodaos-pkg-cloud-integration-1.2.0.tgz
npm ls @yodaos-pkg/cloud-integration
```

仓库位置不同时，调整第一行的路径。`npm pack` 在当前目录生成压缩包，第二行的文件名以实际输出为准。本例中 `npm ls` 应列出 `@yodaos-pkg/cloud-integration@1.2.0`。如果仍显示 1.0.0，检查是否在运行脚本的服务端项目中安装了该压缩包。

以下配置使用 1.2.0，适用于系统智能体的账号查询、消息暂存和眼镜通知。

```js
import { CloudIntegration } from '@yodaos-pkg/cloud-integration'

const cloud = new CloudIntegration({
  token: process.env.ROKID_SK,
  accessToken: process.env.ACCOUNT_ACCESS_TOKEN,
  aiuiEndpoint: process.env.AIUI_ENDPOINT,
})
```

如果只使用实时消息，可用 `new CloudIntegration({ realtimeSk: process.env.AIUI_REALTIME_SK })` 创建客户端。SDK 使用智能体的开发者 SK 为消息发送、离线补收和 WebSocket 握手签名。

只需要配置实际调用的方法所需的凭据。SK 和账号认证信息都是敏感凭据，请将它们保存在服务端环境变量或密钥管理服务中，不要写入 AIUI 页面代码、客户端包、源码仓库或日志。

## 安装 Cloud Integration Skill

如果用编码助手处理 HTTPS、WebSocket、页面跳转和错误处理，可以选装 `aiui-cloud-integration`。先确认满足 [Skills CLI 的安装要求](../0-guide/quickstart/ai-dev.md#安装-skill)，再在服务端项目中运行以下命令。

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
