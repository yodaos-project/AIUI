# 发起请求与处理失败

在页面的异步方法中请求一个返回 JSON 的 HTTPS 接口。把示例 URL 换成自己的地址，运行后在控制台确认返回内容。下面的两个版本都演示读取列表，并将等待时间设为 5 秒。

<!-- aiui-api-style default=web -->

**Web**

```javascript api-style=web
try {
  const response = await fetch('https://api.example.com/items', {
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);

  console.log(await response.json());
} catch (error) {
  console.error('加载失败', error);
}
```

**wx**

```javascript api-style=wx
wx.request({
  url: 'https://api.example.com/items',
  timeout: 5000,
  success({ statusCode, data }) {
    if (statusCode < 200 || statusCode >= 300) {
      console.error('加载失败', `HTTP ${statusCode}`);
      return;
    }
    console.log(data);
  },
  fail(error) {
    console.error('加载失败', error);
  },
});
```

<!-- /aiui-api-style -->

## 处理慢网络或断线

- 请求开始时显示加载状态。收到非成功状态、遇到超时或断网时，更新提示并提供重试入口。
- 用户离开页面或取消加载时，可以用 [AbortController](/AIUI/api/network-abort) 取消 `fetch()`，或调用 `wx.request()` 返回的 `RequestTask.abort()`。
- 眼镜的 HTTPS 请求可能通过与手机的蓝牙连接传输。请求写法相同，调试时要验证连接变慢或断开后页面显示什么，以及用户是否能继续操作。

查看 [HTTPS API](/AIUI/api/network-https) 了解上传、分块响应和请求选项。
