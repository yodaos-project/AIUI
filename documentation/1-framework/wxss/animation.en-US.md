# Animations and transforms

Use `transition` to smooth state changes, and `animation` with `@keyframes` for continuous effects. Multiple animations can run together, and animation events can drive later interface updates.

## Play multiple animations together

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

Comma-separated animations have independent timing. Shorter duration, delay, and related lists repeat their values; values beyond the animation-name count are ignored. Later contributing animations win for a shared property. Active transitions override keyframe values, and ordinary `!important` declarations can override keyframes.

Unrelated `setData()` or style updates do not restart animations. Removing and re-adding an animation starts a new playback. Completed `forwards` / `both` animations retain their final effect without continuing to request frames.

## Listen for animation events

```xml
<view class="status" bindanimationstart="onAnimation"
  bindanimationiteration="onAnimation" bindanimationend="onAnimation"
  bindanimationcancel="onAnimation" />
```

```javascript
export default {
  onAnimation(event) {
    console.log(event.type, event.animationName, event.elapsedTime, event.pseudoElement);
    if (event.type === 'animationend') {
      this.setData({ completed: true });
    }
  },
};
```

Events bubble through ancestors to the Page / Widget. Use `bind`, `catch`, `addEventListener()`, or the matching `onanimation...` property. `stopPropagation()` stops bubbling; animation events are not cancelable. `elapsedTime` is in seconds, excluding delay; `pseudoElement` is `''`, `'::before'`, or `'::after'`. `detail` also contains these three animation fields.

Removing an animation or node, or setting `display: none`, cancels active playback and fires `animationcancel` once. Closing a Page / Widget fires cancellation before `onUnload` / `onDestroy`. Offscreen pauses and temporarily hidden pages preserve progress.

## Replay decorations when text changes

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

`event-trigger: --name textchange` fires when the final bound text changes; `attributechange` observes changes to attribute-generated content. Initial mounting does not trigger playback. Multiple updates before one layout coalesce into one replay.

`animation-trigger: --name replay` restarts playback on the owning `<text>` element's generated pseudo-element. One instance is retained by default. The extension `-ink-animation-trigger-instance-limit` accepts integers from `1` to `32`, discarding the oldest instance at the limit. Each replay captures its anchor after layout, so later text changes do not move older effects.

This feature targets single-line `<text>`. Generated boxes animate only `transform` and `opacity` and are not queryable Entity nodes. See [Pseudo-elements](/AIUI/framework/wxss-pseudo-element) for details. To vary sizes or endpoints for each replay, use [`random()` on the functions page](/AIUI/framework/wxss-function), keeping literal fallbacks.

## Animatable properties

Supports sizes and insets, margin / padding, border widths, font-size / line-height, colors, radii, background-position, visibility, opacity, and 2D transform / transform-origin. Size and typography changes require layout; prefer transform and opacity for frequent movement.

These properties interpolate as well:

- `min-width`, `min-height`, `max-width`, `max-height`
- `gap`, `row-gap`, `column-gap`
- `flex`, `flex-grow`, `flex-shrink`, `flex-basis`
- `grid`, `grid-template`, `grid-template-columns`, `grid-template-rows`, `grid-auto-columns`, `grid-auto-rows`
- `outline`, `outline-width`, `outline-color`, `outline-offset`
- `box-shadow`
- `filter`
- `clip-path`

The `margin` and `padding` shorthands expand to their four sides, so each side animates from its own computed start value. `border-width` and `border-color` apply to every border edge in the current style model.

### Interpolation rules

`outline` selects width and color; use `outline-offset` to animate the offset on its own. Grid repeats interpolate when their repetition kind or count and track structure match. Polygon clips require the same fill rule and the same number of points in each contour.

A shorter shadow list is padded with transparent zero-size shadows, and a shorter filter list with neutral functions taken from the longer list; each pair of present filters must use the same function. Incompatible track lists, filter lists, clip shapes, and units use discrete interpolation. When the renderer switches between its single-shadow path and an ordered filter chain, a list with multiple shadows, or a shadow combined with a blur or color adjustment on the single-shadow path, switches discretely at 50% of the eased progress; the same fallback applies when padding a list would replace a shadow on the single-shadow path. If the easing keeps the ordered chain active throughout a segment, matching filters continue to interpolate.

See [Properties](/AIUI/framework/wxss-property) for the accepted values of each property.

## 2D transforms

`transform` accepts `none` or a list of `matrix()`, `translate()` / X / Y, `rotate()`, `rotateZ()`, `scale()` / X / Y, and `skew()` / X / Y. `rotateZ()` is an alias for the 2D `rotate()` operation.

The independent transform properties `translate`, `rotate`, and `scale` are also supported. They compose in the fixed order `translate` → `rotate` → `scale` → `transform`, regardless of declaration order:

```css
.badge {
  translate: 8px 25%;
  rotate: 0.125turn;
  scale: 120% 0.9;
  transform-origin: left center;
}
```

`transform-origin` accepts one or two lengths or percentages, or the keywords `left`, `right`, `top`, `bottom`, and `center`. Its default is `center center`.

### Transform interpolation

Transform lists are matched by operation position: matching operations interpolate component by component, `translateX` / `translateY` can interpolate with `translate`, and `scaleX` / `scaleY` can interpolate with `scale`. When one list is shorter, identity operations are added, such as `translateX(0)`, `scale(1)`, or `rotate(0deg)`; incompatible operation pairs switch discretely at 50% progress.

Lengths interpolate with lengths and percentages interpolate with percentages. A length-to-percentage pair uses the same discrete 50% fallback. Matrix-to-matrix animation interpolates the six matrix components directly; general matrix decomposition is not implemented. Keep endpoint transform types and ordering consistent, and note that transform lists are not decomposed into equivalent representations.

## 3D transform limits

`translateZ`, `translate3d`, `rotate3d`, `scaleZ`, `scale3d`, `matrix3d`, and `perspective` are rejected, and `transform-origin` does not accept a third component.

Three-dimensional primitives use `-ink-mesh-transform`, where `rotateX()` and `rotateY()` rotate the mesh around its center. Both work with `@keyframes` and `transition`:

```css
.spin {
  animation: spin 3s linear infinite;
}

@keyframes spin {
  from { -ink-mesh-transform: rotateX(-18deg) rotateY(0deg); }
  to { -ink-mesh-transform: rotateX(-18deg) rotateY(360deg); }
}
```

Unsupported properties inside `@keyframes` are skipped instead of invalidating the animation.

## Timing and fill

- `animation-duration` / `animation-delay` use `ms` or `s`. Negative delays are supported; durations cannot be negative.
- `animation-iteration-count` accepts counts or `infinite`; `animation-direction` accepts `normal`, `reverse`, `alternate`, or `alternate-reverse`.
- `animation-fill-mode` accepts `none`, `forwards`, `backwards`, or `both`.
- Timing functions include `linear`, the `ease` family, `cubic-bezier()`, `step-start`, `step-end`, `steps()`, and `linear()`. `steps(n, jump-none)` requires `n >= 2`; other steps require a positive integer.
- Zero duration or iteration count completes after the delay without continuous playback.

### Piecewise linear easing with `linear()`

`linear()` interpolates piecewise between comma-separated easing stops. Each stop gives an output number and up to two input percentages; two percentages hold the same output across that interval:

```css
.fade {
  animation: fade-in 1s linear(0, 0.2, 1) both;
}

.panel {
  transition: opacity 400ms linear(0, 0.4 25% 60%, 0.7 60%, 1);
}
```

Omitted endpoint positions default to `0%` and `100%`, and omitted interior positions are evenly spaced between the surrounding stops. A position that would go backwards is raised to the previous position. At a duplicate position, the easing jumps to the last stop at that position; if the first two stops share a position, the second stop also supplies the output before that position. Output values below `0` or above `1` can extend a value past its endpoints, while properties with defined bounds stay within their allowed range, so opacity remains between `0` and `1`.

## Pause and resume

Set `animation-play-state: paused` to hold the current progress, then change it back to `running` to resume. Pausing during a delay also holds the remaining delay. You can list one play state per animation.

```css
.indicator { animation: pulse 2s infinite; }
.indicator.is-paused { animation-play-state: paused; }
```

## Animate scene lighting

Use `-ink-scene-light-*` properties inside `@keyframes` to change a color, intensity, or direction over time. Configure the initial light in [Properties](/AIUI/framework/wxss-property):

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

Use `transition` to ease between lighting values when a style changes. For example, add the `warm` class to a `view` with class `preview` to change the ambient light on every preview it contains. On a spatial Page, declare the transition on `:root` so updates to its lighting properties reach the entire scene.

```css
.preview {
  -ink-scene-light-ambient-color: #b8d5ff;
  -ink-scene-light-ambient-intensity: 0.25;
  transition: -ink-scene-light-ambient-color 400ms ease,
    -ink-scene-light-ambient-intensity 400ms ease;
}

.preview.warm {
  -ink-scene-light-ambient-color: #ffc48c;
  -ink-scene-light-ambient-intensity: 0.6;
}
```
