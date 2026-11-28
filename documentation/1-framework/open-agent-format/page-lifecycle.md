# 生命周期

用生命周期回调初始化页面、处理显示状态变化，并在页面关闭时释放资源。页面呈现首帧时，回调顺序为 `onLoad` → `onShow` → `onReady`。返回同一个页面实例会再次调用 `onShow`。

## 生命周期回调表

| 回调函数 | 说明 | 触发时机 |
| :--- | :--- | :--- |
| `onLoad` | 监听页面加载 | 页面加载时触发（每个页面实例只触发一次） |
| `onShow` | 监听页面显示 | 页面显示或切入前台时触发 |
| `onReady` | 监听页面初次渲染完成 | 包含初始视图的首帧实际呈现后触发（每个页面实例只触发一次） |
| `onHide` | 监听页面隐藏 | 页面隐藏或切入后台时触发 |
| `onUnload` | 监听页面卸载 | 页面卸载时触发 |

## 生命周期演示

<page-lifecycle-demo></page-lifecycle-demo>

顺序为：创建 `onLoad` → 显示 `onShow` → 首帧呈现 `onReady`；之后可以在 `onHide` 与 `onShow` 间切换，最终 `onUnload`。

## 各回调说明

### onLoad(Object query)

每个页面实例调用一次。从 `query` 读取打开页面时传入的参数。

### onShow()

页面显示或切入前台时触发。

### onReady()

包含页面初始视图的首帧实际呈现后触发，每个实例只调用一次。模板解析或布局完成并不代表已经触发 `onReady`。返回已有页面或后续 `setData()` 不会再次触发；首帧前卸载的实例不会收到迟到的回调。

### onHide()

页面隐藏或切入后台时触发。

### onUnload()

页面实例销毁时调用。在这里清理定时器并释放属于当前页面的资源。

## 推荐阅读

- [页面概览](/AIUI/framework/open-agent-format-page)
- [页面定义](/AIUI/framework/open-agent-format-page-definition)
- [事件](/AIUI/framework/open-agent-format-page-events)
