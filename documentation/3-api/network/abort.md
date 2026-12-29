# 取消操作与设置超时
<!-- aiui-stability: module=2 -->

将 `AbortSignal` 传给 [fetch](/AIUI/api/network-https) 等支持取消的 API。用 `AbortController` 响应用户取消，用 `AbortSignal.timeout()` 限制等待时间。

## 限制请求时间并允许取消

从页面操作中创建控制器。在取消按钮里调用 `controller.abort()`。下面的请求最晚在 5 秒后达到超时信号：

```javascript
const controller = new AbortController();
const signal = AbortSignal.any([
  controller.signal,
  AbortSignal.timeout(5000),
]);

try {
  const response = await fetch('https://api.example.com/status', { signal });
  console.log(await response.json());
} catch (error) {
  if (!signal.aborted) throw error;
  console.log(signal.reason);
}
```

已取消的信号可直接传给请求，Promise 会用信号的取消原因拒绝。读取响应体时也要处理取消带来的拒绝。

## API Reference

### `AbortController`

#### `new AbortController()`

创建控制器。通过 `controller.signal` 取得与它关联的信号，多次读取返回同一个对象。

#### `abort(reason?)`

取消关联信号并派发 `abort` 事件。第一次调用生效。省略原因时使用名为 `AbortError` 的 `DOMException`。

### `AbortSignal`

#### `AbortSignal.abort(reason?)`

返回新的已取消信号。保留传入的原始值，包括 `null`。省略原因时使用 `AbortError`。创建时不会再派发 `abort` 事件。

#### `AbortSignal.timeout(milliseconds)`

返回到时后以 `TimeoutError` 取消的信号。时间以毫秒计，有效范围为 0 到 4,294,967,295，小数部分舍去。延迟为零时也会异步取消。

#### `AbortSignal.any(signals)`

返回合并信号。收到第一个取消时沿用该信号的原因。如果输入中已有取消的信号，则使用按输入顺序找到的第一个。空的信号列表返回一个未取消的信号。

#### `aborted` 和 `reason`

`aborted` 表示是否已经取消。`reason` 保存原始取消原因，在取消前为 `undefined`。

#### `throwIfAborted()`

已取消时抛出 `reason`，适合在自定义操作开始前检查。

#### `abort` 事件

使用 `addEventListener('abort', listener)` 监听从未取消到已取消的变化。
