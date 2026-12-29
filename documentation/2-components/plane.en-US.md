# Plane

Use `<plane>` to display a flat rectangle in the XY plane of a page. Both sides are visible by default.

## Display a plane

```xml
<plane width="160" height="140" geometry-width="1.6" geometry-height="0.8"
  width-segments="4" height-segments="2"
  style="color: #70e8c1; -ink-mesh-transform: rotateX(45deg)" />
```

`width` and `height` set the preview box in logical pixels, 300 × 150 by default. CSS `width` and `height` take precedence over these attributes. When the geometry cannot render, the component displays its child nodes as fallback content.

## Change the size and subdivisions

`geometry-width` and `geometry-height` set the lengths of the plane along the X and Y axes, both 1 scene unit by default. Geometry dimensions accept 0.001 to 10000 scene units, and invalid values use their defaults.

`width-segments` and `height-segments` set the subdivision counts along the two axes, both 1 by default. They accept 1 to 64, and values outside the range are clamped to the nearest bound.

## Show only the front side

`double-sided` defaults to `true`. Set it to `false` to show only the front side, which faces +Z.

## Attributes

| Attribute | Type | Default | Description |
| --- | --- | --- | --- |
| `width` | Number | `300` | Preview width in logical pixels. |
| `height` | Number | `150` | Preview height in logical pixels. |
| `stagemode` | String | — | Set to `orbit` to rotate the shape by dragging. |
| `geometry-width` | Number | `1` | Length along the X axis in scene units. |
| `geometry-height` | Number | `1` | Length along the Y axis in scene units. |
| `width-segments` | Number | `1` | Subdivisions along X, from 1 to 64. |
| `height-segments` | Number | `1` | Subdivisions along Y, from 1 to 64. |
| `double-sided` | Boolean | `true` | Set to `false` to show only the front side, which faces +Z. |

## Styling

Set the base color with CSS `color`. Animate `-ink-mesh-transform` to tilt the plane around its center.

See [WXSS properties](../1-framework/wxss/property.en-US.md) for lighting and [Animations and transforms](../1-framework/wxss/animation.en-US.md) for mesh animation.

For the other shapes, see [Box](/AIUI/components/box), [Sphere](/AIUI/components/sphere), [Line](/AIUI/components/line), and [Point](/AIUI/components/point).
