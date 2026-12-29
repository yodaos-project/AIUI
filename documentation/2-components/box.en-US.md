# Box

Use `<box>` to display a cuboid in a page. Set the three geometry dimensions to change its proportions.

## Display a cuboid

```xml
<box width="160" height="160" geometry-width="1.4" geometry-height="0.8"
  geometry-depth="0.6" width-segments="3" stagemode="orbit" style="color: #408cff">
  <text>Preview unavailable</text>
</box>
```

`width` and `height` set the preview box in logical pixels, 300 × 150 by default. CSS `width` and `height` take precedence over these attributes. When the geometry cannot render, the component displays its child nodes as fallback content.

## Change the proportions

`geometry-width`, `geometry-height`, and `geometry-depth` set the lengths along the X, Y, and Z axes, all 1 scene unit by default. Geometry dimensions accept 0.001 to 10000 scene units, and invalid values use their defaults. The preview fits the entire cuboid.

`width-segments`, `height-segments`, and `depth-segments` set the subdivision counts along the three axes, all 1 by default. They accept 1 to 64, and values outside the range are clamped to the nearest bound.

## Let the user rotate the cuboid

Add `stagemode="orbit"` to let users change the viewing angle by dragging.

## Attributes

| Attribute | Type | Default | Description |
| --- | --- | --- | --- |
| `width` | Number | `300` | Preview width in logical pixels. |
| `height` | Number | `150` | Preview height in logical pixels. |
| `stagemode` | String | — | Set to `orbit` to rotate the cuboid by dragging. |
| `geometry-width` | Number | `1` | Length along the X axis in scene units. |
| `geometry-height` | Number | `1` | Length along the Y axis in scene units. |
| `geometry-depth` | Number | `1` | Length along the Z axis in scene units. |
| `width-segments` | Number | `1` | Subdivisions along X, from 1 to 64. |
| `height-segments` | Number | `1` | Subdivisions along Y, from 1 to 64. |
| `depth-segments` | Number | `1` | Subdivisions along Z, from 1 to 64. |

## Styling

Set the base color with CSS `color`. Use `-ink-mesh-transform: rotateY(30deg)` to set the starting orientation.

See [WXSS properties](../1-framework/wxss/property.en-US.md) for lighting and [Animations and transforms](../1-framework/wxss/animation.en-US.md) for mesh animation.

For the other shapes, see [Sphere](/AIUI/components/sphere), [Plane](/AIUI/components/plane), [Line](/AIUI/components/line), and [Point](/AIUI/components/point).
