# 3D models

Use `<model>` to display a 3D model and play its animations in a Page. Lay it out alongside text and buttons or move the whole Page into [spatial mode](/AIUI/api/webxr). The model renders inline on Android phones and glasses, and equally on Web and iOS.

## Play a model animation

Save a glTF 2.0 model with embedded meshes, buffers, and textures at `assets/fox.glb`. If it contains a clip named `Walk`, add this WXML to the Page:

```xml
<model src="/assets/fox.glb" width="240" height="160"
  animation-name="Walk" autoplay loop>
  <text>Model unavailable</text>
</model>
```

Replace `Walk` with the exact, case-sensitive clip name from your model. To switch clips, bind `animation-name="{{activeClip}}"` and change the value with `setData()`. The new clip starts at its first frame and keeps the current viewing angle.

## Let the user rotate the model

Add `stagemode="orbit"`. Drag horizontally to orbit around the model or vertically to tilt the view. The model fits its box proportionally and has a transparent background by default. Use WXSS to change the dimensions and background, and to set the light colors, intensities, and direction that light the model. See [WXSS properties](/AIUI/framework/wxss-property).

## Attributes

| Attribute | Type | Behavior |
| --- | --- | --- |
| `src` | `string` | Model path. Supports a self-contained `.glb` or `.gltf` file with embedded buffers and textures. |
| `width` / `height` | `number` | Logical pixels, 300 × 150 by default. WXSS dimensions take precedence. |
| `animation-name` | `string` | Exact clip name. An omitted or unknown name selects the first clip. |
| `autoplay` / `loop` | `boolean` | Start automatically and repeat, both off by default. |
| `stagemode` | `string` | Set to `orbit` to change the viewing angle by dragging. |
| `poster` | `string` | Image displayed while preparing the model. |

The fallback children, such as the `<text>` above, appear if the model cannot load or render. Models support common opaque materials, node translation, rotation and scale animation, and skinning. Embed external assets before export and use STEP or LINEAR interpolation. Morph targets and cubic spline interpolation are unsupported.
