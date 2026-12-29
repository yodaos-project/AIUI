# Sphere

Use `<sphere>` to display a sphere, or only a section of its surface.

## Display a sphere

```xml
<sphere width="140" height="140" radius="0.6" width-segments="32"
  height-segments="16" phi-length="240deg" theta-length="120deg" stagemode="orbit"
  style="color: #ed6b42" />
```

`width` and `height` set the preview box in logical pixels, 300 × 150 by default. CSS `width` and `height` take precedence over these attributes. When the geometry cannot render, the component displays its child nodes as fallback content. The preview fits the geometry using a uniform scale.

## Show part of the sphere

`phi-start` and `phi-length` control the longitude range, and `theta-start` and `theta-length` control the polar range. Angles accept radians as plain numbers or values with `deg`, `rad`, or `turn` units. A sweep must be at least 0.0001 radians, and a partial sphere leaves its cut edges open. Invalid dimensions and angles use their defaults.

## Attributes

| Attribute | Type | Default | Description |
| --- | --- | --- | --- |
| `width` | Number | `300` | Preview width in logical pixels. |
| `height` | Number | `150` | Preview height in logical pixels. |
| `stagemode` | String | — | Set to `orbit` to rotate the shape by dragging. |
| `radius` | Number | `0.5` | Radius in scene units, from 0.001 to 10000. |
| `width-segments` | Number | `24` | Longitude subdivisions, from 3 to 64. |
| `height-segments` | Number | `12` | Latitude subdivisions, from 2 to 64. |
| `phi-start` | Number | `0` | Starting longitude. Zero points along −X and the angle increases toward +Z. |
| `phi-length` | Number | `2π` | Longitude sweep, up to one full revolution. |
| `theta-start` | Number | `0` | Starting polar angle measured from +Y. |
| `theta-length` | Number | `π` | Polar sweep, capped at the angle remaining to −Y. |

## Styling

Set the base color with CSS `color`.

See [WXSS properties](../1-framework/wxss/property.en-US.md) for lighting and [Animations and transforms](../1-framework/wxss/animation.en-US.md) for mesh animation.

For the other shapes, see [Box](/AIUI/components/box), [Plane](/AIUI/components/plane), [Line](/AIUI/components/line), and [Point](/AIUI/components/point).
