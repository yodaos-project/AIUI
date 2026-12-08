# @规则 (At-rules)

@规则（At-rules）是以 at 符号（`@`）开头的 CSS 语句，用于向样式表传达特殊的指令。

在 WXSS 中，常用的 @规则 及其代码示例包括：

## 1. `@import` (导入)
用于导入外联的 WXSS 样式表。必须位于样式表的最顶部。

```css
/** common.wxss **/
.flex-center {
  display: flex;
  justify-content: center;
  align-items: center;
}

/** index.wxss **/
@import "./common.wxss";

.container {
  height: 100vh;
}
```

## 2. `@media` (媒体查询)
用于根据设备特性（如视口宽度）应用不同的样式。

```css
.sidebar { display: none; }
@media (min-width: 1200px) {
  .sidebar { display: block; }
}
```

### 视口尺寸与分辨率

`width` 和 `height` 查询布局视口的尺寸，既接受 `px` 等绝对长度，也接受基于初始 16px 字号的 `em` 和 `rem`。`resolution` 接受 `dppx` 或 `x`、`dpi` 和 `dpcm`，例如 `2dppx` 等于 `192dpi`。

布尔写法 `(width)`、`(height)` 和 `(resolution)` 在取值为正时匹配。范围比较可用于 `width`、`height`、`resolution`、`aspect-ratio`、`color` 和 `monochrome`：`=` 比较相等，`<` 和 `>` 是严格边界，`<=` 和 `>=` 包含边界。特性可以写在比较的任意一侧，也可以像 `(400px < width <= 800px)` 这样夹在两个边界之间；包含边界的写法 `(width >= 600px)` 等价于 `(min-width: 600px)`。

```css
@media (400px < width <= 800px) {
  .toolbar { flex-direction: row; }
}

@media (min-resolution: 2dppx) {
  .toolbar { gap: 8px; }
}
```

用 `aspect-ratio`、`min-aspect-ratio` 或 `max-aspect-ratio` 查询布局视口的宽高比。逗号分隔的条件满足任意一个即可匹配。这些条件也可用于 `window.matchMedia()`。

```css
@media (min-aspect-ratio: 4/3), (min-width: 480px) {
  .toolbar { flex-direction: row; }
}
```

### 组合条件

用 `and` 要求所有条件成立，用 `or` 要求至少一个成立，用 `not` 取反其后的一组条件，不同运算符混用时用括号分组，逗号分隔备选查询。

```css
@media (400px < width <= 800px) and ((resolution >= 2dppx) or (not (orientation: portrait))) {
  .card {
    gap: 16px;
  }
}
```

`not` 包裹的不支持特性仍保持未知状态，`or` 分组可以通过其他条件匹配。逗号产生的空条目永远不匹配，完全空的列表如 `@media { ... }` 始终匹配。

`screen`、`print` 等媒体类型暂不支持。

## 3. `@supports` (特性查询)

`@supports` 按运行时是否支持某个属性值或选择器决定是否应用其中的规则，判断方式与脚本中的 `CSS.supports()` 一致，详见 [Window](/AIUI/api/window)。

```css
@supports (display: grid) {
  .layout {
    display: grid;
  }
}

@supports selector(view:first-of-type) {
  .feed > .item:first-of-type {
    margin-top: 0;
  }
}
```

条件支持用 `not`、`and`、`or` 组合，括号可以分组。不支持的属性值或选择器按不满足处理。

## 4. `@keyframes` (动画关键帧)
用于定义 CSS 动画序列。

```css
/* 定义渐显动画 */
@keyframes fadeIn {
  from {
    opacity: 0;
    transform: translateY(20rpx);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.card-item {
  animation: fadeIn 0.5s ease-out forwards;
}
```

## 5. `@font-face` (自定义字体)
用于加载自定义网络字体。

```css
@font-face {
  font-family: 'Bitstream Vera Serif Bold';
  src: url('https://mdn.github.io/css-examples/web-fonts/VeraSeBd.ttf');
}

.custom-text {
  font-family: 'Bitstream Vera Serif Bold', serif;
}
```

支持 WOFF2 字体，也可以使用已支持的其他字体格式。

随应用打包字体的配置和预览步骤见[自定义字体](../open-agent-format/assets/custom-fonts.md)。

---

*更多 @规则 的使用详情，请参考 [MDN CSS At-rules](https://developer.mozilla.org/zh-CN/docs/Web/CSS/At-rule)。*

`@import` 导入后，在 WXML 中使用 `class="container flex-center"` 组合类；不支持示例框架中的 `composes`。`@keyframes` 的并发、事件与重播说明见[动画与变换](/AIUI/framework/wxss-animation)。

运行时无法识别的 at 规则会被跳过：它的前导内容会一直消费到结束的分号或代码块，因此后面的规则仍然可以正常解析。
