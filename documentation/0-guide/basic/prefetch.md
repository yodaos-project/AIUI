# 首屏数据加载

页面可以先显示上次成功加载的数据，再请求最新结果。下面用页面生命周期和本地存储实现这个流程。AIUI 当前没有通用的页面数据预拉取接口。

## 先显示缓存，再刷新

把以下代码放进页面脚本，并将 URL 换成返回 `{ title: "..." }` 的 HTTPS 接口。在模板中用 `{{title}}` 显示结果，用 `{{status}}` 显示加载状态。

```javascript
export default {
  data: { title: '', status: '' },

  async onLoad() {
    const key = 'home:title';
    const cached = localStorage.getItem(key);
    this.setData({
      title: cached ?? '',
      status: cached === null ? '正在加载…' : '正在更新…',
    });

    try {
      const response = await fetch('https://api.example.com/home', {
        signal: AbortSignal.timeout(5000),
      });
      if (!response.ok) throw new Error(String(response.status));

      const { title } = await response.json();
      this.setData({ title, status: '' });

      try {
        localStorage.setItem(key, title);
      } catch (error) {
        console.warn('缓存写入失败', error);
      }
    } catch (error) {
      console.error(error);
      this.setData({ status: cached === null ? '加载失败' : '显示上次加载的内容' });
    }
  },
};
```

成功加载一次后，断开网络并重新打开页面。页面应立即显示上次的标题，并在刷新失败时给出状态提示。有时效要求的数据可同时保存更新时间，过期后显示适合该业务的状态。

相关步骤见[加载并显示远程数据](../../4-tutorials/data/load-remote-data.md)和[存储](./storage.md)。
