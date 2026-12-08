# Properties

WXSS supports the common properties below; its scope differs from browser CSS.

Property names are matched ASCII case-insensitively, so `WIDTH` and `width` are equivalent. Custom property names (`--name`) stay case-sensitive. `word-wrap` is an alias for `overflow-wrap`.

## 1. Layout and Positioning

### Flexbox Layout (Recommended)
Flex is the preferred layout method for agent interface development.

```css
.container {
  display: flex;
  flex-direction: column; /* 垂直排列 */
  justify-content: center; /* 水平居中 */
  align-items: center;     /* 垂直居中 */
  height: 400rpx;
}

.item {
  flex: 1; /* 自动撑满剩余空间 */
}
```

Use `place-items: start end` to set `align-items` and `justify-items` together. Use `place-self` for a single item, setting `align-self` and `justify-self`. A single value applies to both axes. In Flexbox, the `align-*` value affects layout.

#### Flow shorthand `flex-flow`

`flex-flow` sets `flex-direction` and `flex-wrap` in one declaration. Both members are optional and may appear in either order, so `flex-flow: row wrap`, `flex-flow: wrap row`, `flex-flow: row`, and `flex-flow: wrap` are all valid. Each member may appear at most once, so `flex-flow: row column` is invalid.

An omitted member resets its longhand to the engine's initial value rather than leaving it untouched. The runtime's initial `flex-direction` is `column`, not the browser default `row`, so `flex-flow: wrap` resolves to `flex-direction: column` with `flex-wrap: wrap`. Because a reset is still a declaration, a shorthand overrides an earlier longhand for the member it omits:

```css
.list {
  flex-wrap: wrap;
  flex-flow: row; /* also resets flex-wrap to nowrap */
}
```

Keywords are case-sensitive. CSS-wide keywords such as `inherit` and `initial` are unsupported.

### Grid Layout

`grid-template: 40px / 1fr 1fr` sets the rows before the slash and the columns after it, and `grid-template: none` clears the explicit tracks. `grid` also resets the implicit track sizes and placement:

```css
.grid {
  display: grid;
  grid-template: 40px / 1fr 1fr;
}

.dense {
  grid: auto-flow dense 40px / 1fr 1fr;
}
```

In `grid-auto-flow`, `dense` fills earlier holes and can appear before or after `row` or `column`. On its own, `dense` uses row placement.

Use `place-content` to set `align-content` and `justify-content` together. A single value applies to both axes:

```css
.grid {
  place-content: start center;
}
```

### Position
Used to precisely control where an element appears on the screen.

```css
.sticky-header {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  z-index: 100;
}

.absolute-icon {
  position: absolute;
  right: 20rpx;
  bottom: 20rpx;
}
```

`z-index` currently parses into computed style data; it does not yet affect the actual stacking order or child paint order. Change the element order or use positioning when you need to control what is drawn on top.

## 2. Box Model

### Size and Spacing
Controls the space occupied by an element.

```css
.box {
  width: 200rpx;
  height: 200rpx;
  margin: 20rpx auto; /* 上下20rpx，左右自动居中 */
  padding: 30rpx;
  box-sizing: border-box; /* 宽度包含 padding 和 border */
}
```

#### Overflow `overflow`

`overflow` accepts `visible`, `clip`, and `hidden`. One value applies to both axes; two values apply to the x and y axes in that order:

```css
.scroll-area {
  overflow: hidden; /* both axes */
}

.panels {
  overflow: hidden clip; /* x axis, then y axis */
}
```

An invalid value discards the whole declaration. `auto` and `scroll` are unsupported.

### Size and align media

Use `aspect-ratio` to calculate an automatic dimension from the other one. A single number such as `2` means `2 / 1` and `auto` uses natural sizing. Limits such as `max-height` still apply.

```css
.thumbnail {
  width: 240px;
  height: auto;
  aspect-ratio: 16 / 9;
  object-fit: cover;
  object-position: center top;
}
```

`object-fit` accepts `fill`, `contain`, `cover`, `none`, and `scale-down` for images, inline video frames, and video posters. `none` keeps the natural size. `scale-down` keeps it when it fits and shrinks it otherwise. `object-position` aligns the fitted media in its box.

`object-position` uses the same position syntax as `background-position`; see [Background shorthand and position](#background-shorthand-and-position).

### Borders and Rounded Corners
Controls the border appearance of an element.

```css
.card {
  border: 1px solid #eee;
  border-radius: 12rpx; /* 圆角 */
  background-color: #fff;
}
```

`border-width` accepts nonnegative lengths, zero, and `thin` / `medium` / `thick` (1px / 3px / 5px). Percentage widths are unsupported.

## 3. Typography and Text

### Basic Text Styles

```css
.title {
  font-size: 36rpx;
  font-weight: bold;
  color: #333;
  text-align: center;
}
```

Use `font` to set font size and family with optional style, weight, and line height, as in `font: italic 600 16px/1.4 sans-serif`. `font-size` accepts `xx-small` through `xxx-large` as well as `smaller` and `larger` relative to the parent. Use `letter-spacing` for character spacing and `overflow-wrap: break-word` to wrap long strings. `word-wrap` is an alias for `overflow-wrap`.

### Text Overflow Handling
Used to handle truncation of long text.

```css
.single-line-ellipsis {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis; /* 单行超出显示省略号 */
}
```

## 4. Visuals and Decoration

### Shadows and Opacity

```css
.button {
  box-shadow: 0 4rpx 8rpx rgba(0, 0, 0, 0.1);
  opacity: 0.9;
}
```

`opacity` also accepts a percentage, so `opacity: 50%` equals `opacity: 0.5`.

### Outline

`outline-width`, `outline-style`, `outline-color`, and `outline-offset` are paint-only and do not affect layout. `outline-width` accepts nonnegative lengths and the keywords `thin` / `medium` / `thick` (1px / 3px / 5px); percentages are not accepted. `outline-style` accepts `solid`, `dashed`, and `dotted`, and treats other styles as `none`.

```css
.focus-ring {
  outline: 2px solid #40FF5E;
  outline-offset: 4rpx;
}
```

### Filter

The `filter` property accepts a list of these functions. Use `filter: none` to clear all effects: `drop-shadow()`, `blur()`, `grayscale()`, `saturate()`, `sepia()`, `hue-rotate()`, `invert()`, `opacity()`, `contrast()`, `brightness()`.

```css
.card {
  filter: drop-shadow(0 4px 8px rgba(0, 0, 0, 0.24)) saturate(120%);
}
```

See [Functions](/AIUI/framework/wxss-function) for the accepted values and limits of each function.

### Gradients

Each stop of `linear-gradient()` and `radial-gradient()` accepts up to two positions, so `red 0% 40%` keeps the color red between those positions. Two colors that share a position form a hard edge. A radial gradient takes one positive length for an explicit circle, two positive lengths or percentages for an explicit ellipse, and `at` for the center.

```css
.stripes {
  background-image: linear-gradient(to right, red 0% 40%, blue 40% 100%);
}

.spotlight {
  mask-image: radial-gradient(ellipse 40% 24px at 60% 50%, white 0% 60%, transparent 100%);
}
```

### Background shorthand and position

`background` sets image, position, size, repeat, and color. Separate layers with commas, starting with the top layer. Write the size immediately after its position, separated by `/`. The last layer can also contain a color, which is painted beneath all image layers. Omitted values reset to `none` for the image, `0% 0%` for the position, `auto` for the size, `repeat` for repetition, and `transparent` for the color.

```css
.card {
  background: url(texture.png) right 10px bottom 5px / 32px auto no-repeat,
    linear-gradient(white, silver) #1c2938;
}
```

`background-position` and `object-position` share one position syntax: a single value centers the other axis, two values give the horizontal and vertical positions in that order, and three or four values can place an offset after its edge keyword. For example, `right 10px bottom 5px` sets offsets of 10px from the right and 5px from the bottom, and `bottom 5px center` offsets the bottom edge and centers the horizontal axis.

## 5. Animation and Interaction

### Transition

```css
.btn-hover {
  transition: all 0.3s ease;
}

.btn-hover:hover {
  transform: scale(0.95);
}
```

## 6. Scene lighting

Scene lighting properties light a spatial scene. Declared on `:root`, they light the in-scene GUI panels, models, and primitives together. Previews embedded in an ordinary page inherit them from `:root` or from a surrounding `view`. A screen overlay keeps its own interface colors.

| Light | Properties | Defaults |
| --- | --- | --- |
| Ambient | `-ink-scene-light-ambient-color`, `-ink-scene-light-ambient-intensity` | White at intensity `0` |
| Hemisphere | `-ink-scene-light-sky-color`, `-ink-scene-light-ground-color`, `-ink-scene-light-hemisphere-intensity` | Neutral fill at intensity `1` |
| Directional | `-ink-scene-light-direction`, `-ink-scene-light-directional-color`, `-ink-scene-light-directional-intensity` | Direction `-0.45 0.65 1`, white at intensity `2.2` |

```css
:root {
  -ink-scene-light-ambient-intensity: 0.2;
  -ink-scene-light-sky-color: #90cbff;
  -ink-scene-light-ground-color: #ae7657;
  -ink-scene-light-hemisphere-intensity: 0.8;
  -ink-scene-light-direction: -1 1 2;
  -ink-scene-light-directional-color: #fff2d9;
  -ink-scene-light-directional-intensity: 1.2;
}
```

Colors accept CSS color values. Intensities range from `0` to `16`, and setting an intensity to `0` turns the light off. With no lighting properties, meshes use the built-in studio lighting and GUI panels display their authored colors. See [Animations and transforms](/AIUI/framework/wxss-animation) for lighting animation.

---

*For the complete CSS property dictionary and detailed descriptions, see [MDN CSS Reference](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference#properties).*

## Single-line ellipsis and independent borders

```css
.title {
  width: 200px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.card {
  border-top: 1px solid #444;
  border-right: 2px dashed #40ff5e;
  padding: calc(12px + 4rpx);
  color: #fff !important;
}
```

`text-overflow: ellipsis` applies to width-constrained single-line text; it does not implement multiline clamping. Each border side supports its own width, style, color, and shorthand. `!important` participates in cascade priority and can prevent keyframe overrides.

Sizes, margin / padding / gap, and insets accept `calc()`, `min()`, `max()`, and `clamp()`. See [Functions](/AIUI/framework/wxss-function) for syntax limits and random values, and [Animations and transforms](/AIUI/framework/wxss-animation) for concurrent animations and events.
