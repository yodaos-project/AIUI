# Line

Use `line` to connect 3D points with segments that have a thickness in scene units.

## Display a Polyline

```xml
<line width="160" height="100" points="[[-0.5,-0.25,0],[0,0.4,0.2],[0.5,-0.25,0]]"
  line-width="0.08" closed style="color: #d6afff" />
```

Coordinates use scene units, with Y pointing up, and range from -10000 to 10000. Supply at least two distinct positions. Pass JSON text through `points` when binding it to page data. Invalid point lists and thickness values use the defaults. CSS `width` and `height` take precedence over the numeric attributes. Child nodes are the fallback when the shape cannot render.

## Properties

| Property | Type | Default | Description |
| --- | --- | --- | --- |
| `width` | Number | `300` | Preview width in logical pixels. |
| `height` | Number | `150` | Preview height in logical pixels. |
| `stagemode` | String | - | Set to `orbit` to rotate the shape by dragging. |
| `points` | String | `[[-0.5,0,0],[0.5,0,0]]` | JSON array of 2 to 128 `[x, y, z]` positions. |
| `line-width` | Number | `0.05` | Thickness in scene units, from 0.001 to 10000. |
| `closed` | Boolean | `false` | With at least three points, connect the last point to the first. |

## Styling

Set CSS `color` to change the line's base color. Use `transform: rotateZ(...)` to turn it in the page plane, and animate the `-ink-scene-light-*` properties to change the lighting. See [WXSS](../wxss.md#scene-lighting).
