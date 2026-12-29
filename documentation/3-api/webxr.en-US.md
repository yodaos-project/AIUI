# Spatial mode (WebXR)
<!-- aiui-stability: module=1 -->

WebXR places a Page's models, text, and panels in space so users can see them from different angles as they turn their heads. Switching modes preserves page data, scroll position, and [model](/AIUI/components/model) playback.

## Enter and exit spatial mode

Start with the layout on an ordinary page. Add entry and exit controls to its WXML:

```xml
<button ink:if="{{!inSpace}}" bindtap="enterSpace">Enter spatial mode</button>
<button ink:else bindtap="exitSpace">Exit spatial mode</button>
<text ink:if="{{xrError}}">{{xrError}}</text>
```

Request a session in the page script and attach the page layer as `baseLayer`:

```javascript
export default {
  data: { inSpace: false, xrError: '' },

  async enterSpace() {
    if (this.xrSession || this.enteringSpace) return;
    this.enteringSpace = true;
    this.setData({ xrError: '' });
    try {
      const session = await navigator.xr.requestSession('immersive-ar');
      if (!this.enteringSpace) return session.end();
      this.xrSession = session;
      session.addEventListener('end', () => {
        if (this.xrSession !== session) return;
        this.xrSession = null;
        this.setData({ inSpace: false });
      });
      const layer = await session.requestPageLayer();
      if (this.xrSession !== session) return;
      session.updateRenderState({ baseLayer: layer });
      this.setData({ inSpace: true });
    } catch (error) {
      await this.xrSession?.end();
      if (this.enteringSpace) this.setData({ xrError: error.message });
    } finally {
      this.enteringSpace = false;
    }
  },

  exitSpace() {
    return this.xrSession?.end();
  },

  onUnload() {
    this.enteringSpace = false;
    const active = this.xrSession;
    this.xrSession = null;
    return active?.end();
  },
};
```

Start an immersive session from the user's tap or confirmation action. Ending the session, using system Back, or leaving the Page ends spatial presentation. If the request fails, keep the ordinary page visible and show the error.

## Arrange depth and pin controls

Set `inset-back: 16px` on a positioned panel to move it toward the user. When surfaces overlap, taps reach the visible surface. To keep an Exit button in view, put it in a container with an ID and use that container as the overlay:

```javascript
const session = await navigator.xr.requestSession('immersive-ar', {
  requiredFeatures: ['dom-overlay'],
  domOverlay: { root: this.querySelector('#spatial-controls') },
});
```

Use `pointer-events: none` on a full-size overlay and `pointer-events: auto` on its buttons so gestures in the empty area reach the spatial content.

## Choose presentation and handle input

`immersive-ar` uses the system field of view. To set the vertical field of view, use `requestSession('inline')`, create a layer with `requestPageLayer()`, and pass `inlineVerticalFieldOfView` in radians to `updateRenderState()`. Convert degrees with `degrees * Math.PI / 180`.

To receive controller input in an XR session, request an `inline` session with the `rokid-ring` feature. Read `session.inputSources`, refresh the input list on `inputsourceschange`, and listen for `select` to handle a completed selection. See [Page events](/AIUI/framework/open-agent-format-page-events) for ordinary gestures.

## API Reference

### `navigator.xr`

#### `isSessionSupported(mode)`

Returns `Promise<boolean>` for `'inline'` or `'immersive-ar'`. Inline sessions can receive input. Spatial display starts after the page layer is attached.

#### `requestSession(mode, options?)`

Returns a `Promise<XRSession>`. Use `requiredFeatures` and `optionalFeatures` to request features. For `domOverlay: { root }`, pass a mounted element from the current Page.

Immersive entry and a new inline page layer require a user action. `SecurityError` means the action was missing. `NotAllowedError` means the request was denied. `NotSupportedError` means the requested mode, required feature, or presentation is unavailable.

### `XRSession`

#### `requestPageLayer()`

Returns a `Promise<XRPageLayer>` for a layer owned by the session. An inline session requests spatial presentation permission separately.

#### `updateRenderState(options)`

Attach the layer with `baseLayer`. Set it to `null` to return to a flat view and keep the session. An inline session also accepts `inlineVerticalFieldOfView` in radians, clamped to 1°–179°.

#### `end()` and the `end` event

`end()` returns `Promise<void>`, ends the session, and restores ordinary page presentation. Listen for `end` to update the interface when system Back ends the session.

#### `inputSources` and `inputsourceschange`

`inputSources` is an iterable, indexable list of authorized input sources. `inputsourceschange` reports `added` and `removed` sources. Use each object as its controller identity. Reconnecting creates a new object.

#### `selectstart`, `select`, and `selectend` events

Report the start, completion, and end of a selection. `inputSource` identifies the source. A cancelled action can end without a completed selection.

#### `domOverlayState`

Describes the active overlay, or returns `null` when it is disabled. See `enabledFeatures` for the granted features.

#### `renderState`

Returns the current rendering configuration. In full-screen immersive mode, `inkViewportEdgeFadeWidth` reports the width of the edge fade, which defaults to 32 physical pixels. Set it to zero with `updateRenderState({ inkViewportEdgeFadeWidth: 0 })` to disable the fade.

#### `inkDirectionTo(element)`

Gives the approximate direction to an offscreen element as `left`, `right`, `up`, `down`, or `behind`. Returns `null` for visible or overlay content, or when no spatial session is active.

#### `requestReferenceSpace(type)`

Returns `Promise<XRReferenceSpace>`. Sessions support `viewer`, and immersive sessions also support `local`. The runtime handles page rendering and head tracking. Scripts have no tracked-pose or XR animation-frame access.

### `XRInputSource`

#### `handedness`

Reports `'left'`, `'right'`, or `'none'`. Use the source object to distinguish controllers with the same handedness.

#### `gamepad`

Provides the source's button and axis state when it exposes gamepad input, otherwise `null`.

#### `targetRayMode` and `targetRaySpace`

The mode is `'gaze'`. The space identifies the source's gaze space. The runtime handles pose tracking for Page rendering.

#### `gripSpace`, `hand`, and `profiles`

The current controller sources expose `null` for `gripSpace` and `hand`, and an empty list for `profiles`.
