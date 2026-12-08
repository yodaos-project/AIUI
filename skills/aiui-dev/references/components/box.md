# Box

Use `box` to display a cuboid. Set the three geometry dimensions to change its proportions.

## Display a Cuboid

```xml
<box width="160" height="160" geometry-width="1.4" geometry-height="0.8"
  geometry-depth="0.6" width-segments="3" stagemode="orbit" style="color: #408cff">
  <text>Preview unavailable</text>
</box>
```

The preview fits the entire cuboid. CSS `width` and `height` take precedence over the numeric attributes. Geometry dimensions accept `0.001` to `10000` scene units. Invalid dimensions use their defaults. Subdivision counts are clamped to the supported ranges. Child nodes are the fallback when the cuboid cannot render.

## Properties

| Property | Type | Default | Description |
| --- | --- | --- | --- |
| `width` | Number | `300` | Preview width in logical pixels. |
| `height` | Number | `150` | Preview height in logical pixels. |
| `stagemode` | String | - | Set to `orbit` to rotate the cuboid by dragging. |
| `geometry-width` | Number | `1` | Length along the X axis in scene units. |
| `geometry-height` | Number | `1` | Length along the Y axis in scene units. |
| `geometry-depth` | Number | `1` | Length along the Z axis in scene units. |
| `width-segments` | Number | `1` | Subdivisions along X, from 1 to 64. |
| `height-segments` | Number | `1` | Subdivisions along Y, from 1 to 64. |
| `depth-segments` | Number | `1` | Subdivisions along Z, from 1 to 64. |

## Styling

Set CSS `color` to change the color of the cuboid. Use `-ink-mesh-transform: rotateY(30deg)` to set its starting orientation, and animate the `-ink-scene-light-*` properties to change the lighting. See [WXSS](../wxss.md#scene-lighting).
