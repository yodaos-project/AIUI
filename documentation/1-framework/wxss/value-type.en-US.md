# Value Types

When assigning values to properties in WXSS, you can use multiple CSS data types. Understanding these value types helps you control styles more flexibly.

The following are common data types in WXSS and their code examples:

## 1. Length

In addition to standard web length units, WXSS also provides a responsive length unit:

- **`rpx` (responsive pixel)**: Scales with the viewport width. The full viewport width is `750rpx`.
- **`px`**: Page layout pixels. AIUI scales these values when the viewport uses a different design width.
- **`vh` / `vw`**: A percentage of the viewport height or width.

The remaining standard length units are also accepted: the absolute units `pt`, `pc`, `in`, `cm`, `mm`, and `Q` (quarter-millimeter, where `40Q` equals `1cm`), the relative units `%`, `rem`, `em`, `ex`, and `ch`, and the viewport units `vmin` and `vmax`.

```css
.box {
  width: 375rpx; /* Half the viewport width */
  height: 50vh;  /* Half the viewport height */
  margin-top: 10px; /* Page layout pixels */
}
```

## 2. Color

The supported color forms are:

- Hex literals: `#RGB`, `#RGBA`, `#RRGGBB`, `#RRGGBBAA`
- `rgb()` / `rgba()`
- `hsl()` / `hsla()`
- `hwb()`
- Named colors such as `red`, `white`, and `rebeccapurple`
- `transparent`

```css
.text {
  color: #40FF5E;             /* 十六进制 */
  background: rgba(0, 0, 0, 0.5); /* RGBA 半透明 */
  border-color: hsl(120, 100%, 50%); /* HSL */
  outline-color: currentcolor; /* 继承当前文字颜色 */
}
```

`rgb()` and `hsl()` accept the space-separated modern form with an optional slash alpha, and a `none` component resolves to zero. In this form HSL saturation and lightness take a number or a percentage, so `hsl(210 50 40)` and `hsl(210 50% 40%)` give the same color. The comma-separated forms also accept an optional alpha.

`hwb(217 10% 85% / 95%)` sets hue, whiteness, blackness, and optional alpha. Separate the first three values with spaces. The hue accepts a number or a `deg`, `rad`, `grad`, or `turn` angle, `20` and `20%` are equivalent for whiteness and blackness, and negative values are treated as zero.

`oklch()`, `lab()`, `lch()`, `color()`, and relative color syntax are not supported.

## 3. String

Wrapped in single or double quotes, primarily used for the `content` property.

```css
.badge::before {
  content: "★";
  color: gold;
}

.user-name::after {
  content: ' (Admin)';
}
```

## 4. Keyword

Special predefined words for properties.

```css
.container {
  display: flex;
  width: auto;
  overflow: hidden;
  pointer-events: none;
}
```

## 5. Number

A pure number without a unit, used for ratios or opacity.

```css
.item {
  flex: 1;          /* 比例 */
  line-height: 1.6; /* 行高倍数 */
  opacity: 0.85;    /* 透明度 */
  z-index: 999;     /* 层级 */
}
```

`opacity` also accepts a percentage, so `opacity: 50%` equals `opacity: 0.5`.

## 6. Functional

A value generated dynamically through a function.

```css
.dynamic-box {
  width: calc(100vw - 40rpx); /* 计算 */
  background: linear-gradient(to right, red, blue); /* 渐变 */
}
```

---

*For more details about value types, see [MDN CSS data types](https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_Types).*

See [`random()` functions](/AIUI/framework/wxss-function) for supported random numbers, lengths, times, and percentages. See [Functions](/AIUI/framework/wxss-function) for the syntax limits of `calc()`, `min()`, `max()`, and `clamp()`.
