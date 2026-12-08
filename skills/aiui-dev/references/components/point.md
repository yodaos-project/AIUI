# Point

Use `point` to display a spherical marker at the center of a 3D preview.

## Display a Point Marker

```xml
<point width="80" height="80" size="0.3" width-segments="16" height-segments="8"
  style="color: #ff91a9" />
```

The marker grows with its diameter until the entire geometry fills the preview. CSS `width` and `height` take precedence over the numeric attributes. Invalid dimensions use their defaults. Subdivision counts are clamped to the supported ranges. Child nodes are the fallback when the shape cannot render.

## Properties

| Property | Type | Default | Description |
| --- | --- | --- | --- |
| `width` | Number | `300` | Preview width in logical pixels. |
| `height` | Number | `150` | Preview height in logical pixels. |
| `stagemode` | String | - | Set to `orbit` to rotate the shape by dragging. |
| `size` | Number | `0.09` | Marker diameter in scene units, from 0.001 to 10000. |
| `width-segments` | Number | `24` | Longitude subdivisions, from 3 to 64. |
| `height-segments` | Number | `12` | Latitude subdivisions, from 2 to 64. |

## Styling

Set CSS `color` to change the marker's base color. Use `scale()` to animate its size on the page, and animate the `-ink-scene-light-*` properties to change the lighting. See [WXSS](../wxss.md#scene-lighting).
