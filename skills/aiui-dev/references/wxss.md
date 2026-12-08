# AIUI WXSS Reference

This file documents the currently confirmed WXSS and CSS support surface for AIUI agents.

- Treat this file as the source of truth for selector and property support when generating styles.
- Only use selectors and properties that are explicitly listed here.
- Do not infer browser-level CSS compatibility beyond the confirmed support surface.

## Confirmed Selector Support

Only the following selector categories are currently documented as supported:

- **Class selector**: `.class`
- **ID selector**: `#id`
- **Type selector**: `element`, such as `view` and `text`
- **Universal selector**: `*`
- **Grouping combinator**: `A, B`
- **Descendant combinator**: `A B`
- **Child combinator**: `A > B`
- **Adjacent sibling combinator**: `A + B`
- **Subsequent sibling combinator**: `A ~ B`
- **Attribute selectors**: `[attr]`, `[attr=value]`, `[attr^=value]`, `[attr$=value]`, `[attr*=value]`, `[attr~=value]`, and `[attr|=value]`. Add `i` for ASCII case-insensitive matching or `s` for case-sensitive matching.
- **Supported pseudo-classes**: `:root`, `:host-focus`, `:focus`, `:focus-within`, `:hover`, `:first-child`, `:last-child`, `:empty`, `:only-child`, `:only-of-type`, `:nth-child(n)`, `:nth-last-child(n)`, `:first-of-type`, `:last-of-type`, `:nth-of-type(n)`, and `:nth-last-of-type(n)`. `:nth-child()` and `:nth-last-child()` accept `odd`, `even`, a fixed index, an `An+B` formula, and an optional `of S` filter.
- **Selector-list pseudo-classes**: `:is(...)`, `:where(...)`, and `:not(...)`. Arguments may be complex selectors.
- **Relational pseudo-class**: `:has(...)`, with an optional leading combinator such as `:has(> .open)`.
- **Generated text boxes**: `::before` / `::after` on single-line `<text>` only; see [animation](./animation.md#generated-text-decorations).

`+` and `~` compare element siblings in rendered order and skip text nodes.

Authoring rules:

- Prefer class selectors for most styling work.
- Use ID selectors sparingly for targeted hooks.
- Use type selectors only when the rule truly applies to all instances of a component tag.
- Do not generate selector categories that are not listed in this file.
- A comma-separated rule that contains an invalid or unsupported selector is invalid as a whole; `:is()` and `:where()` skip invalid arguments instead.
- `:host-focus` matches when the whole component instance is focused; it is not the same as element `:focus`.

## Confirmed Layout Properties

### Flexbox

Confirmed Flexbox-related properties:

- `display: flex`
- `flex-direction`
- `flex-wrap`
- `flex-flow`
- `justify-content`
- `align-items`
- `flex-grow`
- `flex-shrink`
- `flex-basis`
- `flex`
- `gap`
- `row-gap`
- `column-gap`

`flex-flow` sets `flex-direction` and `flex-wrap` together; each member may appear at most once and they may appear in either order. An omitted member resets its longhand to the initial value, so `flex-flow: row` also resets `flex-wrap` to `nowrap`. The initial `flex-direction` is `column`, not the browser default `row`.

### Grid

Confirmed Grid-related properties:

- `display: grid`
- `grid-template-columns`
- `grid-template-rows`
- `grid-template`
- `grid`
- `grid-auto-columns`
- `grid-auto-rows`
- `grid-auto-flow`
- `grid-column`
- `grid-column-start`
- `grid-column-end`
- `grid-row`
- `grid-row-start`
- `grid-row-end`
- `grid-area`
- `align-content`
- `justify-items`
- `align-self`
- `justify-self`
- `place-items`
- `place-self`
- `place-content`
- `gap`
- `row-gap`
- `column-gap`

`grid-template: 40px / 1fr 1fr` sets rows before the slash and columns after it; `grid-template: none` clears the explicit tracks. `grid` also resets the implicit track sizes and placement, so `grid: auto-flow dense 40px / 1fr 1fr` creates 40px implicit rows.

`place-items` sets `align-items` then `justify-items`; `place-self` sets `align-self` then `justify-self`; `place-content` sets `align-content` then `justify-content`. A single value sets both axes. In Flex layout only the `align-*` member affects the item.

### Sizing And Spacing

Confirmed box model and sizing properties:

- `width`
- `height`
- `min-width`
- `min-height`
- `max-width`
- `max-height`
- `aspect-ratio`
- `margin`
- `padding`
- Their individual `-top`, `-right`, `-bottom`, and `-left` forms.
- `box-sizing`

`aspect-ratio: 16 / 9` sizes an automatic dimension from the other one. A single number such as `2` means `2 / 1`; `auto` uses natural sizing.

### Positioning And Overflow

Confirmed positioning and overflow properties:

- `position`: supports `static`, `relative`, `absolute`, and `fixed`
- `top`, `right`, `bottom`, `left`, and `z-index`
- `display: none`
- `overflow`: accepts `visible`, `clip`, and `hidden`, as one value for both axes or two values for x and y

`z-index` parses into computed style but does not yet affect stacking order or child paint order. Change element order or use positioning to control what is drawn on top.

### Scrolling

- `scroll-behavior`: `auto` scrolls immediately and is the default; `smooth` animates programmatic scrolling started with `scrollTo({ behavior: 'auto' })` or `scrollBy({ behavior: 'auto' })`.

The JavaScript-only `behavior: 'instant'` option always scrolls immediately; `instant` is not a valid `scroll-behavior` value.

Layout authoring rules:

- Prefer Flexbox when either Flexbox or Grid can satisfy the layout.
- Use Grid only when the UI needs coordinated row and column placement.
- Keep layouts simple and predictable for wearable-sized interfaces.

## Confirmed Styling Properties

### Colors And Backgrounds

Confirmed color and background properties:

- `color`
- `background-color`
- `background`
- `background-image`
- `background-size`
- `background-repeat`
- `background-position`
- `mask-image`
- `mask-mode`
- `clip-path`
- Custom properties such as `--token-name`
- `var(--token-name)` references

`background` sets image, position, size, repeat, and color, and accepts comma-separated layers starting with the top layer. Write the size after the position separated by `/`. `background-position` accepts keywords, lengths, and percentages, and accepts three or four values to place an offset after an edge keyword, such as `right 10px bottom 5px`.

Background and mask sources include `url(...)`, `linear-gradient(...)`, and `radial-gradient(...)`. Gradient stops accept up to two positions, such as `red 0% 40%`. An explicit radial circle takes one positive length; an explicit ellipse takes two; use `at` to set the center.

### Borders And Outlines

Confirmed border and outline properties:

- `border`
- `border-width`
- `border-style`
- `border-color`
- `border-radius`
- Independent `border-top`, `border-right`, `border-bottom`, and `border-left`, including each side's width, style, and color longhands.
- `outline`
- `outline-width`
- `outline-style`
- `outline-color`
- `outline-offset`

`outline-width` accepts nonnegative lengths and the keywords `thin` / `medium` / `thick` (1px / 3px / 5px); percentages are not accepted. `outline-style` accepts `solid`, `dashed`, and `dotted`, and treats other values as `none`. Outline properties are paint-only and do not affect layout.

### Typography

Confirmed typography properties:

- `font-size`
- `line-height`
- `font-weight`
- `font-family`
- `font-style`
- `font-variant` (`normal` and `small-caps`)
- `font`
- `letter-spacing`
- `text-align`
- `overflow-wrap` (`word-wrap` is an alias)
- `word-break` (`normal`, `break-all`, and `keep-all`)
- `object-fit`
- `object-position`
- `white-space: nowrap` with a constrained width, `overflow: hidden`, and `text-overflow: ellipsis` for single-line truncation. This does not provide multiline clamping.

`font-size` accepts `xx-small`, `x-small`, `small`, `medium`, `large`, `x-large`, `xx-large`, and `xxx-large`, plus `larger` and `smaller` relative to the parent. `font` sets size and family together with optional style, weight, and line height, such as `font: italic 600 16px/1.4 sans-serif`.

`overflow-wrap` accepts `normal`, `break-word`, and `anywhere`; `break-word` and `anywhere` need a wrapping `white-space` mode.

`object-fit` accepts `fill`, `contain`, `cover`, `none`, and `scale-down` for images, inline video frames, and video posters. `object-position` aligns the fitted media using the same position syntax as `background-position`.

### Effects And Visibility

Confirmed visual effect properties:

- `opacity` (a number or a percentage)
- `visibility`
- `box-shadow`
- `filter`
- `transform`
- `transform-origin`
- Independent 2D `translate`, `rotate`, and `scale`; see [animation](./animation.md#2d-transforms-and-interpolation) for supported functions and composition.

`filter` accepts `drop-shadow(...)`, `blur(...)`, `grayscale(...)`, `saturate(...)`, `sepia(...)`, `hue-rotate(...)`, `invert(...)`, `opacity(...)`, `contrast(...)`, and `brightness(...)`, or `none` to clear the effects. Most take a nonnegative number or percentage and default to `1` (`100%`); `blur()` takes a nonnegative length and `hue-rotate()` takes an angle.

### Motion

Confirmed transition and animation properties:

- `transition`
- `transition-property`
- `transition-duration`
- `transition-timing-function`
- `transition-delay`
- `animation`, `animation-name`, `animation-duration`, `animation-timing-function`, `animation-delay`, `animation-iteration-count`, `animation-direction`, `animation-fill-mode`, and `animation-play-state`
- `-ink-mesh-transform` for `rotateX()` and `rotateY()` on 3D primitives
- `-ink-scene-light-ambient-color`, `-ink-scene-light-ambient-intensity`, `-ink-scene-light-sky-color`, `-ink-scene-light-ground-color`, `-ink-scene-light-hemisphere-intensity`, `-ink-scene-light-direction`, `-ink-scene-light-directional-color`, and `-ink-scene-light-directional-intensity`

`animation-play-state` accepts `running` and `paused`; a comma-separated list repeats to match `animation-name` in order. See [animation.md](./animation.md) for the full timing, event, and transform reference.

Read [animation.md](./animation.md) for concurrent keyframes, timing, animation
events, and text-triggered replay. Generated-text properties `content`,
`event-trigger`, `animation-trigger`, and `-ink-animation-trigger-instance-limit`
are limited to that documented feature.

### Scene Lighting

Set the lighting properties on `:root` to light a spatial Page, or on a
surrounding `view` to light the previews inside it. In-scene GUI panels,
glTF models, and primitives all receive the same lights.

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

- Ambient (`-ink-scene-light-ambient-color`, `-ink-scene-light-ambient-intensity`) is even fill on every face; it defaults to white at intensity `0`.
- Hemisphere (`-ink-scene-light-sky-color`, `-ink-scene-light-ground-color`, `-ink-scene-light-hemisphere-intensity`) blends sky and ground colors by surface orientation; it defaults to a neutral fill at intensity `1`.
- Directional (`-ink-scene-light-direction`, `-ink-scene-light-directional-color`, `-ink-scene-light-directional-intensity`) is light along parallel rays; `-ink-scene-light-direction` gives three numbers pointing toward the light in X, Y-up, Z order and defaults to `-0.45 0.65 1`.

Intensities range from `0` to `16`; `0` turns a light off. With no lighting
properties, meshes use the built-in studio lighting and GUI panels display
their authored colors. These properties also animate; see
[animation.md](./animation.md#3d-primitives-and-scene-lighting).

Styling authoring rules:

- Prefer theme tokens through `var(--token-name)` over hardcoded colors, spacing, radii, and border widths.
- Keep custom property names semantic and local to the feature when introducing new tokens.
- Prefer production-safe styles over browser-specific techniques.

## Other Confirmed WXSS Features

The following WXSS features are also confirmed:

- `@import` can be used to import external style sheets.
- `@supports` applies rules depending on whether AIUI supports a property value or selector. Its checks are the same as the ones used by `CSS.supports()` in scripts.
- Media queries are used in the sample capability pages and are part of the confirmed authoring surface.
- `@keyframes` defines animations; `@font-face` loads custom fonts.
- `!important` participates in cascade priority, including overriding keyframe values.

Media queries support `width`, `height`, and `resolution` conditions, plus
their `min-` and `max-` forms. `resolution` accepts `dppx` or `x`, `dpi`,
and `dpcm`, so `2dppx` equals `192dpi`. These features accept range
comparisons such as `(400px < width <= 800px)` and combine with `and`, `or`,
and `not`.

After `@import`, combine classes with `class="container flex-center"` in WXML;
`composes` is unsupported.

## Colors, Units, And Values

Supported color values:

- Hex literals: `#RGB`, `#RGBA`, `#RRGGBB`, `#RRGGBBAA`
- `rgb(...)` and `rgba(...)`, in comma-separated or space-separated form
- `hsl(...)` and `hsla(...)`, in comma-separated or space-separated form
- `hwb(...)`, with a hue followed by whitespace-separated whiteness and blackness
- Named colors such as `red`, `white`, and `rebeccapurple`
- `transparent`

The space-separated forms of `rgb()` and `hsl()` accept an optional slash and
alpha, and `none` resolves a component to zero. For example,
`hsl(210 50 40)` and `hsl(210 50% 40%)` give the same color.

Supported length units:

- Absolute: `px`, `pt`, `pc`, `in`, `cm`, `mm`, `Q`
- Relative: `%`, `rpx`, `rem`, `em`, `ex`, `ch`
- Viewport: `vw`, `vh`, `vmin`, `vmax`

Time units are `ms` and `s`. Angle units are `deg`, `rad`, `grad`, and
`turn`. `opacity` accepts a number or a percentage, so `opacity: 50%` equals
`opacity: 0.5`.

## Bundled Fonts

Put the font in the package and register it in `app.json`, for example `"fonts": [{ "family": "Demo Font", "src": "assets/fonts/DemoFont-Regular.woff2" }]`. Match the path and its capitalization from the project root. Use `font-family: 'Demo Font', sans-serif` in WXSS. WOFF2 support starts with AIUI 0.21, including `@font-face`. Use TTF when targeting AIUI 0.20. Reopen the full project after changing font registration and verify the packaged font and glyph coverage on the target.

## Calculated and Random Values

`calc()`, `min()`, `max()`, and `clamp(min, value, max)` are supported and
may nest. Use CSS whitespace on both sides of `+` and `-`. Add, subtract, or
compare lengths with lengths, percentages with percentages, and numbers with
numbers. Multiplication accepts a unitless factor on either side; division
takes a nonzero unitless divisor. Sizes, margin / padding / gap, and insets
accept these values.

```css
.panel {
  width: clamp(200px, calc((50vw - 1rem) * 2), 600px);
  margin-left: min(10%, calc(24% / 2));
  padding: max(8px, 0.5em);
}
```

Ordinary sizing and spacing calculations require a length or percentage result.
Negative calculated padding and gaps clamp to zero, and negative margins and
offsets remain valid.

Experimental `random()` supports these forms:

```css
.spark {
  opacity: 0.8;
  opacity: random(0.4, 1);
  margin-left: 0;
  margin-left: random(-20px, 20px, 5px);
  animation-duration: 700ms;
  animation-duration: random(400ms, 1s, 100ms);
  width: 6px;
  width: random(--size, 4px, 10px, 2px);
  height: 6px;
  height: random(--size, 4px, 10px, 2px);
}
```

- Syntax is `random([auto | --key,] min, max[, step])`. Use literal fallbacks before experimental declarations.
- Bounds must be compatible literal numbers, lengths, percentages, or times; optional step must be positive and compatible. Discrete values are `min + n * step`, including the upper bound only when a step lands on it. If `max < min`, the result is `min`.
- The consuming property determines the accepted type and limits. Length units can mix, as can `ms` / `s`; percentages cannot mix with lengths or numbers.
- Values remain stable across style recomputation. A named key shares a random base within an element: equal ranges/steps yield equal values; different ranges map that base to their own range. Values do not share across elements.
- Animation endpoints are resolved before interpolation and remain stable during playback. Each triggered replay gets a fresh context without changing older retained instances.
- Nested `calc()` / `random()` arguments, random angles/frequencies/resolutions, cross-element sharing, `element-shared`, and fixed random sources are unsupported. Invalid expressions invalidate the declaration. Use Web Crypto for secure randomness.

## Explicitly Unsupported Or Not Implemented

The following constraints are explicitly called out by the current repository and should be treated as unsupported for generated code:

- Browser-only CSS behavior is unsupported unless AIUI explicitly documents it.
- Unsupported CSS shorthands beyond the confirmed support surface must not be assumed to work.
- `position: sticky` is not supported.
- 3D transforms are not supported, except that `rotateZ()` is a supported 2D alias of `rotate()`. `perspective`, `translateZ`, `translate3d`, `rotate3d`, `scaleZ`, `scale3d`, and `matrix3d` are rejected.
- A third `transform-origin` component is not supported.
- `oklch()`, `lab()`, `lch()`, `color()`, and relative color syntax are not supported.
- Browser `::placeholder`, `::-webkit-scrollbar`, and generated boxes on arbitrary containers or multiline `<text>` are outside the supported subset. Use component placeholder properties.
- Any selector category or property not listed in this file is outside the confirmed support surface and must not be generated by default.

## Authoring Rules For Agents

- Treat this file as implementation truth, not browser truth.
- Generate only the selectors and properties listed here.
- Prefer class-based styling and semantic theme tokens.
- Keep WXSS concise, deterministic, and easy to render on wearable layouts.
