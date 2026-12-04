# 弹窗

用 `<modal>` 在当前页面上方显示确认操作或补充内容。打开时会显示半透明遮罩，弹窗内的操作优先于下方页面。把组件放在滚动或裁剪容器中也能正常弹出。

## 打开和关闭确认框

将弹窗的显示状态绑定到页面数据：

```xml
<button bindtap="openDialog">打开确认框</button>
<modal open="{{dialogOpen}}" binddismiss="closeDialog"
  style="width: 280px; padding: 16px; border-radius: 12px; background-color: #111;">
  <text>继续执行操作？</text>
  <button bindtap="closeDialog">关闭</button>
</modal>
```

在页面脚本中更新状态：

```javascript
export default {
  data: { dialogOpen: false },
  openDialog() {
    this.setData({ dialogOpen: true });
  },
  closeDialog() {
    this.setData({ dialogOpen: false });
  },
};
```

点击遮罩或内置关闭按钮时会触发 `dismiss`。在回调中把 `open` 绑定的数据设为 `false` 即可关闭弹窗。

## 属性与事件

| 名称 | 行为 |
| --- | --- |
| `open` | 默认关闭。设置为 `true` 或 `1` 时打开。 |
| `show-close` | 显示内置关闭按钮，默认为 `false`。 |
| `has-header` | 开启 `show-close` 后，将第一个子节点放到关闭按钮旁作为标题。 |
| `close-style` / `content-style` | 设置关闭按钮和内容区域的 CSS 声明，适用于开启内置关闭按钮的弹窗。 |
| `style` / `class` | 设置面板的背景、边框、圆角、留白等样式。 |
| `binddismiss` | 点击遮罩时 `event.detail.reason` 为 `'backdrop'`，点击内置关闭按钮时为 `'close'`。 |

在结构化消息生成的界面里，可以使用 [A2UI Modal](/AIUI/components/a2ui)。
