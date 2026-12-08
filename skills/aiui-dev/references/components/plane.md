# Plane

Use `plane` to display a flat rectangle in the XY plane. Both sides are visible by default.

## Display a Plane

```xml
<plane width="160" height="140" geometry-width="1.6" geometry-height="0.8"
  width-segments="4" height-segments="2"
  style="color: #70e8c1; -ink-mesh-transform: rotateX(45deg)" />
```

CSS `width` and `height` take precedence over the numeric attributes. Geometry dimensions accept `0.001` to `10000` scene units. Invalid dimensions use their defaults. Subdivision counts are clamped to the supported ranges. Child nodes are the fallback when the shape cannot render.

## Properties

| Property | Type | Default | Description |
| --- | --- | --- | --- |
| `width` | Number | `300` | Preview width in logical pixels. |
| `height` | Number | `150` | Preview height in logical pixels. |
| `stagemode` | String | - | Set to `orbit` to rotate the shape by dragging. |
| `geometry-width` | Number | `1` | Length along the X axis in scene units. |
| `geometry-height` | Number | `1` | Length along the Y axis in scene units. |
| `width-segments` | Number | `1` | Subdivisions along X, from 1 to 64. |
| `height-segments` | Number | `1` | Subdivisions along Y, from 1 to 64. |
| `double-sided` | Boolean | `true` | Set to `false` to show only the front side, which faces +Z. |

## Styling

Set CSS `color` to change the base color. Animate `-ink-mesh-transform` to tilt the plane around its center, and animate the `-ink-scene-light-*` properties to change the lighting. See [WXSS](../wxss.md#scene-lighting).
