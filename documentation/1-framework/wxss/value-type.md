# 值类型 (Value Types)

在 WXSS 中为属性赋值时，你可以使用多种 CSS 数据类型。掌握这些值类型有助于更灵活地控制样式。

以下是 WXSS 中常用的数据类型及其代码示例：

## 1. 长度 (Length)

除了标准的 Web 长度单位外，WXSS 特别提供了响应式长度单位：

- **`rpx` (responsive pixel)**：随视口宽度缩放，视口宽度等于 `750rpx`。
- **`px`**：页面布局像素。视口宽度与布局设计宽度不同时，AIUI 会缩放该值。
- **`vh` / `vw`**：视口高度/宽度的百分比。

此外还接受其余标准长度单位：绝对单位 `pt`、`pc`、`in`、`cm`、`mm` 和 `Q`（四分之一毫米，`40Q` 等于 `1cm`），相对单位 `%`、`rem`、`em`、`ex`、`ch`，以及视口单位 `vmin`、`vmax`。

```css
.box {
  width: 375rpx; /* 视口宽度的一半 */
  height: 50vh;  /* 视口高度的一半 */
  margin-top: 10px; /* 页面布局像素 */
}
```

## 2. 颜色 (Color)

支持的颜色写法包括：

- 十六进制：`#RGB`、`#RGBA`、`#RRGGBB`、`#RRGGBBAA`
- `rgb()` / `rgba()`
- `hsl()` / `hsla()`
- `hwb()`
- 具名颜色，如 `red`、`white`、`rebeccapurple`
- `transparent`

```css
.text {
  color: #40FF5E;             /* 十六进制 */
  background: rgba(0, 0, 0, 0.5); /* RGBA 半透明 */
  border-color: hsl(120, 100%, 50%); /* HSL */
  outline-color: currentcolor; /* 继承当前文字颜色 */
}
```

`rgb()` 和 `hsl()` 支持空格分隔的现代写法，可用斜杠附加透明度，`none` 分量按 0 计算。在这种写法中 HSL 的饱和度和亮度既可以写数字也可以写百分比，`hsl(210 50 40)` 与 `hsl(210 50% 40%)` 等价；逗号分隔的写法同样可以附带一个透明度参数。

`hwb(217 10% 85% / 95%)` 依次设置色相、白度、黑度和可选透明度。前三个值用空格分隔，色相接受数字或 `deg`、`rad`、`grad`、`turn` 角度，白度和黑度中 `20` 与 `20%` 等价，负值按 0 处理。

`oklch()`、`lab()`、`lch()`、`color()` 和相对颜色语法暂不支持。

## 3. 字符串 (String)

由单引号或双引号包裹，主要用于 `content` 属性。

```css
.badge::before {
  content: "★";
  color: gold;
}

.user-name::after {
  content: ' (Admin)';
}
```

## 4. 关键字 (Keyword)

属性预定义的特殊词汇。

```css
.container {
  display: flex;
  width: auto;
  overflow: hidden;
  pointer-events: none;
}
```

## 5. 数字 (Number)

不带单位的纯数字，用于比例或透明度。

```css
.item {
  flex: 1;          /* 比例 */
  line-height: 1.6; /* 行高倍数 */
  opacity: 0.85;    /* 透明度 */
  z-index: 999;     /* 层级 */
}
```

`opacity` 也接受百分比写法，`opacity: 50%` 与 `opacity: 0.5` 等价。

## 6. 函数调用 (Functional)

通过函数动态生成的值。

```css
.dynamic-box {
  width: calc(100vw - 40rpx); /* 计算 */
  background: linear-gradient(to right, red, blue); /* 渐变 */
}
```

---

*更多关于值类型的详细说明，请参考 [MDN CSS 数据类型](https://developer.mozilla.org/zh-CN/docs/Web/CSS/CSS_Types)。*

随机数字、长度、时间和百分比的支持范围见[函数 `random()`](/AIUI/framework/wxss-function)。`calc()`、`min()`、`max()` 和 `clamp()` 的语法边界见[函数](/AIUI/framework/wxss-function)。
