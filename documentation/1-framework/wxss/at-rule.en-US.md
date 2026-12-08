# At-rules

At-rules are CSS statements that start with an at sign (`@`) and are used to convey special instructions to a stylesheet.

In WXSS, common at-rules and their code examples include:

## 1. `@import`
Used to import an external WXSS stylesheet. It must appear at the very top of the stylesheet.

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

## 2. `@media`
Used to apply different styles based on device characteristics such as screen width, resolution, or theme.

```css
.sidebar { display: none; }
@media (min-width: 1200px) {
  .sidebar { display: block; }
}
```

### Viewport size and resolution

`width` and `height` test the layout viewport dimensions. They accept absolute lengths such as `px` as well as `em` and `rem` based on the initial 16px font size. `resolution` accepts `dppx` or `x`, `dpi`, and `dpcm`; for example, `2dppx` equals `192dpi`.

The boolean forms `(width)`, `(height)`, and `(resolution)` match positive values. Range comparisons work with `width`, `height`, `resolution`, `aspect-ratio`, `color`, and `monochrome`: use `=` for equality, `<` and `>` for strict bounds, and `<=` and `>=` for inclusive bounds. The feature can appear on either side, or between two bounds with the same comparison direction, as in `(400px < width <= 800px)`. An inclusive bound such as `(width >= 600px)` is equivalent to `(min-width: 600px)`.

```css
@media (400px < width <= 800px) {
  .toolbar { flex-direction: row; }
}

@media (min-resolution: 2dppx) {
  .toolbar { gap: 8px; }
}
```

Use `aspect-ratio`, `min-aspect-ratio`, or `max-aspect-ratio` to test the layout viewport ratio. A comma-separated list matches when any condition is true. The same conditions work with `window.matchMedia()`.

```css
@media (min-aspect-ratio: 4/3), (min-width: 480px) {
  .toolbar { flex-direction: row; }
}
```

### Combining conditions

Use `and` to require every condition, `or` to require at least one, and `not` to negate the group of conditions that follows it. Use parentheses to group different operators. Commas separate alternative queries.

```css
@media (400px < width <= 800px) and ((resolution >= 2dppx) or (not (orientation: portrait))) {
  .card {
    gap: 16px;
  }
}
```

An unsupported feature stays unknown under `not`, and an `or` group can still match through another condition. Empty entries created by commas never match. An entirely empty list, as in `@media { ... }`, always matches.

Media types such as `screen` and `print` are not supported.

## 3. `@supports`
Used to apply rules depending on whether the runtime supports a property value or selector. The checks are the same as the ones used by `CSS.supports()` in scripts; see [Window](/AIUI/api/window).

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

Conditions can be combined with `not`, `and`, and `or`, and parentheses group them. Unsupported property values and selectors count as not satisfied.

## 4. `@keyframes`
Used to define a CSS animation sequence.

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

## 5. `@font-face`
Used to load custom web fonts.

```css
@font-face {
  font-family: 'Bitstream Vera Serif Bold';
  src: url('https://mdn.github.io/css-examples/web-fonts/VeraSeBd.ttf');
}

.custom-text {
  font-family: 'Bitstream Vera Serif Bold', serif;
}
```

WOFF2 fonts are supported alongside other supported font formats.

To bundle a font with your application, follow the setup and preview steps in [Custom Fonts](../open-agent-format/assets/custom-fonts.en-US.md).

---

*For more details about at-rules, see [MDN CSS At-rules](https://developer.mozilla.org/en-US/docs/Web/CSS/At-rule).*

After `@import`, combine classes in WXML with `class="container flex-center"`; framework-specific `composes` is unsupported. See [Animations and transforms](/AIUI/framework/wxss-animation) for concurrent keyframes, events, and replay.

An at-rule the runtime does not recognize is skipped: its prelude is consumed up to the terminating semicolon or block, so the rules after it still parse.
