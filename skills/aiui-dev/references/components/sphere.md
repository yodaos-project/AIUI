# Sphere

Use `sphere` to display a sphere or a section of its surface.

## Display a Sphere

```xml
<sphere width="140" height="140" radius="0.6" width-segments="32"
  height-segments="16" phi-length="240deg" theta-length="120deg" stagemode="orbit"
  style="color: #ed6b42" />
```

The preview fits the geometry using a uniform scale. CSS `width` and `height` take precedence over the numeric attributes. Angles accept radians as plain numbers or values with `deg`, `rad`, or `turn` units. Sweeps must be at least `0.0001` radians. Partial spheres have open cut edges. Invalid dimensions and angles use their defaults. Subdivision counts are clamped to the supported ranges. Child nodes are the fallback when the shape cannot render.

## Properties

| Property | Type | Default | Description |
| --- | --- | --- | --- |
| `width` | Number | `300` | Preview width in logical pixels. |
| `height` | Number | `150` | Preview height in logical pixels. |
| `stagemode` | String | - | Set to `orbit` to rotate the shape by dragging. |
| `radius` | Number | `0.5` | Radius in scene units, from 0.001 to 10000. |
| `width-segments` | Number | `24` | Longitude subdivisions, from 3 to 64. |
| `height-segments` | Number | `12` | Latitude subdivisions, from 2 to 64. |
| `phi-start` | Number | `0` | Starting longitude. Zero points along -X and the angle increases toward +Z. |
| `phi-length` | Number | `2π` | Longitude sweep, up to one full revolution. |
| `theta-start` | Number | `0` | Starting polar angle measured from +Y. |
| `theta-length` | Number | `π` | Polar sweep, capped at the angle remaining to -Y. |

## Styling

Set CSS `color` to change the base color. The preview fits the geometry using a uniform scale. Animate the `-ink-scene-light-*` properties to change the lighting; see [WXSS](../wxss.md#scene-lighting).
