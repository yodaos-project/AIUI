# WXSS 介绍

用 WXSS 为 AIUI 界面添加样式，使用 AIUI 支持的 CSS 属性和选择器。单文件页面的样式写在 `.ink` 的 `<style>` 中，多文件页面的样式写在同名的 `.wxss` 文件中。

## WXSS 特性

长度需要随视口宽度变化时，用 `rpx`。需要多个页面共用样式时，用 `@import` 引入样式表。

### 1. 尺寸单位 `rpx`

AIUI 中，`750rpx` 等于视口宽度，`375rpx` 等于视口宽度的一半。将下方的类应用到 `view`，预览页面检查宽度。

```css
.half-width-box {
  width: 375rpx;
  height: 100rpx;
  background-color: #40ff5e;
}
```

### 2. 样式导入 `@import`

以注册为 `pages/index/index` 的多文件页面为例，在 `pages/index/` 保留对应的 `index.json` 和 `index.wxml`。在 `index.wxss` 旁新建 `common.wxss`，在其中定义公共样式。

```css
.text-danger {
  color: #ff4d4f;
}
```

在 `index.wxss` 顶部导入公共样式表。导入路径相对于当前样式文件。给文本组件添加 `class="text-danger"`，预览时确认文字显示为红色。

```css
@import "./common.wxss";
```

## 编写建议

用类选择器标记组件样式，方便在页面中找到对应规则。用 Flexbox 在页面或 Widget 的可用空间内排列元素，并在需要支持的尺寸和显示模式下预览。
