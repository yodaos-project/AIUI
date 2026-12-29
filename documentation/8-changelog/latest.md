# v0.22.0

AIUI 0.22 新增三维模型、基础几何体、空间模式和 **Rokid Ring 手势支持**。戴上 Rokid Ring 后，用户轻微活动手指就能滚动页面或确认选择。智能体还可以显示正在播放的曲目。这次更新也改进了页面复用、断线重连和分段媒体播放，并扩展了 WXSS 的选择器、渐变、滤镜和媒体查询。

## 在页面中展示和播放三维模型

用 `<model>` 可以在普通页面内展示三维内容，例如在导览页里放一只会走动的狐狸。将包含网格和贴图的 glTF 2.0 文件放进应用包。下面的示例加载 `assets/fox.glb`，并循环播放模型内名为 `Walk` 的动画：

```xml
<model src="/assets/fox.glb" width="240" height="160"
  animation-name="Walk" autoplay loop>
  <text>暂时无法显示模型</text>
</model>
```

`animation-name` 要与模型文件里的动画名称一致，也可以绑定到页面数据，让用户切换动画。模型会适应组件的显示区域，加载失败时显示组件内部的提示。除了 `.glb`，也支持把网格和贴图内嵌到文件中的 `.gltf`。

动画和导出选项见[三维模型](/AIUI/components/model)。

## 把同一个页面切换到空间模式（XR）

空间模式可以把页面中的模型、文字和面板一起放进空间。用户转头时，固定在空间里的内容会随观看角度变化。切换模式时，当前页面的数据、滚动位置和模型播放状态会保留。

将下面的 Page 方法 `enterSpace` 绑定到进入空间模式的按钮，再将 `exitSpace` 绑定到退出按钮：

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

空间显示从挂载页面图层时开始。`exitSpace()`、系统返回操作或离开页面会结束显示，回到普通的平面界面。无法进入时，可以在当前页面提示用户。

- **选择显示方式。**`immersive-ar` 使用系统的视场角。需要自行设置垂直视场角时，可以用 `inline` 会话挂载页面图层，再设置 `inlineVerticalFieldOfView`。
- **安排前后层次和常用操作。**用 `inset-back` 调整已定位面板的深度，值越大越靠近用户。空间中的模型和面板可以互相遮挡，点击按覆盖关系命中可见内容。用 `dom-overlay` 把退出按钮等常用控件固定在视野中，转头时也能找到它们。
- **处理控制器输入。**获得控制器权限的 XR 会话可通过 `inputSources` 读取输入来源，并监听 `select` 等操作。

接口用法见[空间模式](/AIUI/api/webxr)。

## 用 Rokid Ring 操作普通页面

戴上 Rokid Ring 并连接 Rokid 眼镜后，无需触碰戒指表面就能通过手指微动作控制眼镜。处于前台、获得焦点且可交互的页面可以通过 `onRingEvent` 接收 **7 类手势事件**。用 `event.code` 区分滑动（`Swipe`）、点按（`Tap`）、双击（`DoubleTap`）、响指（`Snap`）、握拳（`Fist`）、捏合（`Pinch`）和画圈（`DrawCircle`）。

例如，在导览页中加入 `<text ink:if="{{showTip}}">请出示门票</text>`，再在 Page 的默认导出中处理 `Tap` 手势，让用户随时显示或隐藏检票提示。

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

`event.type` 表示事件阶段。示例只处理 `keyup`，避免在 `keydown` 和 `keyup` 各切换一次。同步调用 `event.preventDefault()` 会取消这次手势的默认操作。详见[页面事件中的 Rokid Ring 手势](../1-framework/open-agent-format/page-events.md#rokid-ring)。

## 用 MediaSessionAccess 显示正在播放的曲目

智能体可以用 `MediaSessionAccess` 读取蓝牙音频的曲目标题、艺人、专辑和播放状态。例如，可以在页面上显示当前曲目，并告诉用户它正在播放还是已暂停。

本例在 `app.json` 的 `permissions` 中声明 `MEDIA_CONTENT_CONTROL`。用户在前台点击「查看当前曲目」时，调用 `readNowPlaying()`。该函数通过 `navigator.requestMediaSessionAccess()` 请求访问，成功后读取一次播放信息并释放句柄。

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

没有可读取的媒体会话时，`getActiveSession()` 返回 `null`。如果页面需要在切歌或暂停时自动刷新，可以保留访问句柄，在收到 `change` 事件后重新读取播放信息，离开页面时再调用 `close()`。

权限状态、错误处理和完整示例见[系统播放信息](/AIUI/api/media-system-media-session)。

## 在多个页面复用同一段界面

列表页和详情页都要显示状态标签时，可以用 WXML 命名模板统一写法。在应用根目录下创建 `templates/status.wxml`：

```xml
<template name="statusBadge">
  <text>{{label}}</text>
</template>
```

在页面的 WXML 文件顶层导入模板，再把页面数据 `statusText` 传给它：

```xml
<import src="/templates/status.wxml" />
<template is="statusBadge" data="{{label: statusText}}" />
```

如果 `statusText` 是「已完成」，页面就会显示「已完成」。其他页面可以用同一个模板传入不同文字。需要独立处理点击或保存状态的界面可以使用[自定义组件](/AIUI/framework/open-agent-format-custom-components)。

## 让图片和视频按比例显示

横图和竖图混排时，可以给缩略图统一设置宽高比。下面的样式将图片放进 16∶9 的框，按原比例缩放并裁掉超出的部分：

```css
.thumbnail {
  width: 240px;
  height: auto;
  aspect-ratio: 16 / 9;
  object-fit: cover;
}
```

图片和视频都可以用 `object-position` 调整内容的位置，例如把图片顶部对齐到框的上边缘。对于容易撑宽卡片的长链接，可以用 `overflow-wrap: break-word` 让文字换行。

需要修改图片本身时，可以用 `createImageProcessor()` 组合裁剪、旋转、缩放和灰度处理，调用 `toImageBitmap()` 时再执行。处理结果还可用 `createImageBlob()` 直接编码为图片文件，方便保存或上传。详见 [Canvas](/AIUI/api/canvas)。

## 断线后继续接收进度更新

如果服务器会主动推送任务进度，可以用 `EventSource` 接收。连接短暂中断时会自动尝试重连。下面的页面会在重连时显示提示，并在用户离开页面时关闭连接：

```javascript
export default {
  onLoad() {
    this.stream = new EventSource('https://api.example.com/tasks/progress');
    this.stream.onmessage = ({ data }) => this.setData({ progress: data });
    this.stream.onerror = () => {
      if (this.stream.readyState === EventSource.CONNECTING) {
        this.setData({ progress: '正在重新连接…' });
      }
    };
  },
  onUnload() {
    this.stream?.close();
  },
};
```

将示例地址换成自己的进度接口，并在页面上显示 `progress`。如果服务器为更新分配了事件 ID，重连时会通过 `Last-Event-ID` 告诉服务器上次收到了哪条。Web 跨域连接时，服务器需要允许这个请求头。使用 `wx.createEventSource()` 时，应用需要自行处理重连。详见 [EventSource](/AIUI/api/network-event-source)。

## 用三维图元搭建场景

用 `<box>`、`<plane>`、`<sphere>`、`<line>` 和 `<point>` 可以在页面里搭出简单的三维场景。几何尺寸用 `geometry-width`、`geometry-height` 和 `geometry-depth` 调整，细分用 `width-segments` 等属性控制，`stagemode="orbit"` 让用户拖动旋转视角：

```xml
<box width="160" height="160" geometry-width="1.4" geometry-height="0.8"
  geometry-depth="0.6" stagemode="orbit" style="color: #408cff">
  <text>预览不可用</text>
</box>
```

几何体无法渲染时，组件会显示内部的子节点。用 CSS `color` 设置底色，用 `-ink-mesh-transform` 设置初始朝向或做旋转动画。

场景里的灯光用 WXSS 配置。在 `:root` 上设置 `-ink-scene-light-ambient-intensity`、`-ink-scene-light-sky-color`、`-ink-scene-light-ground-color`、`-ink-scene-light-hemisphere-intensity`、`-ink-scene-light-direction`、`-ink-scene-light-directional-color` 和 `-ink-scene-light-directional-intensity`，可以叠加环境光、半球光和平行光。强度范围为 `0` 到 `16`，设为 `0` 即关闭对应灯光。空间 Page、glTF 模型和基础几何体共用这些灯光。

属性说明见[长方体](/AIUI/components/box)、[球体](/AIUI/components/sphere)、[平面](/AIUI/components/plane)、[线段](/AIUI/components/line)和[点标记](/AIUI/components/point)，灯光与网格动画见[属性](../1-framework/wxss/property.md)和[动画与变换](../1-framework/wxss/animation.md)。

## 用关系选择器匹配元素

`:has()` 可以按后代条件匹配元素，例如 `.card:has(.active)` 匹配内部含有 `.active` 的卡片。参数可以带前导组合器：`:has(> .open)` 匹配直接子元素，`:has(+ .next)` 匹配紧随其后的同级元素，`:has(~ .later)` 匹配其后的同级元素。

```css
.card:has(> .open) {
  border-color: #40ff5e;
}
.item + .item {
  margin-top: 8px;
}
```

相邻兄弟组合器 `+` 只命中紧接着的下一个同级元素，通用兄弟组合器 `~` 命中其后所有同级元素。`:nth-child(2n of .active, [data-pinned])` 之类的写法只统计符合条件的同级元素。`:first-of-type`、`:last-of-type`、`:nth-of-type()` 和 `:nth-last-of-type()` 按标签名计数，`:focus-within` 匹配获得焦点的元素及其祖先。

元素结构变化时，只有受影响的 `:has()` 规则会重新匹配。详见[选择器](../1-framework/wxss/selector.md)和[伪类](../1-framework/wxss/pseudo-class.md)。

## 在样式中检测功能支持

用 `CSS.supports()` 检查 AIUI 是否支持某个 WXSS 属性值或选择器，WXSS 的 `@supports` 规则使用相同的判断。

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

单参数写法可以检查声明条件或 `selector()` 查询，也可以用 `not`、`and`、`or` 和括号组合多个条件。`CSS` 与 `window.CSS` 是同一个对象。详见 [Window](/AIUI/api/window)。

## 用渐变、滤镜和分层背景丰富画面

渐变色标可以指定两个位置，`red 0% 40%` 会在两个位置之间保持红色，两种颜色共用同一位置时形成清晰的分界线。径向渐变可以用 `at` 指定中心，并显式指定圆形或椭圆形的半径。

```css
.stripes {
  background-image: linear-gradient(to right, red 0% 40%, blue 40% 100%);
}
.spotlight {
  mask-image: radial-gradient(ellipse 40% 24px at 60% 50%, white 0% 60%, transparent 100%);
}
```

`filter` 支持 `grayscale()`、`saturate()`、`sepia()`、`hue-rotate()`、`invert()`、`opacity()`、`contrast()`、`brightness()` 和 `blur()`，多个滤镜按声明顺序应用。

`background` 可以用逗号分隔多层背景，最上层写在最前面，用 `/` 把尺寸紧跟在位置之后。位置值支持贴边关键字加偏移量，例如 `right 10px bottom 5px`。详见[属性](../1-framework/wxss/property.md)和[函数](../1-framework/wxss/function.md)。

## 性能与体验

- **转头时空间画面更稳定。**全屏空间模式下，画面会在显示前按最新的头部朝向校正，减少跟随头部动作的滞后。
- **长列表与缩略图。**滚动时每帧处理量更少，Web 页面也会复用文字排版结果，跳过屏幕外的文本行。缩略图解码占用更少内存。
- **分段媒体更早开始播放。**面向 0.22 打包且包含首个完整播放片段的 AIX 应用，可以从包内首段开始播放，再按需下载后续片段。打包时仍可以选择把媒体完整保存在包内。
- **播放与录音。**切换音频来源时保留音量设置。录音可以应对短暂的处理停顿。
- **WebAssembly。**WebAssembly 与 JavaScript 之间的内存复制更少。详见 [WebAssembly](/AIUI/api/webassembly)。
- **远程音频更早开始播放。**远程 MP3 可以预取，按索引跳转时不必从头读取。
- **样式更新只重算受影响的部分。**关系选择器按组合器方向做样式失效，页面结构变化后不必重新匹配整棵组件树。
- **A2UI 流式输入更省开销。**同一段 JSONL 输入只做一次压缩，长时间流式更新更平稳。
- **智能体独立执行。**每个智能体在独立执行环境中运行，同一 Agent 的 Page 和 Agent Worker 共享一棵 OPFS 文件树，调试器可以跨进程观察运行状态。

## 更多改进

- **确认弹窗。**用 `<modal>` 在当前页面上显示确认框，例如在删除内容前请用户确认。A2UI 弹窗也使用半透明背景遮罩。
- **请求支持超时和取消。**用 `AbortSignal.timeout()` 设置等待时限，用 `AbortSignal.any()` 合并多个取消条件，也可用 `AbortSignal.abort()` 创建已取消的信号。`FormData` 保留传入的 `File` 对象，遍历表单时按需读取条目。详见 [HTTPS](/AIUI/api/network-https)。
- **WebSocket 发送与关闭。**可以直接发送类型化数组或 `DataView` 的切片。连接关闭时会报告关闭码、原因和是否正常关闭。详见 [WebSocket](../3-api/network/websocket.md)。
- **开放服务初始化错误。**等待 `createOpenAPI()` 时，如果获取服务清单或请求头失败，会抛出带数字 `code` 的 `OpenServiceError`。已有代码可以改用 `error.name` 和 `error.code` 判断原因，用 `error.message` 显示提示。详见 [Open Services](/AIUI/api/open-services)。
- **媒体接口。**包内 `.mp4` 可作为 `Blob` 导入。`wx.speech.startRecognition()` 返回 `undefined`，识别结果通过 `success` 回调接收。
- **样式与组件。**新增字间距、`font` 简写、字号关键字、`hwb()` 颜色和动画暂停控制。WXSS 支持 `:is()`、`:where()`、`:nth-last-child()` 和属性比较等选择器、逗号分隔或按视口宽高比匹配的媒体查询，以及 `place-items` 和 `place-self`。修复了选择器优先级、命名插槽、开关样式和饼图外侧数值标签的格式。
- **Canvas 和页面交互。**无效的 `setLineDash()` 参数会保留原有虚线样式，Canvas 卸载后的迟到绘制调用也能安全处理。页面事件回调保留所属页面的上下文，空查询参数与省略查询参数会按同一路由识别。
- **脚本与调试。**`Entity.matches()` 和 `Entity.closest()` 可用于匹配和查找页面元素。新增 `CustomEvent`、可修改的 `DOMRect` 和 `console.assert()`。定时器可以向回调传参，`URLSearchParams.size` 可以查询参数条数。Base64 编解码和未处理的 Promise 拒绝报告也得到改进，用 `PerformanceObserver` 可以收集性能标记与耗时记录。
- **简写与取值。**新增 `flex-flow`、`grid` 和 `grid-template` 简写，`outline-width` 支持 `thin`、`medium` 和 `thick`，`overflow` 可以用两个值分别作用于 x 轴和 y 轴，属性名不区分大小写。
- **媒体查询与 CSS 数学。**新增 `width`、`height` 和 `resolution` 视口条件与范围写法，例如 `(400px < width <= 800px)`；`@media` 支持 `and`、`or` 和 `not`；样式中可以用 `min()`、`max()` 和 `clamp()`，`calc()` 支持乘除和嵌套。
- **颜色与单位。**`rgb()` 和 `hsl()` 的空格分隔写法支持斜杠透明度，HSL 的饱和度和亮度可以写成数字或百分比；新增 `Q` 绝对单位，`opacity` 支持百分比。
- **可动画属性。**`min-width`、`max-width`、`gap`、`flex`、`grid`、`outline`、`box-shadow`、`filter` 和 `clip-path` 现在可以插值动画。
- **缓动与几何。**`linear()` 缓动函数可以写出多段线性动画；脚本中可以用 `DOMPoint` 和 `DOMQuad` 计算变换后的点和四边形边界。详见 [Window](/AIUI/api/window)。
- **查询与事件。**`querySelector()` 和 `querySelectorAll()` 支持用 `:scope` 指向当前查询根；`CustomEvent` 增加 `initCustomEvent()`，`CloseEvent` 可以直接构造。
- **A2UI 数据模型。**`updateDataModel` 省略 `value` 时会删除该字段，显式传入的 `null` 会被保留。详见 [A2UI](/AIUI/components/a2ui)。
- **样式解析更稳健。**遇到不认识的 at-rule 时可以继续解析后面的规则，`place-content` 简写同时设置两个轴的对齐方式。
- **模型与预览。**`<model>` 也可以在普通页面内显示，实时摄像头预览恢复可用。

# v0.21.0

AIUI 0.21 让智能体可以把经纬度转换成地址、为用户打开系统导航，并在 AI 生成的界面中播放视频。这次更新还带来了图片处理、条码识别和网络请求方面的新能力，同时优化了复杂界面、绘图、录音和数据保存的性能。

## 根据经纬度查询地址

已有经纬度时，可以使用 `Geocoder` 将坐标转换成城市或街道地址。例如，智能体可以根据用户提供的地点坐标显示对应地址：

```javascript
const geocoder = new Geocoder({ level: 'city', acceptLanguages: ['zh-CN'] });

try {
  const address = await geocoder.getFromLocation(30.2741, 120.1551);
  console.log(address?.formattedAddress ?? '未找到地址');
} catch (error) {
  console.error('地址查询失败：', error.message);
}
```

坐标使用 WGS-84，示例中的数字分别是纬度和经度。查询已有坐标不需要设备定位权限；地址查询能力可能因运行环境而不可用，未找到地址时返回 `null`。更多选项见 [Geocoder](../3-api/geo-data/geocoder.md)。

## 为用户打开导航

智能体可以接收一个目的地地址，并打开步行导航。例如，用户询问如何到达某个地点时，先检查设备是否支持，再发起导航：

```javascript
try {
  const capabilities = await navigator.maps.getCapabilities();
  if (capabilities.supported && capabilities.travelModes.includes('walking')) {
    const session = await navigator.maps.navigate({
      destination: { type: 'address', address: '浙江省杭州市西湖区西湖风景名胜区' },
      travelMode: 'walking',
    });
    session.finished.then((result) => console.log('导航结束：', result.reason));
  } else {
    console.log('当前设备不支持步行导航');
  }
} catch (error) {
  console.error('无法开始导航：', error.message);
}
```

导航能力和支持的出行方式因设备和运行环境而异。导航开始后，还可以更改目的地、切换出行方式或结束导航，详见[系统导航](/AIUI/api/geo-data-maps)。

## 让 AI 生成的界面播放视频

A2UI 可以根据结构化指令生成界面。现在，生成的内容中也可以包含视频，例如在天气卡片中播放天气动画。将下面的组件加入 `updateComponents.components`，并把视频文件放入应用的 `assets` 目录：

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

建议使用 H.264 编码的 MP4；视频能否播放取决于设备能力。A2UI 弹窗也新增标题、面板和关闭按钮的外观设置。完整用法见 [A2UI](/AIUI/components/a2ui)。

## 缩放图片和标记条码位置

处理头像或生成缩略图时，可以使用 `createImageBitmap()` 调整图片尺寸。下面把应用内的图片调整为 80 像素宽，并保持原始比例：

```javascript
const response = await fetch('/assets/photo.png');
const photo = await response.blob();
const bitmap = await createImageBitmap(photo, { resizeWidth: 80 });
const canvas = new Canvas(bitmap.width, bitmap.height);
canvas.getContext('2d').drawImage(bitmap, 0, 0);
bitmap.close();
```

也可以先裁剪图片，再调整尺寸，详见 [Canvas](/AIUI/api/canvas)。识别二维码或条形码时，`BarcodeDetector` 的结果现在包含边界框和四个角点，方便在原图上标记位置，详见[条码识别](/AIUI/api/device-barcode)。

## 加速重复计算

在 TypeScript 中给公开类方法加上 `@offload` 注解，可以加速符合条件的数值循环和 Canvas 绘制。下面的静态方法将大于阈值的采样值相加。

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

不能加速时默认执行原来的 JavaScript。注解、函数写法和更多场景见 [JavaScript](../0-guide/runtime/js.md)。

## 逐步更新单文件界面

支持增量更新的单文件界面可以先显示占位内容，收到结果后再更新指定区域，保留页面其余状态。例如，在页面中预留 `result` 区域，之后再提供同名更新片段：

```html
<script setup>export default {};</script>
<page><view><?marker name="result"></view></page>

<template for="result">
  <text>结果已到达</text>
</template>
```

该功能需要使用支持区域更新的单文件输入方式；普通页面的数据更新仍使用 `setData()`。详见[模板与单文件区域更新](/AIUI/framework/wxml-template)。

## 性能与体验

- **大型页面更新更快**：在包含大量未显示内容的测试场景中，数据更新处理耗时减少接近 **90%**，复杂页面可以更快响应内容变化。
- **重复读取本地数据更快**：在反复读取已保存数据的测试中，读取耗时减少约 **99%**。
- **连续保存本地数据更快**：在连续写入数据的测试中，写入调用耗时减少约 **90%**。

以上为特定场景下的基准测试结果，实际效果会因设备和应用而异。保存测试只统计写入调用，不包含后续刷新保存结果的时间。

## 更多改进

- **请求内容更容易处理**：`Request` 和 `Response` 新增 `bytes()`、`formData()` 和 `textStream()`，可以读取字节数据、表单或逐段读取文本；也支持创建 JSON、重定向和错误响应。详见 [HTTPS](/AIUI/api/network-https)。
- **请求头更易管理**：`Headers` 支持读取、修改和遍历请求头。建议使用 `get()` 读取，详见 [HTTPS](/AIUI/api/network-https)。
- **网络切换后恢复连接**：可以通过网络状态获知连接方式变化，并在请求或长连接中断后处理重连。详见[事件](/AIUI/framework/open-agent-format-page-events)。
- **退出结果更准确**：`wx.exitMiniProgram()` 根据实际退出结果调用成功或失败回调，详见[兼容 API](/AIUI/api/weixin-compatible-apis)。
- **取消请求时能收到结果**：取消尚未完成的 `wx.request()` 会调用 `fail` 和 `complete`，方便界面处理取消状态。
- **更容易发现脚本错误**：App 的 `onError` 接收未捕获的同步脚本错误。Promise 拒绝和 API 失败仍需单独处理，详见 [App](/AIUI/api/framework-app)。
- **支持 WOFF2 字体**：可以在 `@font-face` 中使用 WOFF2 格式的自定义字体。
- **交互更可靠**：改进条件显示、自定义组件生命周期、页面更新和可见溢出内容的点击处理。

# v0.20.0

AIUI 0.20.0 让智能体更方便地访问媒体库、查询权限状态、复用计算模块和调整界面。此次更新也改善了网络连接、动画播放和页面交互的稳定性。

## 访问系统媒体库

智能体可以通过 `navigator.mediaLibrary` 浏览和读取系统媒体库中的图片与音频，也可以将图片或音频保存为新资源。例如，声明 `READ_MEDIA_IMAGES` 后，可以请求授权并读取最近的图片：

```javascript
const library = navigator.mediaLibrary;
const status = await library.requestAuthorization('read', 'image');
if (status === 'granted' || status === 'limited') {
  const page = await library.list({ mediaType: 'image', limit: 20 });
  console.log(page.items, page.nextCursor);
}
```

图片和音频的读取、创建权限需要分别在 `app.json` 中声明，并取得系统授权。保存只创建新资源，不会覆盖现有资源；iOS 不支持音频媒体库操作。完整用法和平台限制见[媒体库](/AIUI/api/media-media-library)。

## 感知权限状态，给用户明确反馈

例如，用户准备使用语音功能时，智能体可以先检查麦克风权限；如果已被拒绝，就在界面上给出提示。也可以查询相机或定位权限，并在权限变化时更新界面。查询不会弹出授权界面，也不会开始录音、拍照或定位。

```javascript
const microphone = await navigator.permissions.query({ name: 'microphone' });
console.log(microphone.state); // 'granted'、'denied' 或 'prompt'
microphone.addEventListener('change', () => {
  console.log('麦克风权限：', microphone.state);
});
```

`granted` 表示允许，`denied` 表示拒绝，`prompt` 表示尚未决定。真正使用麦克风时仍需调用 `getUserMedia()`，并处理授权失败；还需在 `app.json` 中声明 `RECORD_AUDIO`。相机和定位也需要各自声明权限并调用相应 API，详见[权限状态](/AIUI/api/permissions)。

## 在应用中复用 WebAssembly 计算模块

WebAssembly（简称 Wasm）是一种可供应用加载的计算模块格式。智能体可以把已有的计算逻辑放进 Wasm 模块，再从 JavaScript 调用，例如处理传感器数据。本次更新支持更完整的模块复用、JavaScript 函数导入，以及 Memory、Table、Global 资源；原生和 Web 环境使用相同的受支持 API 子集。

将导出 `add` 函数的 `math.wasm` 放入 `assets/` 后，可在 `app.js` 中加载并复用：

```javascript
import math from './assets/math.wasm';

const { module, instance } = await WebAssembly.instantiate(math);
console.log(instance.exports.add(13, 29)); // 42

const another = await WebAssembly.instantiate(module);
console.log(another.exports.add(1, 2)); // 3
```

同时支持同步 Module/Instance 构造、`i64` BigInt，以及从有效 `application/wasm` 网络响应加载的 `compileStreaming()` / `instantiateStreaming()`。构建方式、资源配额和支持范围见 [WebAssembly](/AIUI/api/webassembly)。

## 让界面更贴合内容

### 为图片统一着色

页面上的导航图标、提示图标可以使用相同的颜色。新增的 `tint-color` 可为 SVG 和栅格图片着色，并保留原图的透明区域。

```xml
<image
  src="/assets/plane.svg"
  tint-color="#adadad"
  mode="aspectFit"
/>
```

A2UI 图片也支持 `tintColor`，以及 `contain`、`cover`、`fill` 三种 `fit`；显式 `mode` 优先。SVG 的 `--image-svg-tint` 主题颜色优先于显式着色，规则见 [Image](/AIUI/components/image) 和 [A2UI](/AIUI/components/a2ui)。

### 按页面任务调整状态栏

阅读长文本时，可以请求隐藏状态栏，为内容留出更多空间；结束阅读后再恢复默认偏好。返回状态区分请求的偏好与实际可见性，便于应用在无法控制时继续正常显示。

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

仅当前聚焦的前台 `_blank` 页面可使用此能力；偏好处理成功不保证实际显隐相同。查询状态和变化通知见 [Page](/AIUI/api/framework-page)。

## 日常体验改进

- **网络与长连接更稳定**：连续查询或接收实时消息时，取消请求会及时释放资源；修复请求名额耗尽、排队超时和 WebSocket 读写相互阻塞的问题。
- **动画在内容更新后继续播放**：页面更新文字时，GIF 可以保留播放位置和循环次数；有限循环结束后保留末帧。A2UI 更新复用相同类型的图片，减少重复加载。
- **资源和请求处理更方便**：GET/HEAD Fetch 可读取包根路径及包内 `file:///` URL；`Request` 新增 `text()`、`json()`、`arrayBuffer()` 和 `blob()`，方便检查和转换请求体。详见 [HTTPS](/AIUI/api/network-https)。
- **复杂界面显示更一致**：修复纯色背景、渐变、文本裁切、A2UI 文字和按钮字号，以及自定义组件属性初始化等问题。
- **点击反馈更准确**：指针和导航使用一致的完整 `tap` 行为，拖动、滚动、取消和非主键手势不会激活控件；窗口尺寸保持实时、只读。

## 升级时需要注意

- **拆分长时间同步计算**：每个实例默认有 2,000 ms 同步 JavaScript 执行预算；超时会中断脚本并请求关闭实例，交还控制权后的异步等待不计入。批量计算应分批并让出事件循环，详见 [JavaScript](../0-guide/runtime/js.md)。
- **保留监听器的回调引用**：事件支持 `capture`、`once`、`passive` 和 `AbortSignal`。移除时须传入原回调及相同的 capture；省略回调不再清空全部监听器，详见[事件](/AIUI/framework/open-agent-format-page-events)。
- **使用正确的模块复用入口**：`WebAssembly.validate()` 和 `compile()` 不再接收已编译 Module，请使用 `instantiate(module)`。共享内存、线程、SIMD、memory64 和 WASI 仍不可用。

# v0.19.0

AIUI 0.19.0 新增网络状态感知，并完善流式数据处理、加密、绘图、样式与动画能力。此次更新也优化了复杂页面的数据更新、资源加载和内存使用，并修复导航、生命周期、模板与基础 API 的行为。

## 开发能力

- **组件加载更明确**：组件不存在时直接报告路径错误，避免误报为默认导出错误；统一资源加载，并完善嵌套组件的路径解析。引用目录入口时应显式写出 `index`。

## API、网络与语音

- **流式数据处理更完整**：Streams 新增 `tee()`、BYOB 字节流读取、`ReadableStream.from()` 和异步迭代，完善 `pipeTo()`、`pipeThrough()` 的背压、取消和错误传播，方便把响应流接入后续处理。
- **流式文本编码**：新增 `TextEncoderStream`、`TextDecoderStream`，支持跨分片连续编码和解码；`TextEncoder.encodeInto()` 可以写入指定缓冲区，并返回实际读取和写入的数量。

  ```js
  const response = await fetch('/api/answer');
  const textStream = response.body.pipeThrough(new TextDecoderStream());
  for await (const text of textStream) {
    console.log(text);
  }
  ```

- **Web Crypto 能力补齐**：支持 SHA 摘要与 HMAC 密钥生成、导入、导出、签名和验证，并完善 `CryptoKey` 元数据、二进制切片与错误处理。
- **感知网络变化**：新增 `navigator.onLine`、`navigator.connection` 以及 `online`、`offline` 和连接 `change` 事件，可读取网络状态并在连接变化时调整界面或重试请求。
- **语音合成参数修复**：修复 `SpeechSynthesisUtterance` 构造参数的默认值。
- **能力查询更准确**：`wx.canIUse()` 按 AIUI 实际支持的函数判断能力，支持 `request` 等函数路径；未知路径、参数选项和应用自行添加的函数返回 `false`。查询结果不代表设备可用或已获得权限。

## 多媒体与绘图

- **音频播放与字幕修复**：修复设置 `currentTime` 未同步实际播放位置的问题，并保持字幕 cue 对象身份稳定。
- **导出 Canvas 与位图**：新增 `Canvas.convertToBlob()` 和 `createImageBlob()`，可把绘图或位图编码为 PNG、JPEG，用于上传、分享或保存图片。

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

- **Canvas 绘制更一致**：改进复杂文本的测量与绘制，修复 Web 端 `roundRect()` 圆角处理；绘制已关闭的 `ImageBitmap` 现在会报告错误。

## 界面与动画

- **布局与样式补齐**：新增 `text-overflow: ellipsis`，支持在尺寸和间距中使用 `calc()`；修复 `!important` 优先级与四边独立边框的绘制。
- **并发动画与生命周期**：同一元素可以同时运行多个 CSS 动画，支持 `animationstart`、`animationiteration`、`animationend`、`animationcancel` 事件；无关样式更新保留播放进度，动画替换、延迟和结束后的样式恢复更加准确。
- **文字与粒子联动**：支持由文字变化触发保留的粒子动画，并扩展二维 `transform` 与 `transform-origin` 行为。
- **CSS 随机值（实验性）**：新增 `random()`，支持指定上下界、可选步长和命名 key，为尺寸、透明度、动画时长等生成随机值。同一元素内，相同 key、范围和步长可共享结果；样式重算保持随机基值稳定，每个触发式动画重放实例拥有独立上下文，新实例不会改变已有实例。当前支持数值、长度、百分比和时间值的有限子集，不支持跨元素共享 key。

  ```css
  .particle {
    width: random(--size, 2px, 5px, 1px);
    height: random(--size, 2px, 5px, 1px);
    opacity: random(0.6, 1);
    animation-duration: random(800ms, 1200ms, 100ms);
  }
  ```

- **组件显示与输入修复**：修复投影内容中的图片、Lottie 属性解析和垂直柱状图数值标签；文本控件的输入事件通过 `event.detail.value` 提供完整内容。

## 性能与稳定性

- **数据更新与加载更高效**：缓存解析后的单文件组件、组件定义和作用域数据，优化选择器匹配、数据绑定和局部重组，减少大型页面及文本持续更新时的重复工作。
- **动画与绘图减少内存开销**：复用渲染和动画缓冲区，减少图片、Lottie、地图和图表的逐帧分配，并限制 Canvas 指令、路径和文字缓存的占用。
- **模板与回调更可靠**：修复数组 `length` 绑定、循环作用域、条件分支、`hidden` 绑定及循环节点查询；修复 `setData()` 回调重入和循环引用消息导致的栈溢出。
- **网络与基础 API 修复**：修复 URI 协议与 TLS 判断、空压缩响应体处理、流式工具调用的空 ID、定时器延迟转换和 `localStorage` 字符串转换；完善传感器未取得读数时返回 `null`、GPX 根节点校验和条码格式名称识别。

## 兼容性说明

- **首帧之后触发 ready**：Page 的 `onReady()` 和组件的 ready 生命周期在各自首帧实际呈现后触发；返回已有页面时不会重复触发。
- **导航回调反映实际结果**：`wx` 路由 API 在页面成功加载后调用 `success`；目标缺失、加载失败或没有上一页时调用 `fail`，并在结束时调用 `complete`。`wx.exitMiniProgram()` 支持省略参数。
- **录制格式检测**：`MediaRecorder.isTypeSupported()` 统一作为静态方法调用，不再通过录制实例调用。
- **语音识别权限调整**：移除独立的 `SPEECH_RECOGNITION` 权限；采集麦克风音频仍需在 `app.json` 中声明 `RECORD_AUDIO`，并满足系统授权要求。

# v0.18.0

AIUI 0.18.0 支持开发 Widget 和后台任务，并带来更多常用 Web API，以及更丰富的音频、语音、动画、滚动和绘图能力。应用在复杂页面和长时间运行时也会更加流畅、稳定。

## 开发能力

- **Widget 开发支持**：可以在 `app.json` 中声明 `1x1`、`1x2` Widget，并在 `.ink` 文件中使用 `<widget>` 编写界面。Widget 可以更新显示数据、复用已有组件和样式，并在创建、显示、隐藏和销毁时执行相应代码。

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

- **后台任务（Agent Worker）**：可以创建随智能体运行的后台脚本，用于在多个页面或 Widget 之间共享状态，或持续处理蓝牙等任务。配置字段现统一使用 `agentWorkers`，不再使用旧的 `workers` 字段。
- **模块导入更一致**：同一个模块路径可以从应用、页面和后台任务中得到一致结果，减少“在一个页面能导入、换个入口却找不到”的问题。
- **数据更新更高效**：大型页面、列表和 Widget 更新数据时，只处理真正发生变化的部分，减少等待和不必要的重新渲染。
- **可控制滚动位置**：可以读取列表当前的滚动位置和内容尺寸，并通过 `scrollTo()`、`scrollBy()` 跳转或平滑滚动；还可以在滚动中和滚动结束时执行操作。

  ```js
  const list = page.querySelector('#results');
  const result = await list.scrollTo({
    top: list.scrollHeight,
    behavior: 'smooth',
  });
  console.log(result.interrupted);
  ```

## API、网络与语音

- **更多常用 Web API**：现在可以建立实时连接、边接收边处理数据、上传文件和表单、处理 URL、生成安全随机值，以及测量一段操作所花费的时间。相关接口包括 `WebSocket`、Streams、`File`、`FormData`、`URL`、Web Crypto 和 User Timing。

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

- **地理与位置**：可以通过 `navigator.geolocation` 获取当前位置或持续接收位置变化；还可以使用 `GPXDocument` 读取、创建和导出 GPX 路线数据，用于运动记录、导航和地图路线展示。使用定位前，需要在 `app.json` 的 `permissions` 中添加 `GEOLOCATION`。

  ```js
  navigator.geolocation.getCurrentPosition((position) => {
    const { latitude, longitude } = position.coords;
    console.log('当前位置：', latitude, longitude);
  });

  const route = new GPXDocument();
  route.appendTrackPoint({ latitude: 30.2741, longitude: 120.1551 });
  route.appendTrackPoint({ latitude: 30.2792, longitude: 120.1618 });
  console.log(route.toString());
  ```

  完整用法请查看 [Geolocation](/AIUI/api/geo-data-geolocation) 和 [GPXDocument](/AIUI/api/geo-data-gpx-document)。

- **更灵活的音频处理**：通过 Web Audio 可以播放或生成声音、调节音量、添加滤波效果、读取波形和频谱，并连续播放 PCM 音频数据。

  ```js
  const context = new AudioContext();
  await context.resume();

  const oscillator = context.createOscillator();
  oscillator.frequency.value = 440;
  oscillator.connect(context.destination);
  oscillator.start();
  oscillator.stop(context.currentTime + 0.2);
  ```

- **分析麦克风声音**：可以通过 `AudioContext.createMediaStreamSource()` 把麦克风接入 Web Audio，用来制作实时音量动画、绘制波形，或根据声音控制界面。使用前需要在 `app.json` 中添加 `RECORD_AUDIO` 权限。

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

  完整用法请查看[音频处理](/AIUI/api/media-web-audio#分析麦克风输入)。

- **持续识别音频内容**：可以把录制或已有的音频逐段写入 `SpeechRecognitionSession`，持续收到最新识别文字，并随时结束或取消任务。`segmentation` 支持对象形式；应用可以用 `silenceDurationMs` 配置 VAD 判定句段结束所需的连续静音毫秒数，取值需在 `vadSilenceDuration` 给出的支持范围内。语音播报也支持直接取消。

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

- **打开 Widget**：可以使用 `window.open()` 打开已声明的 Widget。当前还不支持通过该 API 打开其他 Page。

  ```js
  window.open('widgets/weather?city=hangzhou', '_widget');
  ```

## 界面与动画

- **支持更多 Lottie 动画**：`<lottie-view>` 现在可以正确显示更多常见的形状、图片、文字、渐变、路径和遮罩动画。
- **更多样式可以添加动画**：尺寸、间距、颜色、透明度、位置、旋转和缩放等样式都可以使用 CSS transition 或 `@keyframes` 平滑变化。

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

- **Canvas 与图像能力增强**：可以读取和修改图片像素、创建可复用的位图，并更准确地绘制文字间距和经过移动、旋转或缩放的路径。

  ```js
  const canvas = page.querySelector('#preview');
  const ctx = canvas.getContext('2d');
  const pixels = ctx.createImageData(64, 64);
  pixels.data.set([255, 0, 0, 255]);
  ctx.putImageData(pixels, 0, 0);

  const bitmap = await createImageBitmap(pixels);
  ctx.drawImage(bitmap, 80, 0);
  ```

- **Widget 支持图片和 Canvas**：可以在 Widget 中展示图片，或自行绘制图标、图表和动态内容。
- **中日韩文本布局改进**：中文、日文和韩文在横向排列时的尺寸计算和换行更加准确。

## 性能与稳定性

- **复杂任务下仍保持流畅**：动画、网络请求和后台任务同时运行时，界面响应更及时；实时预览和 WebSocket 通信也更加顺畅。
- **长时间运行更省内存**：减少页面反复切换、图片和 Canvas 重复使用、网络请求以及录音录像带来的内存增长。
- **音视频更加可靠**：录制可以稳定停止，Opus 音频播放更正常，视频结束状态更准确，页面重新打开后图片也能正常加载。
- **数据绑定与滚动修复**：修复固定值绑定异常，以及动态设置 `scroll-left`、`scroll-top` 后读取结果不正确的问题。

# v0.17.0

AIUI 0.17.0 带来了更丰富的智能体界面、媒体能力、持久化文件存储与更完善的渲染诊断。此次发布尤其适合结合可穿戴交互、流式内容与原生设备能力的智能体。

## 框架
- **组件组合能力增强**：新增具名插槽，并扩展组件组合能力，使内置组件与自定义组件的布局更加灵活。
- **OPFS 持久化存储**：新增 OPFS 支持并重新组织存储 API，提供兼容浏览器的文件与可写流接口，用于持久化智能体数据。

  ```js
  const root = await navigator.storage.getDirectory();
  const file = await root.getFileHandle('session.json', { create: true });
  const writer = await file.createWritable();
  await writer.write(JSON.stringify({ completed: true }));
  await writer.close();
  ```

- **XML 解析改进**：改进 XML 解析，包括属性与文本中的实体解码，并在解码 XML 实体时保留逻辑运算符。

## 组件
- **video**：新增 `<video>` 组件，支持播放控制与线框渲染。
- **table**：新增原生 `<table>` 组件，用于呈现结构化结果。
- **streamdown**：正式支持 `<streamdown>` 渲染，当前支持以下 Markdown 语法：
  - 段落
  - 标题
  - 引用块
  - 有序列表与无序列表
  - 粗体与斜体文本
  - 代码片段
  - 公式
- **timed-text**：新增 `<timed-text>` 组件，适用于同步语音转写文本与生成式 TTS 音频体验。
- **Markdown 基础组件**：新增 `<p>`、`<header>`、`<blockquote>`、`<list>`、`<list-item>`、`<b>`、`<i>`、`<snippet>` 与 `<formula>` 组件，分别用于段落、标题、引用、列表、列表项、粗体、斜体、代码片段与公式内容。
## API
- **媒体采集与录制**：新增媒体采集与录制 API，支持拍照、音视频录制、Opus 输出、`header` 回调与语义化采集模式。

  ```js
  const media = await navigator.mediaDevices.getUserMedia({
    audio: true,
    video: true,
  });
  const recorder = new MediaRecorder(media, { mimeType: 'audio/opus' });
  recorder.start();
  ```

- **视频播放**：新增视频播放支持，包括线框渲染与原生视频渲染性能优化。

  ```js
  const video = wx.createVideoContext('briefing');
  video.play();
  ```

- **电池状态**：新增完整的 W3C Battery Status API 支持。
- **头部手势事件**：新增内置头部手势事件与状态跟踪，支持点头、摇头与手势状态变化等免手交互。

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

## 性能与兼容性
- **渲染诊断增强**：新增仅绘制阶段的脏区跟踪与 Canvas 性能指标，并补充渲染路径基准测试，帮助诊断渲染成本。
- **音频优化**：改进音频路径解析与媒体播放行为，包括 MP3 支持和首选音频格式提示。

# v0.16.0

## 框架
- **页面级环境感知**：引入页面级环境感知能力，作为运动感知与设备状态驱动体验的基础。页面可通过显式调用 `enableWorldAwareness()` 开启能力，并直接接收更高层的交互信号，而无需手动处理设备状态。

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
- **端到端流式响应**：新增端到端流式响应支持，智能体可在完整载荷返回前提前渲染或响应，适用于远程播报、渐进式文本输出等流式体验。

  ```js
  const response = await fetch(streamUrl);
  const reader = response.body.getReader();
  ```

- **响应体读取语义优化**：改进了挂起读取与 body locking 相关的响应体消费语义，使基于 `response.body` 的增量读取行为更加稳定和可预期。
- **Web API 兼容性增强**：增强 `fetch`、`Headers`、`ReadableStream` 与 `TextDecoder` 等 Web API 兼容性，进一步缩小 AIUI 智能体与浏览器式网络代码之间的差异。
- **TextDecoder 流式解码**：为 `TextDecoder` 增加 `{ stream: true }` 流式模式，支持跨 chunk 边界的增量 UTF-8 解码，避免流式文本处理中出现中间乱码。

  ```js
  const decoder = new TextDecoder();
  const text = decoder.decode(chunk, { stream: true });
  ```

## 内置组件与示例
- **音频资源路径解析优化**：改进音频资源路径解析，支持 `/assets/foo.wav` 这类以 `/` 开头的路径，使打包资源在智能体代码中的引用更加自然。

  ```js
  import { AudioPlayer } from 'audio';
  
  const player = new AudioPlayer('/assets/meditation-white-noise.wav');
  ```

- **音频示例更新**：刷新内置音频示例，更清晰地展示本地播放、短提示音与循环环境音等打包资源播放流程。
- **环境感知示例页**：新增[头部手势示例](../../samples/capabilities/pages/head-gesture/index.ink)与[方向稳定性示例](../../samples/capabilities/pages/orientation-stability-change/index.ink)页面，帮助开发者快速验证环境感知流程，并观察传感器驱动状态如何映射到 UI。
- **流式 HTTPS 示例增强**：新增更完整的[流式 HTTPS 示例页](../../samples/capabilities/pages/network_https/index.ink)，覆盖远程内容加载、结合 `TextDecoder({ stream: true })` 的文本拼接，以及相关兼容性检查。

# v0.15.0

## 路由与网络
- **重复跳转保护**：修复 `wx.navigateTo` 在目标 URL 与当前页面一致时仍重复跳转的问题。
- **请求默认值修正**：修复 `wx.request` 默认参数行为，`responseType` 默认值为 `text`，`dataType` 默认值为 `json`。

## 组件与生态
- **自定义组件支持**：支持开发与使用自定义组件，增强组件封装与复用能力。
- **第三方包接入**：支持引入第三方包，提升工程扩展性与生态兼容能力。

## 设备与感知
- **绝对方向传感器**：新增对绝对方向传感器的支持，可用于获取设备在真实空间中的方向信息。

# v0.14.0

## 布局与样式
- **文本与弹性布局增强**：补齐 `line-height` 能力，支持 `px` 和纯数字写法，并新增 `flex` 属性支持。
- **背景与裁剪能力扩展**：支持 CSS `background` 图片与渐变，同时补充 `clip-path`、`mask-image` 和 `mask-mode` 等样式能力。

## 开发与运行时
- **TypeScript 工程支持**：完善 TypeScript 使用体验，覆盖单文件组件、页面与模块等典型场景。
- **设备环境信息补充**：支持通过 `navigator` 获取 `region`（海外或中国大陆）与 `language`，便于按地域和语言做运行时适配。
- **帧调度能力接入**：支持 `requestAnimationFrame`，以获得设备可提供的最高可用帧率。

## 多媒体与性能
- **拍照预览可控**：`takePhoto` 新增 `enableSystemPreview=false` 配置，可按需关闭系统预览。
- **渲染与音频性能优化**：优化 `canvas drawImage` 与 `Sound` 播放表现，提升图像绘制和音频播放效率。

## 稳定性修复
- **存储行为修正**：修复更新包版本后 `localStorage` 仍可延续使用的问题。

# v0.1.1

## 运行时 API
- **设备序列号**：增加 `navigator.getDeviceSerialNumber()`，用于获取设备 SN 号。
- **设备标识信息**：增加 `navigator.userAgent`，返回设备与版本信息。
- **音频流式播放**：`AudioPlayer` 增加对 Opus 流式播放的支持，可通过显式声明 `format: 'ogg_opus'` 追加 Ogg 容器封装的 Opus 音频流。

## UI 渲染
- **固定定位**：CSS 新增支持 `position: fixed`，满足悬浮与固定布局场景。

## 组件与图表
- **scroll-view**：修复组件渲染问题，提升滚动容器显示稳定性。
- **chart**：修复若干图表组件问题，优化渲染与使用体验。

# v0.1.0

## 跨平台运行
- **多平台支持**：支持 Android / iOS / macOS / Web 多平台环境的加载与运行，确保跨端一致性。

## AI 能力
- **语音交互**：支持 ASR 语音识别与 TTS 语音播报。
- **智能对话**：支持 LLM 模型调用，具备多轮对话的上下文保持能力。

## 设备与感知
- **设备能力**：支持 Bluetooth 蓝牙连接与 Barcode 扫码功能。
- **IMU 感知**：支持加速度计与陀螺仪的实时数据采集与姿态变化感知。

## 业务组件
- **calendar、card**：新增日历与卡片业务组件，增强场景展示能力。

## UI 渲染
- **自定义字体**：支持通过 CSS 导入与应用自定义字体，提升界面个性化表现。

## 多媒体能力
- **Sound**：专为播放音效设计，支持低延迟的音频反馈。

## 场景交互
- **导航机制**：支持卡片式页面的进入与切换逻辑。
- **退出机制**：支持双击退出或越界退出等系统级交互。
- **资源加载**：支持通过 ESM 方式导入图片、音频（Sound）等静态资源，确保路径解析正确。

# v0.0.0（内测版本）

## 核心框架
- **生命周期管理**：完整覆盖从初始化、渲染到销毁的生命周期流程。
- **应用模型**：支持 App / Page 级加载与页面跳转机制。
- **模块注册**：全面支持 ES Module 与 export default 注册机制。
- **.ink 组件**：支持单文件组件（SFC）运行，提供完整的组件生命周期。

## UI 渲染与布局
- **渲染性能**：基于 Skia 提供高性能渲染效果。
- **布局能力**：提供完善的 Flexbox 布局支持。
- **样式动画**：支持 Transform、基础样式属性及动画效果。

## 组件库
- **基础组件**：提供 view、text、button 等基础渲染组件。
- **图形组件**：支持 image、canvas、简单的 chart（包括折线图和区域图）。
    - *已知问题：PNG 图片动画在 Glasses 端暂未生效。*

## 运行时 API
- **网络通信**：支持 fetch、WebSocket 以及 SSE（Server-Sent Events）。
- **数据存储**：支持 localStorage 与 wx.storage 存储接口。
- **多媒体能力**：接入 Recorder 录音、Camera 相机等权限管理与调用。

## 开发工具与工程化
- **.aix 打包**：支持工程的打包构建与分发加载。
- **调试编辑**：提供在线调试、代码编辑以及构建导出等全链路开发工具。

## 版本说明
- AIUI 初始内测版本发布。
- 建立基础框架架构与组件规范。
- 完成核心运行时 API 的初步接入。
