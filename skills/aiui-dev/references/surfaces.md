# Dialogs, 3D Models and Spatial Sessions

## Dialogs

Bind `open` to a boolean. Backdrop and built-in close controls emit `dismiss`. In that handler set the boolean to false with `setData()`. Wire your own close action to the same handler.

```xml
<modal open="{{visible}}" binddismiss="hide">
  <text>Saved</text>
  <button bindtap="hide">Close</button>
</modal>
```

## Models and primitives

For an ordinary Page, bundle a glTF 2.0 `.glb` or a self-contained `.gltf` with embedded meshes and textures. Supply a fallback child and match the animation clip name exactly.

```xml
<model src="/assets/guide.glb" width="200" height="160"
  animation-name="Idle" autoplay loop>
  <text>Preview unavailable</text>
</model>
```

Use `<box>`, `<sphere>`, `<plane>`, `<line>` or `<point>` for simpler geometry. For a box set `geometry-width`, `geometry-height` and `geometry-depth` separately from display width and height. Set `stagemode="orbit"` for drag rotation. Use `color` for the base color and `-ink-mesh-transform` for orientation and animation. Configure shared lighting on `:root` with `-ink-scene-light-ambient-intensity`, `-ink-scene-light-hemisphere-intensity` and `-ink-scene-light-directional-intensity` (0–16, zero disables the light).

## Spatial sessions

Request entry from a user action. Keep the ordinary Page usable on denial or unsupported devices. Avoid duplicate requests and guard pending work if the Page unloads.

1. Await `navigator.xr.requestSession('immersive-ar')`. Keep the session and listen for `end` to clear state, including system Back.
2. Await `session.requestPageLayer()` and attach with `session.updateRenderState({ baseLayer: layer })`. End the session if attachment fails.
3. Use `inset-back` on positioned panels for depth. Larger values move closer. Use `dom-overlay` for controls fixed in view.
4. On exit or unload call `session.end()`. Release a session that resolves after unload too.

For controller input request `inline` with the `rokid-ring` feature. Inspect `inputSources` and listen for `inputsourceschange` and `select`. Ordinary Pages can handle gestures through `onRingEvent`. Test input and placement on the intended display.
