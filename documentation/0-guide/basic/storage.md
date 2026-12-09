# 存储

用 `localStorage` 保存少量设置或页面状态，用 OPFS（智能体私有文件系统）保存草稿、媒体和其他文件。两类数据都按智能体隔离。

## 保存并恢复用户偏好

把这段代码放在保存设置的页面方法中，再在页面下次打开时读取同一个键。示例保存并打印主题设置，键不存在时使用默认主题。

<!-- aiui-api-style default=web -->

**Web**

```javascript api-style=web
localStorage.setItem('theme', 'dark');
const theme = localStorage.getItem('theme') ?? 'light';
console.log(theme);
```

**wx**

```javascript api-style=wx
wx.setStorageSync('theme', 'dark');
const theme = wx.getStorageSync('theme') ?? 'light';
console.log(theme);
```

<!-- /aiui-api-style -->

`localStorage` 保存字符串。保存对象时，用 `JSON.stringify()` 编码，用 `JSON.parse()` 还原。wx 存储可直接保存能转换为 JSON 的对象，也可通过 `wx.setStorage()` 和 `wx.getStorage()` 的回调读写。接口细节见 [localStorage API](/AIUI/api/storage-api)。

## 保存草稿文件

在异步页面方法中运行下面的代码。写入完成后调用 `close()` 提交，再读回文件并确认控制台输出草稿内容。

```javascript
const root = await navigator.storage.getDirectory();
const handle = await root.getFileHandle('draft.txt', { create: true });
const writer = await handle.createWritable();
await writer.write(new Blob(['AIUI draft'], { type: 'text/plain' }));
await writer.close();

const file = await handle.getFile();
console.log(await file.text());
```

同一智能体的 Page 和 Agent Worker 可以访问同一棵 OPFS 文件树。遇到写入失败时，保留页面上的编辑内容并提示用户重试。目录遍历、文件删除和配额查询见 [OPFS API](/AIUI/api/storage-opfs)。
