# Spatial mode on a Page

For AIUI 0.22 targets, start with the ordinary Page and its existing state. Keep an exit control reachable. See the [minimal Page](../../assets/spatial-page.ink).

- Check `navigator.xr` availability. `isSessionSupported(mode)` reports support, without granting permission. Request `immersive-ar` from a user action for the system field of view. To control the vertical field of view use `inline` and supply `inlineVerticalFieldOfView` in radians.
- Acquiring a session alone leaves the Page flat. Await `session.requestPageLayer()` and pass that session's layer to `session.updateRenderState({ baseLayer: layer })`. A new inline layer requires user activation and can require separate permission.
- Passing `baseLayer: null` detaches the layer and keeps the session. Use `await session.end()` to release it. Listen for `end` so system Back also resets the UI. Discard stale async results after unload.
- Handle missing activation (`SecurityError`), denied permission (`NotAllowedError`) and unsupported features (`NotSupportedError`). End a partially initialized session before retrying.
- Test the flat fallback, double taps and Back. Verify depth, field of view and input on supported hardware.
