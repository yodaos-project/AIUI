# Point

Use `<point>` to display a spherical marker at the center of a 3D preview.

## Display a marker

```xml
<point width="80" height="80" size="0.3" width-segments="16" height-segments="8"
  style="color: #ff91a9" />
```

`width` and `height` set the preview box in logical pixels, 300 × 150 by default. CSS `width` and `height` take precedence over these attributes. When the geometry cannot render, the component displays its child nodes as fallback content.

## Change the marker size

`size` is the marker diameter in scene units, from 0.001 to 10000. Invalid values use the default. A larger diameter grows the marker until the entire geometry fills the preview.

`width-segments` and `height-segments` set the longitude and latitude subdivisions, 24 and 12 by default. They accept 3 to 64 and 2 to 64, and values outside the range are clamped to the nearest bound.

## Attributes

| Attribute | Type | Default | Description |
| --- | --- | --- | --- |
| `width` | Number | `300` | Preview width in logical pixels. |
| `height` | Number | `150` | Preview height in logical pixels. |
| `stagemode` | String | — | Set to `orbit` to rotate the shape by dragging. |
| `size` | Number | `0.09` | Marker diameter in scene units, from 0.001 to 10000. |
| `width-segments` | Number | `24` | Longitude subdivisions, from 3 to 64. |
| `height-segments` | Number | `12` | Latitude subdivisions, from 2 to 64. |

## Styling

Set the base color with CSS `color`. Use `transform: scale(...)` to resize the marker on the page.

See [WXSS properties](../1-framework/wxss/property.en-US.md) for lighting and [Animations and transforms](../1-framework/wxss/animation.en-US.md) for mesh animation.

For the other shapes, see [Box](/AIUI/components/box), [Sphere](/AIUI/components/sphere), [Plane](/AIUI/components/plane), and [Line](/AIUI/components/line).
