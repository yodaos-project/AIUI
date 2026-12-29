# API stability index

AIUI assigns stability levels to modules. When choosing an API, start with the module’s level to understand how likely the API’s signature or behavior is to change.

Members inherit their module’s level by default. If a page covers several modules, check the level of each module separately. An explicit level overrides the default only for the member it describes. For example, a method’s level has no effect on the constructor, other members, or the module itself.

If a module has no assigned level, only members with an explicit level are classified. **Do not assume an unclassified API is stable.**

## Stability levels

| Level | Guidance |
| --- | --- |
| 0 | **Deprecated.** Future versions may break existing uses. Avoid this API in new code and follow the migration guidance for existing code. |
| 1 | **Experimental.** Future releases may introduce breaking changes or remove this API. Keep a fallback and avoid relying on it for critical features. |
| 1.0 | **Early development.** The feature is incomplete. Its signature and behavior may change substantially. |
| 1.1 | **Active development.** The core features are nearly ready, but details are still changing. Retest after upgrading. |
| 1.2 | **Release candidate.** The API is close to stable. Test it in real use cases. Feedback or changes to the specification may still lead to breaking changes. |
| 2 | **Stable.** The API is well established and suitable for new code. Breaking changes are unlikely. |
| 3 | **Legacy.** Existing code can keep using the API. For new code, prefer the alternative recommended in the entry. |

Levels 1.0, 1.1, and 1.2 are all experimental. A label of 1 leaves the development stage unspecified.

## Stability overview

**Platform support** tells you which devices or environments provide a feature. **Added in** identifies the first AIUI version to include it. Neither determines stability.

The tables group all rated modules by function. Each module covers a page or a section. Only [members with individual ratings](#individually-rated-members) are listed separately. Follow an entry for details or a version for its source.

Release notes identify when a feature was added. If the exact version is unknown, **By** gives the earliest version in which the feature is documented. A module’s version applies to its core functionality. Individual members may have arrived later. Version 0.0.0 was an internal beta.

### Framework and routing

| Module | Added in |
| --- | --- |
| [App](./framework/app.en-US.md) | [0.0.0](../8-changelog/latest.en-US.md#v000-internal-beta) |
| [Page](./framework/page.en-US.md) | [0.0.0](../8-changelog/latest.en-US.md#v000-internal-beta) |
| [Page world awareness](./framework/page.en-US.md#world-awareness) | [0.16.0](../8-changelog/latest.en-US.md#v0160) |
| [Page system status bar](./framework/page.en-US.md#system-status-bar) | [0.20.0](https://github.com/yodaos-project/AIUI/blob/07db37b3f3ea44cc4efe669cd3456b0221195189/documentation/8-changelog/latest.en-US.md#v0200) |
| [Widget](./framework/widget.en-US.md) | [0.18.0](../8-changelog/latest.en-US.md#v0180) |
| [AgentWorker](./framework/agent-worker.en-US.md) | By [0.18.0](../8-changelog/latest.en-US.md#v0180) |
| [Component](./framework/component.en-US.md) | [0.15.0](../8-changelog/latest.en-US.md#v0150) |
| [Entity](./framework/entity.en-US.md) | By [0.15.0](https://github.com/yodaos-project/AIUI/blob/v0.15.0/documentation/3-api/framework/entity.en-US.md) |
| [Widget routing (`window.open()`)](./route.en-US.md#window) | By [0.18.0](../8-changelog/latest.en-US.md#v0180) |
| [Page routing with `wx`](./route.en-US.md#wx) | By [0.14.0](https://github.com/yodaos-project/AIUI/blob/v0.14.0/documentation/3-api/route.en-US.md) |

### Window and environment

| Module | Added in |
| --- | --- |
| [Window](./window.en-US.md) | By [0.14.0](https://github.com/yodaos-project/AIUI/blob/v0.14.0/documentation/3-api/framework/global.en-US.md) |
| [`createImageBlob()`](./window.en-US.md#createimageblobsource-options) | [0.19.0](../8-changelog/latest.en-US.md#v0190) |
| [`CustomEvent`](./window.en-US.md#customevent) | [0.22.0](../8-changelog/latest.en-US.md#v0220) |
| [`DOMRect` and `DOMRectReadOnly`](./window.en-US.md#domrect-and-domrectreadonly) | [0.22.0](../8-changelog/latest.en-US.md#v0220) (writable), read-only results by [0.14.0](https://github.com/yodaos-project/AIUI/blob/v0.14.0/documentation/3-api/device/barcode.en-US.md#instance-methods) |
| [`DOMPoint` and `DOMPointReadOnly`](./window.en-US.md#dompoint-and-dompointreadonly) | By [0.22.0](../8-changelog/latest.en-US.md#v0220) |
| [`DOMQuad`](./window.en-US.md#domquad) | By [0.22.0](../8-changelog/latest.en-US.md#v0220) |
| [Timers](./window.en-US.md#timers) | By [0.14.0](https://github.com/yodaos-project/AIUI/blob/v0.14.0/documentation/3-api/framework/global.en-US.md#timers) |
| [Media query events (`matchMedia()`)](./window.en-US.md#media-query-events) | By [0.20.0](https://github.com/yodaos-project/AIUI/blob/v0.20.0/documentation/0-guide/framework/full-color.en-US.md#4-query-capabilities-only-when-assets-or-logic-need-them) |
| [`CSS.supports()`](./window.en-US.md#csssupports) | By [0.22.0](../8-changelog/latest.en-US.md#v0220) |
| [Navigator](./navigator.en-US.md) | By [0.1.1](../8-changelog/latest.en-US.md#v011) |
| [`NetworkInformation`](./navigator.en-US.md#networkinformation) | [0.19.0](../8-changelog/latest.en-US.md#v0190) |

### Media

| Module | Added in |
| --- | --- |
| [Audio playback (`AudioPlayer`)](./media/audio-player.en-US.md) | By [0.1.1](../8-changelog/latest.en-US.md#v011) |
| [Short sound effects (`Sound`)](./media/sound.en-US.md) | By [0.1.0](../8-changelog/latest.en-US.md#v010) |
| [Audio processing (Web Audio)](./media/web-audio.en-US.md) | By [0.14.0](https://github.com/yodaos-project/AIUI/blob/v0.14.0/documentation/3-api/media/audio.en-US.md) |
| [Video playback (`VideoContext`)](./media/video.en-US.md) | [0.17.0](../8-changelog/latest.en-US.md#v0170) |
| [Media capture (`MediaDevices`, streams and tracks)](./media/media-capture.en-US.md) | [0.17.0](../8-changelog/latest.en-US.md#v0170) |
| [`ImageCapture`](./media/media-capture.en-US.md#imagecapture) | By [0.17.0](https://github.com/yodaos-project/AIUI/blob/v0.17.0/documentation/3-api/media/media-capture.en-US.md#capture-a-photo) |
| [`MediaRecorder`](./media/media-capture.en-US.md#mediarecorder) | [0.17.0](../8-changelog/latest.en-US.md#v0170) |
| [`wx.media` factories](./media/media-capture.en-US.md#wxmedia) | By [0.14.0](https://github.com/yodaos-project/AIUI/blob/v0.14.0/skills/aiui-dev/apis-wx.md#wxmedia) |
| [`CameraContext`](./media/media-capture.en-US.md#cameracontext) | By [0.14.0](https://github.com/yodaos-project/AIUI/blob/v0.14.0/documentation/3-api/media/camera.en-US.md#cameracontext) |
| [`RecorderManager`](./media/media-capture.en-US.md#recordermanager) | By [0.14.0](https://github.com/yodaos-project/AIUI/blob/v0.14.0/documentation/3-api/media/recorder.en-US.md#recordermanager) |
| [WebRTC](./media/webrtc.en-US.md) | [0.19.0](https://github.com/yodaos-project/AIUI/blob/83563212a9f3c0167e3984557b4a099d33c21e0d/documentation/8-changelog/latest.en-US.md#v0190) |
| [Media library (`navigator.mediaLibrary`)](./media/media-library.en-US.md) | By [0.20.0](../8-changelog/latest.en-US.md#v0200) |
| [System playback info (`MediaSessionAccess`)](./media/system-media-session.en-US.md) | By [0.22.0](../8-changelog/latest.en-US.md#v0220) |

### Networking

| Module | Added in |
| --- | --- |
| [HTTPS (`fetch()`)](./network/https.en-US.md) | [0.0.0](../8-changelog/latest.en-US.md#v000-internal-beta) |
| [`Blob`, `File`, and `FormData`](./network/https.en-US.md#blob-file-and-formdata) | `Blob` by [0.14.0](https://github.com/yodaos-project/AIUI/blob/v0.14.0/samples/capabilities/pages/image_apis/index.ink#L153-L155), files and forms by [0.18.0](../8-changelog/latest.en-US.md#v0180) |
| [`wx.request()` / `RequestTask`](./network/https.en-US.md#wx-apis) | By [0.14.0](https://github.com/yodaos-project/AIUI/blob/v0.14.0/documentation/3-api/weixin-compatible-apis/networking.en-US.md#wxrequestobject-object) |
| [Cancellation (`AbortSignal`, `AbortController`)](./network/abort.en-US.md) | Signal by [0.16.0](https://github.com/yodaos-project/AIUI/blob/v0.16.0/documentation/3-api/network/https.en-US.md#optionssignal), controller by [0.18.0](https://github.com/yodaos-project/AIUI/blob/v0.18.0/documentation/0-guide/performance/runtime.en-US.md#read-network-streams-sequentially) |
| [`EventSource`](./network/event-source.en-US.md) | By [0.14.0](https://github.com/yodaos-project/AIUI/blob/v0.14.0/documentation/3-api/network/https-sse.en-US.md#sse-example) |
| [`wx.createEventSource()` / `EventSourceTask`](./network/event-source.en-US.md#wx-apis) | By [0.14.0](https://github.com/yodaos-project/AIUI/blob/v0.14.0/documentation/3-api/weixin-compatible-apis/networking.en-US.md#eventsource) |
| [WebSocket](./network/websocket.en-US.md) | [0.0.0](../8-changelog/latest.en-US.md#v000-internal-beta) |
| [`wx.connectSocket()` / `wx.createSocket()` / `SocketTask`](./network/websocket.en-US.md#wx-apis) | By [0.14.0](https://github.com/yodaos-project/AIUI/blob/v0.14.0/documentation/3-api/weixin-compatible-apis/networking.en-US.md#websocket) |
| [`URL` and `URLSearchParams`](./network/url.en-US.md) | By [0.14.0](https://github.com/yodaos-project/AIUI/blob/v0.14.0/documentation/3-api/network/url.en-US.md) |
| [Object URLs](./network/url.en-US.md#object-urls) | By [0.17.0](https://github.com/yodaos-project/AIUI/blob/v0.17.0/samples/capabilities/pages/scanner/index.ink#L71-L94) |
| [Streams](./network/streams.en-US.md) | By [0.16.0](../8-changelog/latest.en-US.md#v0160) |

### Devices and location

| Module | Added in |
| --- | --- |
| [Bluetooth](./device/bluetooth.en-US.md) | By [0.1.0](../8-changelog/latest.en-US.md#v010) |
| [Barcode detection (`BarcodeDetector`)](./device/barcode.en-US.md) | By [0.1.0](../8-changelog/latest.en-US.md#v010) |
| [`AbsoluteOrientationSensor`](./device/absolute-orientation-sensor.en-US.md) | [0.15.0](../8-changelog/latest.en-US.md#v0150) |
| [`Accelerometer`](./device/accelerometer.en-US.md) | By [0.1.0](../8-changelog/latest.en-US.md#v010) |
| [`Gyroscope`](./device/gyroscope.en-US.md) | By [0.1.0](../8-changelog/latest.en-US.md#v010) |
| [`BatteryManager`](./device/battery-manager.en-US.md) | [0.17.0](../8-changelog/latest.en-US.md#v0170) |
| [System navigation (`navigator.maps`)](./geo-data/maps.en-US.md) | [0.21.0](../8-changelog/latest.en-US.md#v0210) |
| [Geolocation](./geo-data/geolocation.en-US.md) | By [0.14.0](https://github.com/yodaos-project/AIUI/blob/v0.14.0/samples/capabilities/pages/geolocation/index.ink#L154-L160) |
| [`Geocoder`](./geo-data/geocoder.en-US.md) | [0.21.0](../8-changelog/latest.en-US.md#v0210) |
| [`GPXDocument`](./geo-data/gpx-document.en-US.md) | By [0.17.0](https://github.com/yodaos-project/AIUI/blob/v0.17.0/samples/capabilities/pages/map/index.ink#L27-L33) |

### AI and speech

| Module | Added in |
| --- | --- |
| [Speech recognition (`SpeechRecognition`)](./ai/speech-recognition.en-US.md) | By [0.1.0](../8-changelog/latest.en-US.md#v010) |
| [`SpeechRecognitionSession`](./ai/speech-recognition.en-US.md#speechrecognitionsession) | By [0.18.0](../8-changelog/latest.en-US.md#v0180) |
| [Speech synthesis (`speechSynthesis`)](./ai/speech-synthesis.en-US.md) | By [0.1.0](../8-changelog/latest.en-US.md#v010) |
| [`SpeechAudioPlayer`](./ai/speech-synthesis.en-US.md#new-speechaudioplayertask-options) | By [0.17.0](https://github.com/yodaos-project/AIUI/blob/v0.17.0/documentation/3-api/ai/speech-synthesis.en-US.md#new-speechaudioplayertask-options) |
| [Large language models (`LanguageModel`)](./ai/language-model.en-US.md) | By [0.1.0](../8-changelog/latest.en-US.md#v010) |
| [Agent sessions (`AgentSession`, `Conversation`)](./ai/agent-session.en-US.md) | [0.20.0](https://github.com/yodaos-project/AIUI/blob/07db37b3f3ea44cc4efe669cd3456b0221195189/documentation/8-changelog/latest.en-US.md#v0200) |
| [`Environment`](./ai/agent-session.en-US.md#environment-1) | By [0.20.0](https://github.com/yodaos-project/AIUI/blob/v0.20.0/documentation/3-api/ai/agent-session.en-US.md#environment-1) |

### Storage and encoding

| Module | Added in |
| --- | --- |
| [`localStorage`](./storage-api.en-US.md) | [0.0.0](../8-changelog/latest.en-US.md#v000-internal-beta) |
| [OPFS](./storage/opfs.en-US.md) | [0.17.0](../8-changelog/latest.en-US.md#v0170) |
| [Encoding](./encoding.en-US.md) | By [0.14.0](https://github.com/yodaos-project/AIUI/blob/v0.14.0/documentation/3-api/encoding.en-US.md) |

### Graphics and spatial mode

| Module | Added in |
| --- | --- |
| [Canvas 2D](./canvas/index.en-US.md) | By [0.14.0](https://github.com/yodaos-project/AIUI/blob/v0.14.0/documentation/3-api/canvas/index.en-US.md#canvasrenderingcontext2d) |
| [`createImageBitmap()`](./canvas/index.en-US.md#createimagebitmap) | By [0.14.0](https://github.com/yodaos-project/AIUI/blob/v0.14.0/samples/capabilities/pages/image_apis/index.ink#L153-L160) |
| [Image processing (`ImageProcessor`)](./canvas/image-processing.en-US.md) | By [0.22.0](../8-changelog/latest.en-US.md#v0220) |
| [Spatial mode (WebXR)](./webxr.en-US.md) | [0.22.0](../8-changelog/latest.en-US.md#v0220) |

### Permissions, security, and runtime

| Module | Added in |
| --- | --- |
| [Permission state (`navigator.permissions`)](./permissions.en-US.md) | [0.20.0](https://github.com/yodaos-project/AIUI/blob/07db37b3f3ea44cc4efe669cd3456b0221195189/documentation/8-changelog/latest.en-US.md#v0200) |
| [`Crypto`](./crypto.en-US.md) | By [0.14.0](https://github.com/yodaos-project/AIUI/blob/v0.14.0/documentation/3-api/crypto.en-US.md#crypto-1) |
| [`SubtleCrypto`](./crypto.en-US.md#subtlecrypto) | By [0.14.0](https://github.com/yodaos-project/AIUI/blob/v0.14.0/documentation/3-api/crypto.en-US.md#subtlecrypto) |
| [WebAssembly](./webassembly.en-US.md) | By [0.15.0](https://github.com/yodaos-project/AIUI/blob/v0.15.0/documentation/1-framework/open-agent-format/module.en-US.md#using-webassembly) |
| [Console](./console.en-US.md) | By [0.14.0](https://github.com/yodaos-project/AIUI/blob/v0.14.0/documentation/3-api/console.en-US.md) |
| [Performance measurement (`performance`)](./performance.en-US.md) | By [0.14.0](https://github.com/yodaos-project/AIUI/blob/v0.14.0/documentation/3-api/performance.en-US.md) |
| [`PerformanceObserver`](./performance.en-US.md#performanceobserver) | By [0.22.0](../8-changelog/latest.en-US.md#v0220) |

### Open services and compatibility

| Module | Added in |
| --- | --- |
| [Open services (`createOpenAPI()`)](./open-services.en-US.md) | By [0.14.0](https://github.com/yodaos-project/AIUI/blob/v0.14.0/documentation/3-api/open-services.en-US.md) |
| [`wx.canIUse()` / `wx.exitMiniProgram()`](./weixin-compatible-apis.en-US.md#wx) | By [0.14.0](https://github.com/yodaos-project/AIUI/blob/v0.14.0/documentation/3-api/weixin-compatible-apis/base.en-US.md) ([exit example](https://github.com/yodaos-project/AIUI/blob/v0.14.0/samples/capabilities/pages/close/index.ink#L29-L33)) |

### Individually rated members

| Member | Added in |
| --- | --- |
| [WXSS `random()`](../1-framework/wxss/function.en-US.md#random-values-with-random) | [0.19.0](../8-changelog/latest.en-US.md#v0190) |
| [`initCustomEvent()`](./window.en-US.md#initcustomeventtype-bubbles-cancelable-detail) | [0.22.0](../8-changelog/latest.en-US.md#v0220) |
