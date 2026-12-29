# API 稳定性分级

AIUI 按模块标注稳定性。选择 API 时，先看模块的等级，了解调用方式或行为发生变化的风险。

成员默认沿用所属模块的等级。同一页介绍多个模块时，分别查看各模块的等级。成员有单独标注时，以该成员的等级为准。例如，给一个方法单独分级，不会改变构造器、其他成员或整个模块的等级。

模块尚未分级时，只有单独标注的成员有等级。**未分级不代表已稳定。**

## 稳定性等级

| 等级 | 使用建议 |
| --- | --- |
| 0 | **已弃用**。后续版本可能不再兼容。新代码应避免使用，现有代码请按文档建议迁移。 |
| 1 | **实验性**。接口可能发生不兼容的变化或被移除。试用时准备好回退方案，避免让关键功能依赖它。 |
| 1.0 | **早期开发**。功能尚不完整，调用方式和行为都可能大幅改变。 |
| 1.1 | **积极开发**。核心功能接近可用，细节仍在调整。升级后重新测试。 |
| 1.2 | **候选发布**。接近稳定，适合在实际场景中测试。反馈或规范变化仍可能带来不兼容的调整。 |
| 2 | **稳定**。调用方式和行为已明确，发生不兼容变化的可能性较低，适合新代码使用。 |
| 3 | **旧版**。现有代码可以继续使用。新代码优先选用条目中推荐的替代方案。 |

1.0、1.1 和 1.2 都属于实验性。只标注 1 时，表示没有进一步区分开发阶段。

## 已标注条目速查

按功能查找模块，在**稳定性等级**列查看等级编号和名称。每个模块对应一页或一个小节。成员有[单独标注](#单独标注的成员)时，以该成员的等级为准。

点击条目查看用法，点击版本查看依据。**平台支持**说明哪些设备或运行环境可以使用该功能。**引入版本**表示 AIUI 从哪个版本开始提供该功能。两者都不能用来判断稳定性。

无法确认引入版本时，用**已见于**标出目前有记录可查的最早可用版本。模块版本只针对核心功能，个别成员可能在后续版本加入。0.0.0 为内测版。

### 框架与路由

| 条目 | 稳定性等级 | 引入版本 |
| --- | --- | --- |
| [App](./framework/app.md) | **2 — 稳定** | [0.0.0](../8-changelog/latest.md#v000内测版本) |
| [Page](./framework/page.md) | **2 — 稳定** | [0.0.0](../8-changelog/latest.md#v000内测版本) |
| [Page 环境感知](./framework/page.md#环境感知) | **2 — 稳定** | [0.16.0](../8-changelog/latest.md#v0160) |
| [Page 系统状态栏](./framework/page.md#系统状态栏) | **2 — 稳定** | [0.20.0](https://github.com/yodaos-project/AIUI/blob/07db37b3f3ea44cc4efe669cd3456b0221195189/documentation/8-changelog/latest.md#v0200) |
| [Widget](./framework/widget.md) | **2 — 稳定** | [0.18.0](../8-changelog/latest.md#v0180) |
| [AgentWorker](./framework/agent-worker.md) | **2 — 稳定** | 已见于 [0.18.0](../8-changelog/latest.md#v0180) |
| [Component](./framework/component.md) | **2 — 稳定** | [0.15.0](../8-changelog/latest.md#v0150) |
| [Entity](./framework/entity.md) | **2 — 稳定** | 已见于 [0.15.0](https://github.com/yodaos-project/AIUI/blob/v0.15.0/documentation/3-api/framework/entity.md) |
| [Widget 路由（`window.open()`）](./route.md#window) | **2 — 稳定** | 已见于 [0.18.0](../8-changelog/latest.md#v0180) |
| [`wx` 页面路由](./route.md#wx) | **2 — 稳定** | 已见于 [0.14.0](https://github.com/yodaos-project/AIUI/blob/v0.14.0/documentation/3-api/route.md) |

### 窗口与运行环境

| 条目 | 稳定性等级 | 引入版本 |
| --- | --- | --- |
| [Window](./window.md) | **2 — 稳定** | 已见于 [0.14.0](https://github.com/yodaos-project/AIUI/blob/v0.14.0/documentation/3-api/framework/global.md) |
| [`createImageBlob()`](./window.md#createimageblobsource-options) | **2 — 稳定** | [0.19.0](../8-changelog/latest.md#v0190) |
| [`CustomEvent`](./window.md#customevent) | **1.2 — 候选发布** | [0.22.0](../8-changelog/latest.md#v0220) |
| [`DOMRect` 和 `DOMRectReadOnly`](./window.md#domrect-和-domrectreadonly) | **1.2 — 候选发布** | [0.22.0](../8-changelog/latest.md#v0220)（可写），只读返回值已见于 [0.14.0](https://github.com/yodaos-project/AIUI/blob/v0.14.0/documentation/3-api/device/barcode.md#实例方法) |
| [`DOMPoint` 和 `DOMPointReadOnly`](./window.md#dompoint-和-dompointreadonly) | **1.2 — 候选发布** | 已见于 [0.22.0](../8-changelog/latest.md#v0220) |
| [`DOMQuad`](./window.md#domquad) | **1.2 — 候选发布** | 已见于 [0.22.0](../8-changelog/latest.md#v0220) |
| [定时器](./window.md#定时器) | **2 — 稳定** | 已见于 [0.14.0](https://github.com/yodaos-project/AIUI/blob/v0.14.0/documentation/3-api/framework/global.md#定时器-timers) |
| [媒体查询事件（`matchMedia()`）](./window.md#媒体查询事件) | **2 — 稳定** | 已见于 [0.20.0](https://github.com/yodaos-project/AIUI/blob/v0.20.0/documentation/0-guide/framework/full-color.md#4-仅在资源或逻辑需要时查询能力) |
| [`CSS.supports()`](./window.md#csssupports) | **1.2 — 候选发布** | 已见于 [0.22.0](../8-changelog/latest.md#v0220) |
| [Navigator](./navigator.md) | **2 — 稳定** | 已见于 [0.1.1](../8-changelog/latest.md#v011) |
| [`NetworkInformation`](./navigator.md#networkinformation) | **2 — 稳定** | [0.19.0](../8-changelog/latest.md#v0190) |

### 多媒体

| 条目 | 稳定性等级 | 引入版本 |
| --- | --- | --- |
| [音频播放（`AudioPlayer`）](./media/audio-player.md) | **2 — 稳定** | 已见于 [0.1.1](../8-changelog/latest.md#v011) |
| [短音效（`Sound`）](./media/sound.md) | **2 — 稳定** | 已见于 [0.1.0](../8-changelog/latest.md#v010) |
| [音频处理（Web Audio）](./media/web-audio.md) | **2 — 稳定** | 已见于 [0.14.0](https://github.com/yodaos-project/AIUI/blob/v0.14.0/documentation/3-api/media/audio.md) |
| [视频播放（`VideoContext`）](./media/video.md) | **2 — 稳定** | [0.17.0](../8-changelog/latest.md#v0170) |
| [媒体采集（`MediaDevices`、流与轨道）](./media/media-capture.md) | **2 — 稳定** | [0.17.0](../8-changelog/latest.md#v0170) |
| [`ImageCapture`](./media/media-capture.md#imagecapture) | **2 — 稳定** | 已见于 [0.17.0](https://github.com/yodaos-project/AIUI/blob/v0.17.0/documentation/3-api/media/media-capture.md#拍摄照片) |
| [`MediaRecorder`](./media/media-capture.md#mediarecorder) | **1.2 — 候选发布** | [0.17.0](../8-changelog/latest.md#v0170) |
| [`wx.media` 工厂方法](./media/media-capture.md#wxmedia) | **2 — 稳定** | 已见于 [0.14.0](https://github.com/yodaos-project/AIUI/blob/v0.14.0/skills/aiui-dev/apis-wx.md#wxmedia) |
| [`CameraContext`](./media/media-capture.md#cameracontext) | **2 — 稳定** | 已见于 [0.14.0](https://github.com/yodaos-project/AIUI/blob/v0.14.0/documentation/3-api/media/camera.md#cameracontext) |
| [`RecorderManager`](./media/media-capture.md#recordermanager) | **1.2 — 候选发布** | 已见于 [0.14.0](https://github.com/yodaos-project/AIUI/blob/v0.14.0/documentation/3-api/media/recorder.md#recordermanager) |
| [WebRTC](./media/webrtc.md) | **1 — 实验性** | [0.19.0](https://github.com/yodaos-project/AIUI/blob/83563212a9f3c0167e3984557b4a099d33c21e0d/documentation/8-changelog/latest.md#v0190) |
| [媒体库](./media/media-library.md) | **2 — 稳定** | 已见于 [0.20.0](../8-changelog/latest.md#v0200) |
| [系统播放信息（`MediaSessionAccess`）](./media/system-media-session.md) | **1.2 — 候选发布** | 已见于 [0.22.0](../8-changelog/latest.md#v0220) |

### 网络

| 条目 | 稳定性等级 | 引入版本 |
| --- | --- | --- |
| [HTTPS（`fetch()`）](./network/https.md) | **2 — 稳定** | [0.0.0](../8-changelog/latest.md#v000内测版本) |
| [`Blob`、`File` 与 `FormData`](./network/https.md#blobfile-与-formdata) | **2 — 稳定** | `Blob` 已见于 [0.14.0](https://github.com/yodaos-project/AIUI/blob/v0.14.0/samples/capabilities/pages/image_apis/index.ink#L153-L155)，文件与表单已见于 [0.18.0](../8-changelog/latest.md#v0180) |
| [`wx.request()` / `RequestTask`](./network/https.md#wx-apis) | **2 — 稳定** | 已见于 [0.14.0](https://github.com/yodaos-project/AIUI/blob/v0.14.0/documentation/3-api/weixin-compatible-apis/networking.md#wxrequestobject-object) |
| [取消操作（`AbortSignal`、`AbortController`）](./network/abort.md) | **2 — 稳定** | 信号已见于 [0.16.0](https://github.com/yodaos-project/AIUI/blob/v0.16.0/documentation/3-api/network/https.md#optionssignal)，控制器已见于 [0.18.0](https://github.com/yodaos-project/AIUI/blob/v0.18.0/documentation/0-guide/performance/runtime.md#按顺序读取网络数据流) |
| [`EventSource`](./network/event-source.md) | **1.2 — 候选发布** | 已见于 [0.14.0](https://github.com/yodaos-project/AIUI/blob/v0.14.0/documentation/3-api/network/https-sse.md#sse-示例) |
| [`wx.createEventSource()` / `EventSourceTask`](./network/event-source.md#wx-apis) | **2 — 稳定** | 已见于 [0.14.0](https://github.com/yodaos-project/AIUI/blob/v0.14.0/documentation/3-api/weixin-compatible-apis/networking.md#eventsource) |
| [WebSocket](./network/websocket.md) | **2 — 稳定** | [0.0.0](../8-changelog/latest.md#v000内测版本) |
| [`wx.connectSocket()` / `wx.createSocket()` / `SocketTask`](./network/websocket.md#wx-apis) | **2 — 稳定** | 已见于 [0.14.0](https://github.com/yodaos-project/AIUI/blob/v0.14.0/documentation/3-api/weixin-compatible-apis/networking.md#websocket) |
| [`URL` 与 `URLSearchParams`](./network/url.md) | **2 — 稳定** | 已见于 [0.14.0](https://github.com/yodaos-project/AIUI/blob/v0.14.0/documentation/3-api/network/url.md) |
| [对象 URL](./network/url.md#对象-url) | **1.2 — 候选发布** | 已见于 [0.17.0](https://github.com/yodaos-project/AIUI/blob/v0.17.0/samples/capabilities/pages/scanner/index.ink#L71-L94) |
| [数据流（Streams）](./network/streams.md) | **2 — 稳定** | 已见于 [0.16.0](../8-changelog/latest.md#v0160) |

### 设备与位置

| 条目 | 稳定性等级 | 引入版本 |
| --- | --- | --- |
| [蓝牙（Bluetooth）](./device/bluetooth.md) | **2 — 稳定** | 已见于 [0.1.0](../8-changelog/latest.md#v010) |
| [条码识别（`BarcodeDetector`）](./device/barcode.md) | **2 — 稳定** | 已见于 [0.1.0](../8-changelog/latest.md#v010) |
| [绝对方向传感器](./device/absolute-orientation-sensor.md) | **2 — 稳定** | [0.15.0](../8-changelog/latest.md#v0150) |
| [加速度计（`Accelerometer`）](./device/accelerometer.md) | **2 — 稳定** | 已见于 [0.1.0](../8-changelog/latest.md#v010) |
| [陀螺仪（`Gyroscope`）](./device/gyroscope.md) | **2 — 稳定** | 已见于 [0.1.0](../8-changelog/latest.md#v010) |
| [`BatteryManager`](./device/battery-manager.md) | **2 — 稳定** | [0.17.0](../8-changelog/latest.md#v0170) |
| [系统导航（`navigator.maps`）](./geo-data/maps.md) | **1.2 — 候选发布** | [0.21.0](../8-changelog/latest.md#v0210) |
| [Geolocation](./geo-data/geolocation.md) | **2 — 稳定** | 已见于 [0.14.0](https://github.com/yodaos-project/AIUI/blob/v0.14.0/samples/capabilities/pages/geolocation/index.ink#L154-L160) |
| [`Geocoder`](./geo-data/geocoder.md) | **2 — 稳定** | [0.21.0](../8-changelog/latest.md#v0210) |
| [`GPXDocument`](./geo-data/gpx-document.md) | **2 — 稳定** | 已见于 [0.17.0](https://github.com/yodaos-project/AIUI/blob/v0.17.0/samples/capabilities/pages/map/index.ink#L27-L33) |

### AI 与语音

| 条目 | 稳定性等级 | 引入版本 |
| --- | --- | --- |
| [语音识别（`SpeechRecognition`）](./ai/speech-recognition.md) | **2 — 稳定** | 已见于 [0.1.0](../8-changelog/latest.md#v010) |
| [`SpeechRecognitionSession`](./ai/speech-recognition.md#speechrecognitionsession) | **2 — 稳定** | 已见于 [0.18.0](../8-changelog/latest.md#v0180) |
| [语音播报（`speechSynthesis`）](./ai/speech-synthesis.md) | **2 — 稳定** | 已见于 [0.1.0](../8-changelog/latest.md#v010) |
| [`SpeechAudioPlayer`](./ai/speech-synthesis.md#new-speechaudioplayertask-options) | **2 — 稳定** | 已见于 [0.17.0](https://github.com/yodaos-project/AIUI/blob/v0.17.0/documentation/3-api/ai/speech-synthesis.md#new-speechaudioplayertask-options) |
| [大语言模型（`LanguageModel`）](./ai/language-model.md) | **2 — 稳定** | 已见于 [0.1.0](../8-changelog/latest.md#v010) |
| [Agent 会话（`AgentSession`、`Conversation`）](./ai/agent-session.md) | **2 — 稳定** | [0.20.0](https://github.com/yodaos-project/AIUI/blob/07db37b3f3ea44cc4efe669cd3456b0221195189/documentation/8-changelog/latest.md#v0200) |
| [`Environment`](./ai/agent-session.md#environment-1) | **2 — 稳定** | 已见于 [0.20.0](https://github.com/yodaos-project/AIUI/blob/v0.20.0/documentation/3-api/ai/agent-session.md#environment-1) |

### 存储与编码

| 条目 | 稳定性等级 | 引入版本 |
| --- | --- | --- |
| [`localStorage`](./storage-api.md) | **2 — 稳定** | [0.0.0](../8-changelog/latest.md#v000内测版本) |
| [OPFS](./storage/opfs.md) | **2 — 稳定** | [0.17.0](../8-changelog/latest.md#v0170) |
| [编码（Encoding）](./encoding.md) | **2 — 稳定** | 已见于 [0.14.0](https://github.com/yodaos-project/AIUI/blob/v0.14.0/documentation/3-api/encoding.md) |

### 图形与空间

| 条目 | 稳定性等级 | 引入版本 |
| --- | --- | --- |
| [Canvas 2D](./canvas/index.md) | **2 — 稳定** | 已见于 [0.14.0](https://github.com/yodaos-project/AIUI/blob/v0.14.0/documentation/3-api/canvas/index.md#canvasrenderingcontext2d) |
| [`createImageBitmap()`](./canvas/index.md#createimagebitmap) | **2 — 稳定** | 已见于 [0.14.0](https://github.com/yodaos-project/AIUI/blob/v0.14.0/samples/capabilities/pages/image_apis/index.ink#L153-L160) |
| [图像处理（`ImageProcessor`）](./canvas/image-processing.md) | **1.2 — 候选发布** | 已见于 [0.22.0](../8-changelog/latest.md#v0220) |
| [空间模式（WebXR）](./webxr.md) | **1 — 实验性** | [0.22.0](../8-changelog/latest.md#v0220) |

### 权限、安全与运行时

| 条目 | 稳定性等级 | 引入版本 |
| --- | --- | --- |
| [权限状态（`navigator.permissions`）](./permissions.md) | **2 — 稳定** | [0.20.0](https://github.com/yodaos-project/AIUI/blob/07db37b3f3ea44cc4efe669cd3456b0221195189/documentation/8-changelog/latest.md#v0200) |
| [`Crypto`](./crypto.md) | **2 — 稳定** | 已见于 [0.14.0](https://github.com/yodaos-project/AIUI/blob/v0.14.0/documentation/3-api/crypto.md#crypto) |
| [`SubtleCrypto`](./crypto.md#subtlecrypto) | **2 — 稳定** | 已见于 [0.14.0](https://github.com/yodaos-project/AIUI/blob/v0.14.0/documentation/3-api/crypto.md#subtlecrypto) |
| [WebAssembly](./webassembly.md) | **2 — 稳定** | 已见于 [0.15.0](https://github.com/yodaos-project/AIUI/blob/v0.15.0/documentation/1-framework/open-agent-format/module.md#使用-webassembly) |
| [控制台（Console）](./console.md) | **2 — 稳定** | 已见于 [0.14.0](https://github.com/yodaos-project/AIUI/blob/v0.14.0/documentation/3-api/console.md) |
| [性能测量（`performance`）](./performance.md) | **2 — 稳定** | 已见于 [0.14.0](https://github.com/yodaos-project/AIUI/blob/v0.14.0/documentation/3-api/performance.md) |
| [`PerformanceObserver`](./performance.md#performanceobserver) | **1.2 — 候选发布** | 已见于 [0.22.0](../8-changelog/latest.md#v0220) |

### 开放服务与兼容接口

| 条目 | 稳定性等级 | 引入版本 |
| --- | --- | --- |
| [开放服务（`createOpenAPI()`）](./open-services.md) | **2 — 稳定** | 已见于 [0.14.0](https://github.com/yodaos-project/AIUI/blob/v0.14.0/documentation/3-api/open-services.md) |
| [`wx.canIUse()` / `wx.exitMiniProgram()`](./weixin-compatible-apis.md#wx) | **2 — 稳定** | 已见于 [0.14.0](https://github.com/yodaos-project/AIUI/blob/v0.14.0/documentation/3-api/weixin-compatible-apis/base.md)（[退出示例](https://github.com/yodaos-project/AIUI/blob/v0.14.0/samples/capabilities/pages/close/index.ink#L29-L33)） |

### 单独标注的成员

| 条目 | 稳定性等级 | 引入版本 |
| --- | --- | --- |
| [WXSS `random()`](../1-framework/wxss/function.md#随机值-random) | **1 — 实验性** | [0.19.0](../8-changelog/latest.md#v0190) |
| [`initCustomEvent()`](./window.md#initcustomeventtype-bubbles-cancelable-detail) | **3 — 旧版** | [0.22.0](../8-changelog/latest.md#v0220) |
