# 网络开发

根据服务怎样返回数据来选择接口。

| 需求 | 接口 |
| --- | --- |
| 读取配置、加载列表、提交表单 | [HTTPS](/AIUI/api/network-https)，用 `fetch()` 或 `wx.request()` 发起请求 |
| 边接收边显示同一次响应的内容 | [数据流](/AIUI/api/network-streams)，用 `response.body` 读取分块 |
| 持续接收服务端推送的任务进度或文本 | [服务端发送事件（SSE）](/AIUI/api/network-event-source)，用 `EventSource` 订阅 |
| 页面和服务端都需要主动发送消息 | [WebSocket](/AIUI/api/network/websocket)，建立双向连接 |

第一次接入时，从[发起请求与处理失败](./usage.md)开始。要把请求结果、加载状态和错误都显示在页面上，可以跟着[加载并显示远程数据](../../../4-tutorials/data/load-remote-data.md)完成一个页面。有本地通信需求时，先查看[局域网通信](./lan.md)。
