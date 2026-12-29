# v0.22.0

AIUI 0.22 adds 3D models, primitive geometry, spatial mode, and **Rokid Ring gestures**. With Rokid Ring, users can scroll a page or confirm a selection with small finger movements. Agents can also show what's playing. This release improves template reuse, event stream reconnection, and playback of packaged media fragments, and expands WXSS selectors, gradients, filters, and media queries.

## Display and animate 3D models on a page

Use `<model>` to show 3D content on an ordinary page, such as a walking fox on a tour page. Bundle a glTF 2.0 file containing the mesh and textures. This example loads `assets/fox.glb` and loops the clip named `Walk`:

```xml
<model src="/assets/fox.glb" width="240" height="160"
  animation-name="Walk" autoplay loop>
  <text>Model unavailable</text>
</model>
```

Set `animation-name` to a clip name from the model file. Bind it to page data to let users switch clips. The model fits inside the component's display area, and the child text appears if the model fails to load. You can also use a `.gltf` file with its mesh and textures embedded.

See [3D models](/AIUI/components/model) for animation and export options.

## Move the same page into spatial mode (XR)

Spatial mode places the page's models, text, and panels together in space. When users turn their heads, content fixed in space changes with their viewing angle. The page keeps its data, scroll position, and model playback state when switching modes.

Bind the Page methods below to controls that enter and exit immersive spatial mode:

```javascript
export default {
  async enterSpace() {
    if (this.xrSession) return;
    const session = await navigator.xr.requestSession('immersive-ar');
    this.xrSession = session;
    session.addEventListener('end', () => {
      this.xrSession = null;
    });
    try {
      const layer = await session.requestPageLayer();
      session.updateRenderState({ baseLayer: layer });
    } catch (error) {
      await session.end();
      throw error;
    }
  },
  exitSpace() {
    return this.xrSession?.end();
  },
};
```

Spatial presentation begins when the page layer is attached. Calling `exitSpace()`, using the system Back action, or leaving the page returns the view to its ordinary flat layout. If the page cannot enter spatial mode, you can show a message in the current view.

- **Choose the field of view.** `immersive-ar` uses the system field of view. To set your own vertical field of view, attach a page layer in an `inline` session and set `inlineVerticalFieldOfView`.
- **Arrange depth and keep controls in view.** Use `inset-back` to adjust the depth of a positioned panel. Larger values bring it closer to the user. Models and panels can cover one another in space, and taps reach the visible content. Use `dom-overlay` to keep controls such as Exit fixed in view as the user turns their head.
- **Handle controller input.** An XR session with controller access can read its input sources from `inputSources` and listen for actions such as `select`.

See [Spatial mode](/AIUI/api/webxr) for the API reference.

## Control an ordinary page with Rokid Ring

Put on Rokid Ring and connect it to your Rokid glasses. Small finger movements let you control the glasses without touching the surface of the ring. A foreground page that has focus and accepts input can receive **seven kinds of gestures** through `onRingEvent`. Use `event.code` to distinguish a swipe (`Swipe`), tap (`Tap`), double tap (`DoubleTap`), finger snap (`Snap`), fist (`Fist`), pinch (`Pinch`), or circle gesture (`DrawCircle`).

For example, add `<text ink:if="{{showTip}}">Show your ticket</text>` to a tour page. In the Page's default export, handle the `Tap` gesture to show or hide the reminder.

```javascript
export default {
  data: { showTip: false },
  onRingEvent(event) {
    if (
      event.type !== 'keyup' ||
      event.code !== 'Tap'
    ) return;

    event.preventDefault();
    this.setData({
      showTip:
        !this.data.showTip
    });
  }
};
```

The `event.type` field identifies the phase, `keydown` or `keyup`. The example handles only `keyup` so the reminder toggles once per gesture. Calling `event.preventDefault()` synchronously cancels the default action for that gesture. See [Rokid Ring gestures in Page events](../1-framework/open-agent-format/page-events.en-US.md#rokid-ring).

## Show what's playing with MediaSessionAccess

Use `MediaSessionAccess` to read the title, artist, album, and playback state of Bluetooth audio. For example, a page can display the current track and show whether it is playing or paused.

This example declares `MEDIA_CONTENT_CONTROL` in the `permissions` array of `app.json`. Call `readNowPlaying()` when the user taps **Show current track** in the foreground. The function requests access with `navigator.requestMediaSessionAccess()`. If the request succeeds, it reads the playback information once and releases the handle.

```javascript
async function readNowPlaying() {
  const access = await navigator.requestMediaSessionAccess();
  try {
    const snapshot = await access.getActiveSession();
    return snapshot;
  } finally {
    access.close();
  }
}
```

`getActiveSession()` returns `null` when there is no media session to read. To refresh the page when the track changes or playback pauses, keep the access handle and read the playback information again on each `change` event. Call `close()` when leaving the page.

See [System playback info](/AIUI/api/media-system-media-session) for permission states, error handling, and the full example.

## Reuse an interface fragment across pages

When a list page and a detail page both need a status badge, use a named WXML template to define it once. Create `templates/status.wxml` at the application root:

```xml
<template name="statusBadge">
  <text>{{label}}</text>
</template>
```

Import the template at the top level of the page's WXML file and pass in the page's `statusText` value:

```xml
<import src="/templates/status.wxml" />
<template is="statusBadge" data="{{label: statusText}}" />
```

If `statusText` is “Completed,” the page displays “Completed.” Another page can use the same template with a different label. Use a [custom component](/AIUI/framework/open-agent-format-custom-components) when part of the interface needs to handle its own clicks or keep its own state.

## Fit images and video to a consistent shape

When portrait and landscape images appear together, use a fixed aspect ratio for the thumbnails. This style gives each image a 16:9 frame, scales the image without stretching it, and crops any part outside the frame:

```css
.thumbnail {
  width: 240px;
  height: auto;
  aspect-ratio: 16 / 9;
  object-fit: cover;
}
```

Use `object-position` to align an image or video within its frame. For example, align an image to the top edge to keep that part visible. Use `overflow-wrap: break-word` to wrap a long link that would otherwise overflow a card.

To change the image itself, use `createImageProcessor()` to combine cropping, rotation, resizing, and grayscale conversion. Calling `toImageBitmap()` runs the operations. Use `createImageBlob()` to encode the result as an image file for saving or uploading. See [Canvas](/AIUI/api/canvas).

## Keep receiving progress updates after a disconnect

If a server pushes task updates, receive them with `EventSource`. The connection retries automatically after a brief interruption. This page shows a message while reconnecting and closes the connection when the user leaves:

```javascript
export default {
  onLoad() {
    this.stream = new EventSource('https://api.example.com/tasks/progress');
    this.stream.onmessage = ({ data }) => this.setData({ progress: data });
    this.stream.onerror = () => {
      if (this.stream.readyState === EventSource.CONNECTING) {
        this.setData({ progress: 'Reconnecting…' });
      }
    };
  },
  onUnload() {
    this.stream?.close();
  },
};
```

Replace the example URL with your progress endpoint and display `progress` on the page. If the server assigned event IDs, the reconnect request sends `Last-Event-ID` so the server knows where to resume. For cross-origin Web connections, the server needs to allow that request header. Apps using `wx.createEventSource()` handle reconnection themselves. See [EventSource](/AIUI/api/network-event-source).

## Build a scene with 3D primitives

Use `<box>`, `<plane>`, `<sphere>`, `<line>`, and `<point>` to build a simple 3D scene on a page. Adjust the geometry with `geometry-width`, `geometry-height`, and `geometry-depth`, control subdivisions with `width-segments` and its siblings, and let users drag to orbit the view with `stagemode="orbit"`:

```xml
<box width="160" height="160" geometry-width="1.4" geometry-height="0.8"
  geometry-depth="0.6" stagemode="orbit" style="color: #408cff">
  <text>Preview unavailable</text>
</box>
```

The component shows its child nodes when the geometry cannot render. Use CSS `color` for the base color, and `-ink-mesh-transform` to set the initial orientation or animate a rotation.

Configure the scene lighting in WXSS. Set `-ink-scene-light-ambient-intensity`, `-ink-scene-light-sky-color`, `-ink-scene-light-ground-color`, `-ink-scene-light-hemisphere-intensity`, `-ink-scene-light-direction`, `-ink-scene-light-directional-color`, and `-ink-scene-light-directional-intensity` on `:root` to combine ambient, hemisphere, and directional lights. Intensities range from `0` to `16`, and `0` turns that light off. A spatial Page, its glTF models, and its primitives all share these lights.

See [Box](/AIUI/components/box), [Sphere](/AIUI/components/sphere), [Plane](/AIUI/components/plane), [Line](/AIUI/components/line), and [Point](/AIUI/components/point) for the attributes, and [Properties](../1-framework/wxss/property.en-US.md) and [Animation and transforms](../1-framework/wxss/animation.en-US.md) for lighting and mesh animation.

## Match elements with relational selectors

`:has()` matches an element by a descendant condition, so `.card:has(.active)` matches a card that contains `.active`. The argument can start with a combinator: `:has(> .open)` matches a direct child, `:has(+ .next)` matches the immediately following sibling, and `:has(~ .later)` matches any later sibling.

```css
.card:has(> .open) {
  border-color: #40ff5e;
}
.item + .item {
  margin-top: 8px;
}
```

The adjacent sibling combinator `+` reaches only the next element sibling, while the subsequent sibling combinator `~` reaches every following sibling. Filtered forms such as `:nth-child(2n of .active, [data-pinned])` count only the siblings that match. `:first-of-type`, `:last-of-type`, `:nth-of-type()`, and `:nth-last-of-type()` count by tag name, and `:focus-within` matches a focused element and its ancestors.

When the element structure changes, only the affected `:has()` rules are re-matched. See [Selectors](../1-framework/wxss/selector.en-US.md) and [Pseudo-classes](../1-framework/wxss/pseudo-class.en-US.md).

## Detect feature support in styles

Use `CSS.supports()` to check whether AIUI supports a WXSS property value or selector. WXSS `@supports` rules use the same checks.

```javascript
if (CSS.supports('display', 'grid')) {
  this.setData({ useGrid: true });
}
```

```css
@supports (display: grid) {
  .layout { display: grid; }
}
```

The single-argument form checks a declaration condition or a `selector()` query, and you can combine conditions with `not`, `and`, `or`, and parentheses. `CSS` and `window.CSS` are the same object. See [Window](/AIUI/api/window).

## Enrich pages with gradients, filters, and layered backgrounds

A gradient stop can take two positions, so `red 0% 40%` holds red between them, and two colors that share a position form a hard edge. A radial gradient can set its center with `at` and give an explicit circle or ellipse radius.

```css
.stripes {
  background-image: linear-gradient(to right, red 0% 40%, blue 40% 100%);
}
.spotlight {
  mask-image: radial-gradient(ellipse 40% 24px at 60% 50%, white 0% 60%, transparent 100%);
}
```

`filter` supports `grayscale()`, `saturate()`, `sepia()`, `hue-rotate()`, `invert()`, `opacity()`, `contrast()`, `brightness()`, and `blur()`, and applies multiple filters in declaration order.

`background` accepts comma-separated layers with the topmost layer first, and a `/` places the size right after the position. Position values accept an edge keyword with an offset, such as `right 10px bottom 5px`. See [Properties](../1-framework/wxss/property.en-US.md) and [Functions](../1-framework/wxss/function.en-US.md).

## Performance and experience

- **More stable spatial content when turning.** In full-screen spatial mode, the rendered frame is corrected with a more recent head orientation before it is displayed. This reduces how far the image lags behind the user's movement.
- **Long lists and thumbnails.** Scrolling does less work per frame. Web pages reuse text layouts and skip offscreen lines. Thumbnail decoding uses less memory.
- **Earlier playback for fragmented media.** An AIX app packaged for 0.22 with a complete first playback fragment can play that fragment from the package and download the rest as needed. Packaging can also keep the full media file embedded.
- **Playback and recording.** Audio keeps its volume setting when the source changes, and recording tolerates brief processing stalls.
- **WebAssembly.** Less memory copying between WebAssembly and JavaScript. See [WebAssembly](/AIUI/api/webassembly).
- **Remote audio starts sooner.** Remote MP3 files are prefetched, so an indexed seek does not have to read from the beginning.
- **Style updates recompute only what changed.** Relational selectors invalidate styles along the combinator direction, so a structural change no longer rematches the whole component tree.
- **Cheaper A2UI streaming input.** The same JSONL chunk is compacted once, which keeps long streaming updates smoother.
- **Per-agent execution.** Each agent runs in its own execution environment, the Pages and Agent Workers of one Agent share a single OPFS file tree, and DevTools can observe the running state across processes.

## More improvements

- **Confirmation dialogs.** Use `<modal>` to show a dialog over the current page, such as a prompt to confirm deletion. A2UI dialogs also use a translucent backdrop.
- **Request timeouts and cancellation.** Use `AbortSignal.timeout()` to set a deadline, `AbortSignal.any()` to combine cancellation conditions, or `AbortSignal.abort()` to create an already aborted signal. `FormData` preserves the `File` objects passed to it and reads entries as you iterate. See [HTTPS](/AIUI/api/network-https).
- **WebSocket sends and close events.** WebSocket accepts typed array and `DataView` slices directly. Close events report the code, reason, and whether the connection closed cleanly. See [WebSocket](../3-api/network/websocket.en-US.md).
- **Open Services initialization errors.** When fetching the service manifest or headers fails, awaiting `createOpenAPI()` throws an `OpenServiceError` with a numeric `code`. Check `error.name` and `error.code` in existing handlers, and use `error.message` for display. See [Open Services](/AIUI/api/open-services).
- **Media APIs.** Import a bundled `.mp4` as a `Blob`. `wx.speech.startRecognition()` returns `undefined` and delivers results to the `success` callback.
- **Styles and components.** Added letter spacing, the `font` shorthand, font-size keywords, `hwb()` colors, and animation pause control. WXSS supports selectors such as `:is()`, `:where()`, `:nth-last-child()`, and attribute comparisons, plus comma-separated and viewport aspect-ratio media queries, `place-items`, and `place-self`. Fixed selector specificity, named slots, switch styling, and the formatting of pie chart labels outside the slices.
- **Canvas and page interactions.** Invalid `setLineDash()` input leaves the existing dash pattern in place. Drawing calls after Canvas removal are handled safely. Event handlers keep their owning page context, and routing treats an empty query the same as an omitted query.
- **Scripting and debugging.** Use `Entity.matches()` and `Entity.closest()` to match and find page elements. Added `CustomEvent`, mutable `DOMRect`, and `console.assert()`. Timers can pass arguments to callbacks, and `URLSearchParams.size` gives the number of parameters. Base64 handling and reporting of unhandled promise rejections also improved. Use `PerformanceObserver` to collect timing marks and measurements.
- **Shorthands and values.** Added the `flex-flow`, `grid`, and `grid-template` shorthands, `thin`, `medium`, and `thick` for `outline-width`, two-value `overflow` for the x and y axes, and case-insensitive property names.
- **Media queries and CSS math.** Added `width`, `height`, and `resolution` viewport conditions with range syntax such as `(400px < width <= 800px)`, `and`, `or`, and `not` in `@media`, plus `min()`, `max()`, and `clamp()` in styles, and multiplication, division, and nesting in `calc()`.
- **Colors and units.** Space-separated `rgb()` and `hsl()` accept slash alpha, HSL saturation and lightness accept numbers or percentages, the `Q` absolute unit was added, and `opacity` accepts percentages.
- **Animatable properties.** `min-width`, `max-width`, `gap`, `flex`, `grid`, `outline`, `box-shadow`, `filter`, and `clip-path` now interpolate.
- **Easing and geometry.** The `linear()` easing function describes multi-segment animations, and scripts can use `DOMPoint` and `DOMQuad` to compute transformed points and quadrilateral bounds. See [Window](/AIUI/api/window).
- **Queries and events.** `querySelector()` and `querySelectorAll()` accept `:scope` to refer to the current query root, `CustomEvent` gained `initCustomEvent()`, and `CloseEvent` can be constructed directly.
- **A2UI data model.** `updateDataModel` deletes a field when `value` is omitted and keeps an explicit `null`. See [A2UI](/AIUI/components/a2ui).
- **More robust style parsing.** Parsing continues past an unknown at-rule, and the `place-content` shorthand sets alignment on both axes.
- **Models and preview.** `<model>` also renders inline in an ordinary page, and the live camera preview works again.

# v0.21.0

AIUI 0.21 lets agents look up a readable address from coordinates, open system navigation, and play video in AI-generated interfaces. This update also adds image processing, barcode detection, and networking capabilities, while improving performance for complex interfaces, drawing, recording, and data storage.

## Look Up an Address from Coordinates

When you have coordinates, use `Geocoder` to find a city or street address. For example, an agent can show the address for coordinates supplied by a user:

```javascript
const geocoder = new Geocoder({ level: 'city', acceptLanguages: ['en-US'] });

try {
  const address = await geocoder.getFromLocation(30.2741, 120.1551);
  console.log(address?.formattedAddress ?? 'No address found');
} catch (error) {
  console.error('Address lookup failed:', error.message);
}
```

Coordinates use WGS-84; the numbers in the example are latitude and longitude, respectively. Looking up supplied coordinates does not require device location permission. Address lookup may be unavailable in some environments, and returns `null` when no match is found. See [Geocoder](../3-api/geo-data/geocoder.en-US.md) for more options.

## Open Navigation for the User

An agent can accept a destination address and open walking directions. For example, when a user asks how to reach a place, check availability before starting navigation:

```javascript
try {
  const capabilities = await navigator.maps.getCapabilities();
  if (capabilities.supported && capabilities.travelModes.includes('walking')) {
    const session = await navigator.maps.navigate({
      destination: { type: 'address', address: 'West Lake Scenic Area, Hangzhou, Zhejiang, China' },
      travelMode: 'walking',
    });
    session.finished.then((result) => console.log('Navigation ended:', result.reason));
  } else {
    console.log('Walking navigation is unavailable on this device');
  }
} catch (error) {
  console.error('Could not start navigation:', error.message);
}
```

Navigation availability and travel modes vary by device and environment. After starting, you can change the destination, switch travel modes, or end navigation. See [System Navigation](/AIUI/api/geo-data-maps).

## Play Video in AI-Generated Interfaces

A2UI creates interfaces from structured instructions. Generated content can now include video, such as an animated weather clip in a weather card. Add this component to `updateComponents.components` and place the video in the application's `assets` directory:

```json
{
  "id": "weather-video",
  "component": "Video",
  "props": {
    "src": "/assets/weather.mp4",
    "width": 160,
    "height": 90,
    "objectFit": "contain",
    "autoplay": true,
    "loop": true,
    "muted": true
  }
}
```

An H.264 MP4 is recommended; playback depends on device capability. A2UI dialogs also support custom titles, panel appearance, and close-button appearance. See [A2UI](/AIUI/components/a2ui) for complete usage.

## Resize Images and Mark Barcode Locations

Use `createImageBitmap()` to resize an image when preparing an avatar or thumbnail. This example resizes a bundled image to 80 pixels wide while keeping its proportions:

```javascript
const response = await fetch('/assets/photo.png');
const photo = await response.blob();
const bitmap = await createImageBitmap(photo, { resizeWidth: 80 });
const canvas = new Canvas(bitmap.width, bitmap.height);
canvas.getContext('2d').drawImage(bitmap, 0, 0);
bitmap.close();
```

You can also crop before resizing; see [Canvas](/AIUI/api/canvas). When detecting a QR code or barcode, `BarcodeDetector` now returns a bounding box and four corners, making it easier to mark the detected position on the image. See [Barcode Detection](/AIUI/api/device-barcode).

## Accelerate Repeated Computation

Use the `@offload` decorator on a public TypeScript class method to accelerate eligible numeric loops and Canvas drawing. This static method adds up samples above a threshold.

```typescript
import { offload } from 'ink:compiler';

export class SampleStats {
  @offload
  static sumAbove(values: Float64Array, threshold: number): number {
    let total = 0;
    for (let i = 0; i < values.length; i++) {
      if (values[i] > threshold) total += values[i];
    }
    return total;
  }
}

console.log(SampleStats.sumAbove(new Float64Array([1, 3, 5]), 2)); // 8
```

When a call cannot be accelerated, it runs the original JavaScript by default. See [JavaScript](../0-guide/runtime/js.en-US.md) for both forms and more examples.

## Update a Single-File Interface Incrementally

A single-file interface loaded with incremental update support can show a placeholder, then update a named region when content arrives while keeping the rest of the Page state. For example, reserve `result` in the Page and provide a matching update snippet later:

```html
<script setup>export default {};</script>
<page><view><?marker name="result"></view></page>

<template for="result">
  <text>The result has arrived</text>
</template>
```

This requires a single-file input method that supports region updates. Continue to use `setData()` for ordinary Page data changes. See [Templates and Single-File Region Updates](/AIUI/framework/wxml-template).

## Performance and Experience

- **Faster updates on large pages**: In a test with a large amount of hidden content, data update processing took nearly **90%** less time, helping complex pages respond sooner to content changes.
- **Faster repeated local reads**: In a test that repeatedly read saved data, read time fell by approximately **99%**.
- **Faster consecutive local saves**: In a test with consecutive data writes, write-call time fell by approximately **90%**.

These benchmark results apply to specific scenarios. Actual results vary by device and application. The save test measures write calls and excludes the time to flush the saved data afterward.

## More Improvements

- **Easier request and response processing**: `Request` and `Response` add `bytes()`, `formData()`, and `textStream()` to read bytes, forms, or text chunks, and support creating JSON, redirect, and error responses. See [HTTPS](/AIUI/api/network-https).
- **Manage headers**: `Headers` supports reading, changing, and iterating headers. Use `get()` to read a value; see [HTTPS](/AIUI/api/network-https).
- **Recover after network changes**: Observe changes in connection route and handle reconnection after interrupted requests or long-lived connections. See [Events](/AIUI/framework/open-agent-format-page-events).
- **More accurate exit results**: `wx.exitMiniProgram()` calls success or failure callbacks according to the exit result. See [Compatible APIs](/AIUI/api/weixin-compatible-apis).
- **Cancellation callbacks**: Cancelling a pending `wx.request()` calls `fail` and `complete`, helping the interface handle cancellation.
- **Easier script error reporting**: App `onError` receives uncaught synchronous script errors. Handle Promise rejections and API failures separately; see [App](/AIUI/api/framework-app).
- **WOFF2 fonts**: Use WOFF2 custom fonts with `@font-face`.
- **More reliable interactions**: Improved conditional display, custom component lifecycle, page updates, and taps on visible overflowing content.

# v0.20.0

AIUI 0.20.0 makes it easier for agents to access the media library, check permission states, reuse computation modules, and adapt their interfaces. This release also improves the reliability of networking, animations, and page interactions.

## Access the System Media Library

Agents can use `navigator.mediaLibrary` to browse and read images and audio in the system media library, and save new image or audio assets. For example, after declaring `READ_MEDIA_IMAGES`, request authorization and list recent images:

```javascript
const library = navigator.mediaLibrary;
const status = await library.requestAuthorization('read', 'image');
if (status === 'granted' || status === 'limited') {
  const page = await library.list({ mediaType: 'image', limit: 20 });
  console.log(page.items, page.nextCursor);
}
```

Declare the required image or audio read and create permissions separately in `app.json` and obtain system authorization. Saving only creates new assets and does not overwrite existing ones. Audio media library operations are unavailable on iOS. See [Media Library](/AIUI/api/media-media-library) for complete usage and platform limits.

## Give Clear Feedback About Permissions

For example, before a user starts a voice feature, an agent can check microphone permission and show a message if access was denied. It can also check camera or location permission and update the interface when permission changes. A query does not open an authorization dialog or start recording, capture, or location access.

```javascript
const microphone = await navigator.permissions.query({ name: 'microphone' });
console.log(microphone.state); // 'granted', 'denied', or 'prompt'
microphone.addEventListener('change', () => {
  console.log('Microphone permission:', microphone.state);
});
```

`granted` means allowed, `denied` means refused, and `prompt` means the user has not decided. To use the microphone, call `getUserMedia()`, handle authorization failure, and declare `RECORD_AUDIO` in `app.json`. Camera and location access also require their own declarations and API calls. See [Permission State](/AIUI/api/permissions).

## Reuse WebAssembly Computational Modules

WebAssembly, or Wasm, is a format for computation modules that an application can load. An agent can put existing computation logic in a Wasm module and call it from JavaScript, for example to process sensor data. This release expands module reuse, JavaScript function imports, and Memory, Table, and Global resources. Native and Web environments use the same supported API subset.

Place a `math.wasm` module exporting `add` in `assets/`, then load and reuse it from `app.js`:

```javascript
import math from './assets/math.wasm';

const { module, instance } = await WebAssembly.instantiate(math);
console.log(instance.exports.add(13, 29)); // 42

const another = await WebAssembly.instantiate(module);
console.log(another.exports.add(1, 2)); // 3
```

This release also supports synchronous Module/Instance construction, `i64` BigInt, and `compileStreaming()` / `instantiateStreaming()` for valid `application/wasm` network responses. See [WebAssembly](/AIUI/api/webassembly) for build instructions, resource quotas, and supported features.

## Adapt the Interface to Its Content

### Give Images a Consistent Color

Navigation and status icons on a page can share a consistent color. The new `tint-color` attribute colors SVG and raster images while preserving transparent regions.

```xml
<image
  src="/assets/plane.svg"
  tint-color="#adadad"
  mode="aspectFit"
/>
```

A2UI images also support `tintColor` and `contain`, `cover`, or `fill` for `fit`; explicit `mode` takes precedence. The `--image-svg-tint` theme color overrides explicit SVG tint. See [Image](/AIUI/components/image) and [A2UI](/AIUI/components/a2ui).

### Adjust the Status Bar for a Page Task

When displaying a long text, request a hidden status bar to leave more room for the content, then restore the default preference when reading ends. Returned state distinguishes the request from actual visibility so the interface can adapt when control is unavailable.

```javascript
export default {
  async enterReading() {
    const state = await this.setPreferredStatusBarVisibility('hidden');
    console.log(state.supported, state.visible);
  },
  async leaveReading() {
    await this.resetPreferredStatusBarVisibility();
  },
};
```

Only the focused foreground `_blank` page can use this capability. A successfully processed preference does not guarantee matching visibility. See [Page](/AIUI/api/framework-page) for state queries and change notifications.

## Everyday Improvements

- **More Reliable Networking**: During repeated requests or live messages, canceled requests release their resources. Fixed exhausted request slots, queue timeout accounting, and WebSocket reads blocked by writes.
- **Animation Continues Across Content Updates**: When page text changes, GIFs retain playback position and loop count and hold their final frame after finite loops. A2UI updates reuse same-type images to reduce reloads.
- **Easier Resource and Request Handling**: GET/HEAD Fetch requests can read package-root paths and package-scoped `file:///` URLs. New `Request.text()`, `json()`, `arrayBuffer()`, and `blob()` readers help inspect and convert request bodies. See [HTTPS](/AIUI/api/network-https).
- **More Consistent Complex Interfaces**: Fixed solid backgrounds, gradients, text clipping, A2UI Text/Button font sizes, and custom-component property initialization.
- **More Accurate Activation**: Pointer and navigation input share completed `tap` behavior. Drags, scrolling, cancellations, and non-primary gestures do not activate controls. Window dimensions remain live and read-only.

## When Upgrading

- **Split Long Synchronous Work**: Each instance has a default 2,000 ms synchronous JavaScript budget. Exceeding it interrupts scripts and requests instance closure; asynchronous waiting after yielding control is excluded. Batch computations and yield the event loop. See [JavaScript](../0-guide/runtime/js.en-US.md).
- **Retain Listener Callbacks**: Events support `capture`, `once`, `passive`, and `AbortSignal`. Removal requires the original callback and matching capture value; omitting it no longer clears all listeners. See [Events](/AIUI/framework/open-agent-format-page-events).
- **Use the Module Reuse Entry Point**: `WebAssembly.validate()` and `compile()` no longer accept compiled Modules. Use `instantiate(module)`. Shared memory, threads, SIMD, memory64, and WASI remain unavailable.

# v0.19.0

AIUI 0.19.0 adds network state awareness, while expanding streaming data processing, cryptography, drawing, styles, and animation. It also improves data updates, resource loading, and memory use on complex pages, and fixes navigation, lifecycle, template, and core API behavior.

## Development Capabilities

- **Clearer Component Loading**: Missing components now report path errors directly instead of misleading default-export errors. Resource loading is unified, and nested component path resolution is more consistent. Directory entry references should explicitly include `index`.

## APIs, Networking, and Speech

- **More Complete Streams**: Added `tee()`, BYOB byte stream readers, `ReadableStream.from()`, and asynchronous iteration. Improved backpressure, cancellation, and error propagation in `pipeTo()` and `pipeThrough()` for processing response streams.
- **Streaming Text Encoding**: Added `TextEncoderStream` and `TextDecoderStream` for continuous encoding and decoding across chunks. `TextEncoder.encodeInto()` writes into a supplied buffer and reports how much input it read and how many bytes it wrote.

  ```js
  const response = await fetch('/api/answer');
  const textStream = response.body.pipeThrough(new TextDecoderStream());
  for await (const text of textStream) {
    console.log(text);
  }
  ```

- **Expanded Web Crypto**: Added SHA digests and HMAC key generation, import, export, signing, and verification, with more complete `CryptoKey` metadata, binary view handling, and errors.
- **Network Changes**: Added `navigator.onLine`, `navigator.connection`, and `online`, `offline`, and connection `change` events so applications can read connectivity state and update interfaces or retry requests when it changes.
- **Speech Synthesis Option Fixes**: Fixed default constructor options for `SpeechSynthesisUtterance`.
- **More Accurate Capability Queries**: `wx.canIUse()` checks the functions AIUI actually supports, including function paths such as `request`. Unknown paths, parameter options, and functions added by application code return `false`. A positive result does not guarantee device availability or permission.

## Media and Drawing

- **Audio Playback and Subtitle Fixes**: Fixed assignments to `currentTime` not updating actual playback and preserved subtitle cue object identity.
- **Export Canvas and Bitmaps**: Added `Canvas.convertToBlob()` and `createImageBlob()` to encode drawings or bitmaps as PNG or JPEG for uploading, sharing, or saving images.

  ```js
  const canvas = new Canvas(160, 80);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#2f80ed';
  ctx.fillRect(0, 0, 160, 80);

  const image = await canvas.convertToBlob({
    type: 'image/jpeg',
    quality: 0.9,
  });
  console.log(image.type, image.size);
  ```

- **More Consistent Canvas Drawing**: Improved complex text measurement and drawing, and fixed `roundRect()` radii on the Web. Drawing a closed `ImageBitmap` now reports an error.

## Interfaces and Animation

- **Expanded Layout and Styles**: Added `text-overflow: ellipsis` and `calc()` support in sizing and spacing, and fixed `!important` priority and independent border edge rendering.
- **Concurrent Animations and Lifecycle Events**: Elements can run multiple CSS animations at once and receive `animationstart`, `animationiteration`, `animationend`, and `animationcancel` events. Unrelated style changes preserve playback progress, with more accurate replacement, delay, and style restoration after animations finish.
- **Text-Triggered Particles**: Text changes can trigger retained particle animations, with expanded 2D `transform` and `transform-origin` behavior.
- **CSS Random Values (Experimental)**: Added `random()` with bounds, an optional step, and named keys for values such as size, opacity, and animation duration. Within an element, calls with the same key, range, and step can share a result. Random bases remain stable during style recalculation; each triggered animation replay has its own context, so new instances do not change existing ones. The current subset supports numbers, lengths, percentages, and times, without sharing keys across elements.

  ```css
  .particle {
    width: random(--size, 2px, 5px, 1px);
    height: random(--size, 2px, 5px, 1px);
    opacity: random(0.6, 1);
    animation-duration: random(800ms, 1200ms, 100ms);
  }
  ```

- **Component Display and Input Fixes**: Fixed image and Lottie attribute resolution in projected content and vertical bar chart value labels. Text control input events expose the complete value through `event.detail.value`.

## Performance and Stability

- **Faster Updates and Loading**: Cached parsed single-file components, component definitions, and scope data. Optimized selector matching, data binding, and partial recomposition to reduce repeated work on large pages and continuously updated text.
- **Lower Animation and Drawing Memory Costs**: Reused rendering and animation buffers, reduced per-frame allocations in images, Lottie, maps, and charts, and bounded Canvas command, path, and text cache storage.
- **More Reliable Templates and Callbacks**: Fixed array `length` bindings, loop scopes, conditional branches, `hidden` bindings, and queries for loop instances. Fixed `setData()` callback re-entry and stack overflows from messages containing circular references.
- **Networking and Core API Fixes**: Fixed TLS selection from URI schemes, empty compressed response bodies, empty IDs in streamed tool calls, timer delay conversion, and `localStorage` string coercion. Improved `null` results for unread sensor properties, GPX root validation, and barcode format name recognition.

## Compatibility Notes

- **Ready Runs After the First Frame**: Page `onReady()` and component ready callbacks run after their respective first frame is presented. Returning to an existing page does not fire ready again.
- **Navigation Callbacks Reflect Actual Outcomes**: `wx` router APIs call `success` after loading a page successfully, or `fail` when a target is missing, loading fails, or no previous page exists, followed by `complete`. `wx.exitMiniProgram()` accepts omitted options.
- **Recording Format Checks**: Call `MediaRecorder.isTypeSupported()` as a static method instead of through a recorder instance.
- **Speech Recognition Permission Changes**: Removed the separate `SPEECH_RECOGNITION` permission. Microphone capture still requires declaring `RECORD_AUDIO` in `app.json` and obtaining platform authorization.

# v0.18.0

AIUI 0.18.0 lets you build Widgets and background tasks, and adds more familiar Web APIs together with richer audio, speech, animation, scrolling, and drawing capabilities. Apps also stay smoother and more stable on complex pages and during long-running sessions.

## Development Capabilities

- **Widget Development**: You can declare `1x1` and `1x2` Widgets in `app.json` and build their interfaces with a `<widget>` block in an `.ink` file. Widgets can update displayed data, reuse existing components and styles, and run code when they are created, shown, hidden, or destroyed.

  ```json
  {
    "pages": ["pages/index/index"],
    "widgets": [
      { "path": "widgets/weather/index", "family": "1x2" }
    ]
  }
  ```

  ```html
  <script def>
  { "widget": { "family": "1x2" } }
  </script>

  <script setup>
  export default {
    data: { temperature: 24 },
    refresh() {
      this.setData({ temperature: this.data.temperature + 1 });
    },
  };
  </script>

  <widget>
    <view bindtap="refresh">
      <text>{{temperature}}°C</text>
    </view>
  </widget>
  ```

- **Background Tasks (Agent Workers)**: You can run a background script with an agent to share state across pages or Widgets, or to keep tasks such as Bluetooth services active. Configuration now uses `agentWorkers` instead of the old `workers` field.
- **More Consistent Imports**: The same module path now resolves consistently from apps, pages, and background tasks, avoiding imports that work from one entry but fail from another.
- **Faster Data Updates**: Large pages, lists, and Widgets process only the data that actually changed, reducing waiting and unnecessary rendering work.
- **Controllable Scrolling**: You can read a list's current position and content size, jump or scroll smoothly with `scrollTo()` and `scrollBy()`, and react while scrolling or when scrolling finishes.

  ```js
  const list = page.querySelector('#results');
  const result = await list.scrollTo({
    top: list.scrollHeight,
    behavior: 'smooth',
  });
  console.log(result.interrupted);
  ```

## APIs, Networking, and Speech

- **More Familiar Web APIs**: Apps can now create real-time connections, process data as it arrives, upload files and forms, work with URLs, generate secure random values, and measure how long an operation takes. Relevant APIs include `WebSocket`, Streams, `File`, `FormData`, `URL`, Web Crypto, and User Timing.

  ```js
  const attachment = new File(['AIUI 0.18'], 'release.txt', {
    type: 'text/plain',
  });
  const form = new FormData();
  form.append('attachment', attachment);

  await fetch('/api/releases', {
    method: 'POST',
    body: form,
  });
  ```

- **GEO & Location**: Apps can use `navigator.geolocation` to get the current position or receive ongoing location updates. `GPXDocument` can read, create, and export GPX route data for activity tracking, navigation, and route display. Add `GEOLOCATION` to `permissions` in `app.json` before accessing location.

  ```js
  navigator.geolocation.getCurrentPosition((position) => {
    const { latitude, longitude } = position.coords;
    console.log('Current position:', latitude, longitude);
  });

  const route = new GPXDocument();
  route.appendTrackPoint({ latitude: 30.2741, longitude: 120.1551 });
  route.appendTrackPoint({ latitude: 30.2792, longitude: 120.1618 });
  console.log(route.toString());
  ```

  See [Geolocation](/AIUI/api/geo-data-geolocation) and [GPXDocument](/AIUI/api/geo-data-gpx-document) for complete usage.

- **More Flexible Audio**: Web Audio can play or generate sounds, adjust volume, add filters, inspect waveforms and frequency data, and continuously play PCM audio data.

  ```js
  const context = new AudioContext();
  await context.resume();

  const oscillator = context.createOscillator();
  oscillator.frequency.value = 440;
  oscillator.connect(context.destination);
  oscillator.start();
  oscillator.stop(context.currentTime + 0.2);
  ```

- **Analyse Microphone Audio**: `AudioContext.createMediaStreamSource()` can connect a microphone to Web Audio for live volume animations, waveform displays, and sound-controlled interfaces. Add `RECORD_AUDIO` to `permissions` in `app.json` before using the microphone.

  ```js
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const context = new AudioContext();
  const microphone = context.createMediaStreamSource(stream);
  const analyser = context.createAnalyser();

  microphone.connect(analyser);
  await context.resume();

  const waveform = new Float32Array(analyser.fftSize);
  analyser.getFloatTimeDomainData(waveform);
  ```

  See [Audio Processing (Web Audio)](/AIUI/api/media-web-audio#analyse-microphone-input) for complete usage.

- **Continuous Audio Recognition**: Apps can write recorded or existing audio to `SpeechRecognitionSession` in parts, receive updated recognition text as it becomes available, and finish or cancel the task at any time. `segmentation` now accepts an options object; applications can use `silenceDurationMs` to configure how many milliseconds of continuous silence end a VAD segment, within the range reported by `vadSilenceDuration`. Spoken output can also be cancelled directly.

  ```js
  const recognition = new SpeechRecognitionSession({
    lang: 'zh-CN',
    interimResults: true,
  });
  recognition.onresult = (event) => {
    const result = event.results[event.resultIndex][0];
    console.log(result.transcript);
  };

  const recordedAudioBlob = await fetch('/assets/question.wav')
    .then((response) => response.blob());
  const writer = recognition.audio.getWriter();
  await writer.write(recordedAudioBlob);
  await writer.close();
  ```

- **Open a Widget**: Use `window.open()` to open a declared Widget. Opening another Page through this API is not currently supported.

  ```js
  window.open('widgets/weather?city=hangzhou', '_widget');
  ```

## Interfaces and Animation

- **More Lottie Animations Work Correctly**: `<lottie-view>` can now display more common shape, image, text, gradient, path, and mask animations.
- **Animate More Styles**: Size, spacing, color, opacity, position, rotation, and scale can now change smoothly with CSS transitions or `@keyframes`.

  ```css
  .card {
    opacity: 0.7;
    translate: 0 0;
    transition: translate 180ms ease-out, opacity 180ms ease-out;
  }

  .card:focus {
    opacity: 1;
    translate: 0 -4px;
  }
  ```

- **Improved Canvas and Images**: Apps can read and change image pixels, create reusable bitmaps, and draw text spacing and moved, rotated, or scaled paths more accurately.

  ```js
  const canvas = page.querySelector('#preview');
  const ctx = canvas.getContext('2d');
  const pixels = ctx.createImageData(64, 64);
  pixels.data.set([255, 0, 0, 255]);
  ctx.putImageData(pixels, 0, 0);

  const bitmap = await createImageBitmap(pixels);
  ctx.drawImage(bitmap, 80, 0);
  ```

- **Images and Canvas in Widgets**: Widgets can display images or draw custom icons, charts, and changing content.
- **Improved Chinese, Japanese, and Korean Text**: Text size and wrapping are more accurate when these languages appear in horizontal layouts.

## Performance and Stability

- **Responsive During Complex Work**: Interfaces respond more quickly when animations, network requests, and background tasks run together. Live previews and WebSocket communication are smoother as well.
- **Lower Memory Use Over Time**: Reduced memory growth from repeated page changes, image and Canvas reuse, network requests, and audio or video recording.
- **More Reliable Media**: Recording stops reliably, Opus audio plays correctly, video completion state is more accurate, and images load correctly after a page is reopened.
- **Data Binding and Scrolling Fixes**: Fixed constant-value binding issues and incorrect values when reading dynamically set `scroll-left` or `scroll-top` positions.

# v0.17.0

AIUI 0.17.0 brings richer agent surfaces, media capabilities, persistent file storage, and improved rendering diagnostics. This release is especially useful for agents that combine wearable interaction, streaming content, and native device capabilities.

## Framework
- **Expanded Component Composition**: Added named slots and expanded component composition capabilities for more flexible built-in and custom component layouts.
- **Persistent Storage with OPFS**: Added OPFS support and reorganized storage APIs, including browser-compatible file and writable stream interfaces for persistent agent data.

  ```js
  const root = await navigator.storage.getDirectory();
  const file = await root.getFileHandle('session.json', { create: true });
  const writer = await file.createWritable();
  await writer.write(JSON.stringify({ completed: true }));
  await writer.close();
  ```

- **Improved XML Parsing**: Improved XML parsing, including entity decoding in attributes and text, and preserved logical operators when decoding XML entities.

## Components
- **video**: Added the `<video>` component with playback controls and wireframe rendering support.
- **table**: Added the native `<table>` component for rendering structured results.
- **streamdown**: Officially supported `<streamdown>` rendering. The currently supported Markdown syntax includes:
  - Paragraphs
  - Headings
  - Blockquotes
  - Ordered and unordered lists
  - Bold and italic text
  - Code snippets
  - Formulas
- **timed-text**: Added the `<timed-text>` component for synchronized speech transcripts and generated TTS audio experiences.
- **Markdown Primitives**: Added the `<p>`, `<header>`, `<blockquote>`, `<list>`, `<list-item>`, `<b>`, `<i>`, `<snippet>`, and `<formula>` components for paragraphs, headings, quotes, lists, list entries, bold text, italic text, code snippets, and formulas.
## API
- **Media Capture and Recording**: Added media capture and recording APIs, including photo capture, audio/video recording, Opus output, header callbacks, and semantic capture modes.

  ```js
  const media = await navigator.mediaDevices.getUserMedia({
    audio: true,
    video: true,
  });
  const recorder = new MediaRecorder(media, { mimeType: 'audio/opus' });
  recorder.start();
  ```

- **Video Playback**: Added video playback support, including wireframe rendering and improved native video rendering performance.

  ```js
  const video = wx.createVideoContext('briefing');
  video.play();
  ```

- **Battery Status**: Added full W3C Battery Status API support.
- **Head Gesture Events**: Added built-in head gesture events and state tracking for hands-free interactions such as nod, shake, and gesture state changes.

  ```js
  export default {
    onLoad() {
      this.enableWorldAwareness();
    },
    onHeadGesture(event) {
      if (event.gesture === 'nod') this.confirm();
    },
  };
  ```

## Performance and Compatibility
- **Improved Rendering Diagnostics**: Added paint-only dirty tracking and Canvas performance metrics, together with render-path benchmarks to help diagnose rendering costs.
- **Audio Improvements**: Improved audio path resolution and media playback behavior, including MP3 support and preferred audio format hints.

# v0.16.0

## Framework
- **Page-Level Environment Awareness**: Introduced page-level environment awareness as the foundation for motion-aware and device-state-driven experiences. Pages can explicitly opt in with `enableWorldAwareness()` and receive higher-level interaction signals without wiring device state by hand.

  ```js
  export default {
    onLoad() {
      this.enableWorldAwareness();
    },
    onOrientationStabilityChange(event) {
      if (event.stable) {
        console.log('imu is stable');
      }
    },
  };
  ```

## API
- **End-to-End Streaming Responses**: Added end-to-end streaming response support so agents can start rendering or reacting before a full payload finishes, which is especially useful for remote briefings, progressive text output, and other streaming UX patterns.

  ```js
  const response = await fetch(streamUrl);
  const reader = response.body.getReader();
  ```

- **Response Body Consumption Semantics**: Improved response body consumption behavior around pending reads and body locking, making incremental reads from `response.body` more predictable.
- **Web API Compatibility Improvements**: Improved compatibility across `fetch`, `Headers`, `ReadableStream`, and `TextDecoder`, reducing the gap between AIUI agents and browser-style networking code.
- **TextDecoder Streaming Mode**: Added `{ stream: true }` support to `TextDecoder` for incremental UTF-8 decoding across chunk boundaries, allowing agents to reconstruct streamed text without garbled intermediate output.

  ```js
  const decoder = new TextDecoder();
  const text = decoder.decode(chunk, { stream: true });
  ```

## Built-in Components and Examples
- **Audio Asset Path Resolution**: Improved audio asset path resolution, including leading-slash paths such as `/assets/foo.wav`, so packaged media can be referenced more naturally from agent code.

  ```js
  import { AudioPlayer } from 'audio';
  
  const player = new AudioPlayer('/assets/meditation-white-noise.wav');
  ```

- **Refreshed Audio Example**: Refreshed the built-in audio example to better demonstrate local playback flows, short cues, and looping ambience with packaged assets.
- **Environment Awareness Sample Pages**: Added dedicated [head gesture sample](../../samples/capabilities/pages/head-gesture/index.ink) and [orientation stability sample](../../samples/capabilities/pages/orientation-stability-change/index.ink) pages so developers can quickly validate environment awareness flows and see how sensor-driven state is surfaced in UI.
- **Richer Streaming HTTPS Example**: Added a more complete [streaming HTTPS sample page](../../samples/capabilities/pages/network_https/index.ink) that demonstrates remote content loading, streamed text assembly with `TextDecoder({ stream: true })`, and compatibility checks in one place.

# v0.15.0

## Routing and Networking
- **Duplicate Navigation Protection**: Fixed the issue where `wx.navigateTo` could still trigger a duplicate navigation when the target URL matched the current page.
- **Request Default Value Fixes**: Corrected the default parameter behavior of `wx.request`, with `responseType` defaulting to `text` and `dataType` defaulting to `json`.

## Components and Ecosystem
- **Custom Component Support**: Added support for developing and using custom components, improving component encapsulation and reuse.
- **Third-Party Package Integration**: Added support for importing third-party packages, improving project extensibility and ecosystem compatibility.

## Device and Perception
- **Absolute Orientation Sensor**: Added support for the absolute orientation sensor, enabling access to real-world device orientation information.

# v0.14.0

## Layout and Styling
- **Text and Flex Layout Improvements**: Expanded layout support with full `line-height` handling for both `px` values and unitless numbers, and added support for the `flex` property.
- **Background and Clipping Enhancements**: Added support for CSS `background` images and gradients, along with `clip-path`, `mask-image`, and `mask-mode`.

## Tooling and Runtime
- **TypeScript Workflow Support**: Improved TypeScript support across single-file components, pages, and module-based projects.
- **Locale and Region Awareness**: `navigator` now exposes `region` (Overseas or Mainland China) and `language` for runtime localization and regional adaptation.
- **Frame Scheduling Support**: Added `requestAnimationFrame` to take advantage of the highest available frame rate on the device.

## Media and Performance
- **Controllable Photo Preview**: `takePhoto` now allows disabling the system preview with `enableSystemPreview=false`.
- **Rendering and Audio Optimizations**: Improved performance for `canvas drawImage` and `Sound` playback to reduce overhead in graphics and audio scenarios.

## Stability Fixes
- **Storage Persistence Fix**: Fixed the issue where `localStorage` could still be used after a package version update.

# v0.1.1

## Runtime APIs
- **Device Serial Number**: Added `navigator.getDeviceSerialNumber()` to obtain the device SN.
- **Device Identification Info**: Added `navigator.userAgent` to return device and version information.
- **Streaming Audio Playback**: `AudioPlayer` now supports Opus streaming playback, allowing Ogg-container Opus audio streams to be appended by explicitly declaring `format: 'ogg_opus'`.

## UI Rendering
- **Fixed Positioning**: CSS now supports `position: fixed` for floating and fixed-layout scenarios.

## Components and Charts
- **scroll-view**: Fixed component rendering issues and improved display stability for scroll containers.
- **chart**: Fixed several issues in chart components and improved rendering and usability.

# v0.1.0

## Cross-Platform Runtime
- **Multi-Platform Support**: Supports loading and running across Android / iOS / macOS / Web environments, ensuring cross-platform consistency.

## AI Capabilities
- **Voice Interaction**: Supports ASR speech recognition and TTS voice playback.
- **Intelligent Conversation**: Supports LLM model invocation with contextual memory for multi-turn conversations.

## Device and Perception
- **Device Capabilities**: Supports Bluetooth connectivity and Barcode scanning.
- **IMU Perception**: Supports real-time data collection from accelerometers and gyroscopes, as well as posture change sensing.

## Business Components
- **calendar, card**: Added calendar and card business components to enhance scenario presentation capabilities.

## UI Rendering
- **Custom Fonts**: Supports importing and applying custom fonts through CSS for more personalized UI presentation.

## Multimedia Capabilities
- **Sound**: Designed specifically for sound effect playback with low-latency audio feedback.

## Scene Interaction
- **Navigation Mechanism**: Supports entry and switching logic for card-style pages.
- **Exit Mechanism**: Supports system-level interactions such as double-click exit and out-of-bounds exit.
- **Resource Loading**: Supports importing static resources such as images and audio (`Sound`) via ESM, ensuring correct path resolution.

# v0.0.0 (Internal Beta)

## Core Framework
- **Lifecycle Management**: Fully covers the lifecycle from initialization and rendering to destruction.
- **Application Model**: Supports App / Page-level loading and page navigation mechanisms.
- **Module Registration**: Fully supports ES Module and `export default` registration mechanisms.
- **.ink Components**: Supports running single-file components (SFC) with a complete component lifecycle.

## UI Rendering and Layout
- **Rendering Performance**: Provides high-performance rendering based on Skia.
- **Layout Capabilities**: Provides comprehensive Flexbox layout support.
- **Style Animations**: Supports Transform, basic style properties, and animation effects.

## Component Library
- **Basic Components**: Provides basic rendering components such as view, text, and button.
- **Graphic Components**: Supports image, canvas, and simple chart components (including line charts and area charts).
    - *Known issue: PNG image animations are not yet effective on the Glasses side.*

## Runtime APIs
- **Network Communication**: Supports fetch, WebSocket, and SSE (Server-Sent Events).
- **Data Storage**: Supports localStorage and `wx.storage` storage APIs.
- **Multimedia Capabilities**: Integrates permission management and invocation for Recorder recording and Camera features.

## Development Tools and Engineering
- **.aix Packaging**: Supports project packaging, building, distribution, and loading.
- **Debugging and Editing**: Provides full-chain development tools including online debugging, code editing, and build export.

## Version Notes
- Initial internal beta release of AIUI.
- Established the foundational framework architecture and component specifications.
- Completed the initial integration of core runtime APIs.
