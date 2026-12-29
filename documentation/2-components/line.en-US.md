# Line

Use `<line>` to connect 3D points with segments that have a thickness in scene units.

## Display a line

```xml
<line width="160" height="100" points="[[-0.5,-0.25,0],[0,0.4,0.2],[0.5,-0.25,0]]"
  line-width="0.08" closed style="color: #d6afff" />
```

`width` and `height` set the preview box in logical pixels, 300 × 150 by default. CSS `width` and `height` take precedence over these attributes. When the geometry cannot render, the component displays its child nodes as fallback content.

## Set the path

`points` is a JSON array of 2 to 128 `[x, y, z]` positions. Coordinates use scene units, with Y pointing up, and each value ranges from −10000 to 10000. Supply at least two distinct positions. Pass JSON text through `points` when binding it to page data. Invalid point lists and thickness values use the defaults.

`closed` defaults to `false`. With at least three points, set it to `true` to connect the last point to the first.

## Attributes

| Attribute | Type | Default | Description |
| --- | --- | --- | --- |
| `width` | Number | `300` | Preview width in logical pixels. |
| `height` | Number | `150` | Preview height in logical pixels. |
| `stagemode` | String | — | Set to `orbit` to rotate the shape by dragging. |
| `points` | String | `[[-0.5,0,0],[0.5,0,0]]` | JSON array of 2 to 128 `[x, y, z]` positions. |
| `line-width` | Number | `0.05` | Thickness in scene units, from 0.001 to 10000. |
| `closed` | Boolean | `false` | With at least three points, connect the last point to the first. |

## Styling

Set the base color with CSS `color`. Use `transform: rotateZ(...)` to turn it in the page plane.

See [WXSS properties](../1-framework/wxss/property.en-US.md) for lighting and [Animations and transforms](../1-framework/wxss/animation.en-US.md) for mesh animation.

For the other shapes, see [Box](/AIUI/components/box), [Sphere](/AIUI/components/sphere), [Plane](/AIUI/components/plane), and [Point](/AIUI/components/point).
