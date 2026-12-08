# AIUI Animation and Transform Reference

Use this reference with [WXSS](./wxss.md) for keyframes, event-driven replay,
and 2D motion. Prefer transform and opacity for frequent animation; size and
typography changes require layout.

## Concurrent Animations

```css
.status {
  animation: fade-in 300ms ease-out, pulse 900ms ease-in-out infinite;
  transition: background-color 200ms ease;
}
@keyframes fade-in {
  from { opacity: 0; }
  to { opacity: 1; }
}
@keyframes pulse {
  from { transform: scale(1); }
  50% { transform: scale(1.05); }
  to { transform: scale(1); }
}
```

Comma-separated animations have independent timing. Shorter duration, delay,
and related lists repeat; entries beyond the animation-name count are ignored.
Later contributing animations win on a shared property. Active transitions
override keyframes; ordinary `!important` declarations can override keyframes.

Unrelated `setData()` or style changes preserve playback progress. Removing
and re-adding an animation starts new playback. Completed `forwards` / `both`
effects retain their final values without continuously requesting frames.

## Timing and Events

- Duration / delay use `ms` or `s`; delay may be negative, duration may not.
- Iteration count accepts numbers or `infinite`; direction is `normal`, `reverse`, `alternate`, or `alternate-reverse`.
- Fill mode is `none`, `forwards`, `backwards`, or `both`.
- `animation-play-state` accepts `running` (default) and `paused`. A comma-separated play-state list repeats to match `animation-name` in order, and each `animation` shorthand item can include `running` or `paused`. Pausing during a positive delay also holds the remaining delay.
- Timing supports `linear`, `linear()`, the `ease` family, `cubic-bezier()`, `step-start`, `step-end`, and `steps()`. `steps(n, jump-none)` requires `n >= 2`; other steps require positive integers.
- Zero duration or iteration count completes after delay without continuous playback.

`linear()` gives piecewise interpolation between two or more easing stops. Each
stop gives an output number and up to two input percentages; two percentages
hold the output constant across that interval. Omitted endpoint positions default
to `0%` and `100%`, and omitted interior positions are evenly spaced.

```css
.fade {
  animation: fade-in 1s linear(0, 0.2, 1) both;
}
.panel {
  transition: opacity 400ms linear(0, 0.4 25% 60%, 0.7 60%, 1);
}
```

```xml
<view class="status" bindanimationstart="onAnimation"
  bindanimationiteration="onAnimation" bindanimationend="onAnimation"
  bindanimationcancel="onAnimation" />
```

```javascript
export default {
  data: { completed: false },
  onAnimation(event) {
    console.log(event.animationName, event.elapsedTime, event.pseudoElement);
    if (event.type === 'animationend') this.setData({ completed: true });
  },
};
```

Events bubble to the Page / Widget and expose `animationName`, `elapsedTime`
in seconds excluding delay, and `pseudoElement` (`''`, `'::before'`, or
`'::after'`), also mirrored in `detail`. Use template `bind` / `catch`,
`addEventListener()`, or `onanimation...`; `stopPropagation()` stops bubbling.
Events are not cancelable. Callbacks may call `setData()` synchronously.

Removing an active animation/node or applying `display: none` fires one
`animationcancel`. Closing a Page / Widget cancels animations before
`onUnload` / `onDestroy`. Offscreen pauses and temporarily hidden Pages preserve
progress rather than restarting playback.

## Generated Text Decorations

Only single-line `<text>` supports generated `::before` / `::after` boxes.
`content` accepts quoted strings or `attr(name)`; missing attributes produce
empty strings, and `normal` / `none` generate no content. Typed `attr()` and
fallback arguments are unsupported. Use `content: ''` for an empty decoration.

`::before` anchors at the text start, `::after` at its end, both on the text
midline. These are generated boxes, not Entity/layout nodes; selectors cannot
return them as Entities.

```xml
<text class="streaming-text">{{answer}}</text>
```

```css
.streaming-text {
  position: relative;
  event-trigger: --text-update textchange;
}
.streaming-text::after {
  content: '';
  position: absolute;
  left: 100%;
  top: 50%;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background-color: #74f7c5;
  animation: spark 900ms ease-out;
  animation-trigger: --text-update replay;
  -ink-animation-trigger-instance-limit: 5;
}
@keyframes spark {
  from { opacity: 1; transform: translate(-50%, -50%) scale(1); }
  to { opacity: 0; transform: translate(-50%, -28px) scale(0.35); }
}
```

`textchange` observes final bound text changes; `attributechange` observes
attribute-generated content changes. Initial mounting does not trigger replay;
multiple updates before one layout coalesce. `animation-trigger: --name replay`
restarts generated-box playback on the owning text. One instance is retained by
default; `-ink-animation-trigger-instance-limit` accepts integers `1`–`32` and
discards the oldest at the limit. Each instance captures its post-layout anchor
and animates only transform/opacity, so later text updates do not move older
effects. Use the bounded [random values](./wxss.md#calculated-and-random-values)
subset to vary replay endpoints, with literal fallbacks.

## 2D Transforms and Interpolation

`transform` supports `matrix()`, `translate()` / X / Y, `rotate()`, `scale()` /
X / Y, and `skew()` / X / Y. Independent `translate`, `rotate`, and `scale`
compose in that order before `transform`. For example:

```css
.badge {
  translate: 8px 25%;
  rotate: 0.125turn;
  scale: 120% 0.9;
  transform-origin: left center;
}
```

Sizes/insets, margin/padding, border widths, font-size/line-height, colors,
radii, background-position, visibility, opacity, and 2D transform/origin can
animate. Keep endpoint transform types and order compatible for continuous
interpolation; incompatible values switch at the interval midpoint.

These properties also interpolate:

- `min-width`, `min-height`, `max-width`, `max-height`
- `gap`, `row-gap`, `column-gap`
- `flex`, `flex-grow`, `flex-shrink`, `flex-basis`
- `grid`, `grid-template`, `grid-template-columns`, `grid-template-rows`, `grid-auto-columns`, `grid-auto-rows`
- `outline`, `outline-width`, `outline-color`, `outline-offset`
- `box-shadow`
- `filter`
- `clip-path`

Grid track lists interpolate only when the repetition kind or count and the
track structure match. A shorter shadow list uses transparent zero-size shadows
for its missing entries, and a shorter filter list uses neutral functions from
the longer list; each present pair must use the same function. Otherwise the
pair switches discretely at the interval midpoint.

## 3D Primitives And Scene Lighting

`rotateX()` and `rotateY()` in `-ink-mesh-transform` rotate a 3D primitive
around its center. The ordinary 2D transforms move or scale the component on
the page. Both kinds work with `@keyframes` and `transition`.

```css
.spin {
  animation: spin 3s linear infinite;
}
@keyframes spin {
  from { -ink-mesh-transform: rotateX(-18deg) rotateY(0deg); }
  to { -ink-mesh-transform: rotateX(-18deg) rotateY(360deg); }
}
```

The `-ink-scene-light-*` properties animate color, intensity, and direction over
time. Declare the initial light with the same properties; see
[wxss](./wxss.md#scene-lighting).

```css
:root {
  -ink-scene-light-ambient-intensity: 0.25;
  animation: sunlight 6s ease-in-out infinite alternate;
}
@keyframes sunlight {
  from {
    -ink-scene-light-directional-color: #fff3d9;
    -ink-scene-light-directional-intensity: 1.6;
    -ink-scene-light-direction: -1 1 2;
  }
  to {
    -ink-scene-light-directional-color: #ff935d;
    -ink-scene-light-directional-intensity: 0.7;
    -ink-scene-light-direction: 1 0.2 2;
  }
}
```

Use `transition` to ease between lighting values when a style changes. On a
spatial Page, declare the transition on `:root` so the change reaches the
entire scene.

3D transforms are otherwise unsupported: `perspective`, `translateZ`,
`translate3d`, `rotate3d`, `scaleZ`, `scale3d`, and `matrix3d` are
rejected, as is a third `transform-origin` component. `rotateZ()` is a
supported 2D alias of `rotate()`.
