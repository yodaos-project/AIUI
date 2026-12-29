# Functions

CSS functions are used as the values of CSS properties. They let you perform simple calculations, process colors, or reference external resources in stylesheets. WXSS supports the subset described below; use this page for the supported syntax.

The following are the functions most commonly used in WXSS development and their code examples:

## 1. Calculation and Variables

### `calc()`
Calculates sizes and spacing. The `+` and `-` operators require whitespace on both sides, and the operands must share one type: lengths with lengths, percentages with percentages, and numbers with numbers.

```css
.container {
  /* Viewport width minus both side margins */
  width: calc(100vw - 60rpx);
  margin: 0 auto;
}
```

Lengths with different units can be combined. Division takes a nonzero unitless divisor, and multiplication accepts a unitless factor on either side, as in `calc((50vw - 1rem) * 2)`. `calc()` can nest. Ordinary size and spacing calculations must produce a length or a percentage, so mixed percentage-and-length expressions such as `width: calc(100% - 20px)` are invalid.

### `min()`, `max()`, and `clamp()`
`min()` and `max()` pick the smallest or largest of several values, and `clamp(min, value, max)` keeps a value within bounds. They nest as well:

```css
.panel {
  width: clamp(200px, calc((50vw - 1rem) * 2), 600px);
  margin-left: min(10%, calc(24% / 2));
  padding: max(8px, 0.5em);
  opacity: calc(0.4 + 0.3);
}
```

A negative calculated `padding` or `gap` clamps to zero, while negative margins and offsets remain valid. Write addition with zero as `calc(0px + 5px)`; `width: 0` also stays valid.

### `var()`
Used to reference the value of a custom property, also known as a CSS variable.

```css
:root {
  --primary-color: #40FF5E;
}

.button {
  /* Use a variable with a fallback */
  background-color: var(--primary-color, #444);
}
```

## Random values with `random()`

> [Stability 1 — Experimental](../../3-api/stability.en-US.md)

`random()` generates values for supported numeric properties, such as decorative offsets, opacity, and animation duration. Use [Crypto](/AIUI/api/crypto) when you need secure random bytes.

```css
.spark {
  opacity: 0.8;
  opacity: random(0.4, 1);
  margin-left: random(-20px, 20px, 5px);
  animation-duration: random(400ms, 1s, 100ms);
}
```

### Syntax and ranges

```css
random(min, max)
random(min, max, step)
random(auto, min, max)
random(--key, min, max, step)
```

- `min` and `max` must be compatible literals: numbers, lengths, times, or percentages. Length units can be mixed, as can `ms` and `s`. Percentages cannot be mixed with lengths or unitless numbers.
- Optional `step` must be positive and compatible with the range. Discrete results are `min + n × step`; the upper bound is possible only when a step lands exactly on `max`. If `max < min`, the result is `min`.
- The receiving property determines the accepted type: numbers for `opacity`, lengths for `margin-left`, and times for `animation-duration`. Integer properties round the result, and each property's own limits still apply.
- Nested `calc()` / `random()` arguments and random angles, frequencies, and resolutions are unsupported. Invalid expressions invalidate the declaration; provide an ordinary value first as a fallback.

### Stable values and shared randomness

Random values are scoped to an element or generated pseudo-element. Recomputing styles does not resample them on every update. Omitting the first argument or using `auto` gives each function occurrence within a property its own sample.

A `--key` shares the random base within one element. Equal ranges and steps produce equal results; different ranges map the same base into their own ranges. Values are not shared across elements:

```css
.spark {
  width: random(--size, 4px, 10px, 2px);
  height: random(--size, 4px, 10px, 2px);
}
```

Random animation endpoints are resolved before interpolation and stay stable during that playback. Each event-triggered replay gets its own random context without changing retained older instances. Expressions in custom properties are resolved at the consuming property.

Cross-element sharing, `element-shared`, fixed random sources, and full random-cache semantics are not supported. See [Animations and transforms](/AIUI/framework/wxss-animation) for replay examples.

## 2. Visual Effects

### `linear-gradient()` and `radial-gradient()`
Create gradient backgrounds. Each stop accepts up to two positions, so `red 0% 40%` keeps the color red between those positions. Two colors that share a position form a hard edge.

```css
.header {
  background: linear-gradient(180deg, #40FF5E 0%, #06a954 100%);
}

.stripes {
  background-image: linear-gradient(to right, red 0% 40%, blue 40% 100%);
}
```

A radial gradient can set an explicit circle or ellipse radius and uses `at` for the center. An explicit circle takes one positive length; an ellipse takes two positive lengths or percentages for the horizontal and vertical radii. A single radius implies a circle and two radii imply an ellipse. Calculated lengths work when they resolve to a finite, positive radius.

```css
.spotlight {
  mask-image: radial-gradient(ellipse 40% 24px at 60% 50%, white 0% 60%, transparent 100%);
}
```

### `rgba()`
Defines a color with transparency.

```css
.mask {
  background-color: rgba(0, 0, 0, 0.6);
}
```

### `filter` functions
The `filter` property accepts a list of these functions. Use `filter: none` to clear all effects:

- `drop-shadow()`
- `blur()`
- `grayscale()`
- `saturate()`
- `sepia()`
- `hue-rotate()`
- `invert()`
- `opacity()`
- `contrast()`
- `brightness()`

```css
.card {
  filter: drop-shadow(0 4px 8px rgba(0, 0, 0, 0.24)) saturate(120%);
}
```

`grayscale()`, `saturate()`, `sepia()`, `invert()`, `opacity()`, `contrast()`, and `brightness()` accept nonnegative numbers or percentages and default to `1` (`100%`). `grayscale()`, `sepia()`, `invert()`, and `opacity()` are capped at `100%`. For `saturate()`, `0` removes color saturation and values above `100%` increase it.

`hue-rotate()` accepts an angle in `deg`, `rad`, `grad`, or `turn`, or a unitless `0`, and defaults to `0deg`. Hue rotation, saturation, and sepia preserve alpha and run in declaration order with the other functions in the list.

`blur()` accepts a nonnegative length and defaults to `0px`. `drop-shadow()` takes two offset lengths, an optional nonnegative blur length, and an optional color placed before or after the lengths; the blur defaults to `0px` and the color defaults to `currentColor`. In a filter list with `saturate()` or an active `sepia()` or `hue-rotate()`, the optional third drop-shadow length is the blur's standard deviation. `sepia(0)` and whole turns of `hue-rotate()` leave the other filters' behavior unchanged.

### `linear()`
A piecewise linear easing function for `animation-timing-function` and `transition-timing-function`. See [Animations and transforms](/AIUI/framework/wxss-animation) for the stop syntax and rules.

```css
.fade {
  animation: fade-in 1s linear(0, 0.2, 1) both;
}
```

## 3. Resource Inclusion

### `url()`
Used to include external resources. In WXSS, using a network path or base64 is recommended.

```css
.icon {
  background-image: url('https://res.rokid.com/static/icon.png');
  background-size: cover;
}
```

## 4. Geometric Transforms

### `translate()`, `rotate()`, `scale()`
Used together with the `transform` property to move, rotate, and scale elements.

```css
.active-item {
  transform: translateX(20rpx) scale(1.1);
}

.loading-spinner {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}
```

---

*For the complete list of functions and detailed syntax, see [MDN CSS Functions](https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_Functions).*
