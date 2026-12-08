# Model

Use `model` to display a glTF 2.0 model on a page. Set `src` to a self-contained `.glb` or `.gltf` file with embedded buffers and textures.

## Display a Model

```xml
<model src="./Fox.glb" width="320" height="240" animation-name="Survey" autoplay loop stagemode="orbit">
  <text>Model unavailable</text>
</model>
```

The model fits inside its layout box and refits after resize. CSS `width` and `height` take precedence over the numeric `width` and `height` attributes. The default size is 300 x 150 logical pixels. Use `poster` to show an image while the model loads. Child nodes are the fallback when the model cannot load or render.

The element has a transparent background by default. Set CSS `background-color` on `model` to give its box a backdrop. To center the element on a page, use a full-size flex parent with `align-items: center` and `justify-content: center`.

## Select and Play a Clip

The `animation-name` attribute selects a glTF clip by its exact, case-sensitive name. Omitting the attribute or supplying an unknown name selects the first clip in the file. Changing the name starts the selected clip at its first frame and preserves the orbit angle. `autoplay` plays the clip and `loop` repeats it.

Bind the name to page data to switch clips during playback:

```xml
<model src="/assets/fox.glb" animation-name="{{activeClip}}" autoplay loop />
```

```javascript
export default {
  data: { activeClip: 'Walk' },
  selectClip() {
    this.setData({ activeClip: 'Run' });
  },
};
```

## Rotate the Model

With `stagemode="orbit"`, drag horizontally to turn the model or vertically to tilt it. The camera pivots around the model's center while the clip plays.

## Properties

| Property | Type | Default | Description |
| --- | --- | --- | --- |
| `src` | String | `""` | Path to a self-contained glTF 2.0 `.glb` or `.gltf` file. |
| `width` | Number | `300` | Preview width in logical pixels. |
| `height` | Number | `150` | Preview height in logical pixels. |
| `animation-name` | String | First clip | Exact, case-sensitive glTF clip name. |
| `autoplay` | Boolean | `false` | Whether the selected clip plays automatically. |
| `loop` | Boolean | `false` | Whether the clip repeats. |
| `poster` | String | `""` | Image shown while the model loads. |
| `stagemode` | String | - | Set to `orbit` to drag-to-rotate the model. |

## Styling

Use WXSS to set the light colors, intensities, and direction for the model. Animate the `-ink-scene-light-*` properties to change the lighting over time; see [WXSS](../wxss.md#scene-lighting).

## Renderer Limits

The renderer draws triangle meshes from the default scene (or the first scene) with opaque glTF 2.0 metallic-roughness materials. The built-in studio lighting shows differences in metalness and roughness as you orbit. It reads material factors, vertex colors, embedded base-color and metallic-roughness maps, tangent-space normal maps, occlusion and emissive maps. Set the glTF material's `doubleSided` flag to light both sides of a surface. Meshes without vertex normals use flat shading.

Animation supports node translation, rotation and scale with STEP or LINEAR interpolation. Skinned meshes use up to four joint influences per vertex. Morph targets, cubic spline interpolation, sparse accessors, external resources, and required glTF extensions are outside the current profile.
