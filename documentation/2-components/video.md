# Video 视频

`video` 用于播放视频资源，并根据页面和视口可见性自动暂停或恢复播放。

## 播放视频

```xml
<video
  id="preview"
  src="https://example.com/video.mp4"
  poster="/assets/poster.jpg"
  autoplay="true"
  object-fit="contain"
  bindtimeupdate="handleTimeUpdate"
  bindended="handleEnded"
></video>
```

## 播放包内视频

使用类型化视频导入可以直接把播放来源字符串交给 `<video>` 的 `src`：

```javascript
import clip from '../assets/clip.mp4' with { type: 'video', progressive: 'prefer' };
import clipBlob from '../assets/clip.mp4'; // ordinary import: Blob

console.log(clipBlob instanceof Blob); // true

export default {
  data: { clip },
};
```

```xml
<video src="{{clip}}" preload="metadata"></video>
```

`with { type: 'video' }` 的默认导出是播放来源字符串，可以直接赋给 `<video src>`，在源码预览和打包后都可使用。

普通导入的 `clipBlob` 仍是 `Blob`，不能直接作为字符串 `src` 使用。`progressive: 'prefer'` 是可选的打包播放优化提示；无论是否声明，都直接传递默认导出。

TypeScript 中，需要字符串时，对类型化的默认导出使用 `String()`，或使用 `path` 命名导出。

```ts
import clip from '../assets/clip.mp4' with { type: 'video' };

export default {
  data: { clipSrc: String(clip) }, // bind to <video src>
};
```

## 预览实时相机画面

在 `app.json` 中声明 `CAMERA`。将按钮绑定到 `startPreview`，并把相机流的对象 URL 作为视频来源：

```xml
<video ink:if="{{previewUrl}}" src="{{previewUrl}}" autoplay muted />
```

```javascript
export default {
  data: { previewUrl: '' },

  async startPreview() {
    if (this.previewRequest || this.cameraStream) return;
    const request = {};
    this.previewRequest = request;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      if (this.previewRequest !== request) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      this.cameraStream = stream;
      this.cameraURL = URL.createObjectURL(stream);
      this.setData({ previewUrl: this.cameraURL });
    } finally {
      if (this.previewRequest === request) this.previewRequest = null;
    }
  },

  onUnload() {
    this.previewRequest = null;
    this.cameraStream?.getTracks().forEach((track) => track.stop());
    if (this.cameraURL) URL.revokeObjectURL(this.cameraURL);
  },
};
```

在 Page 中使用此示例，并在按钮回调中处理授权失败。离开页面时停止轨道并释放对象 URL。详见[媒体采集](/AIUI/api/media-media-capture)。

使用 WXSS 的 `object-fit` 与 `object-position` 控制页内视频画面和封面的排版。详见 [WXSS 属性](/AIUI/framework/wxss-property)。

## 属性

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `src` | String | `""` | 视频资源地址。支持相对路径、包根路径、HTTP/HTTPS URL，以及 `type: 'video'` 类型化导入得到的来源字符串。 |
| `poster` | String | `""` | 视频画面可用前显示的图片。 |
| `autoplay` | Boolean | `false` | 是否自动播放。 |
| `loop` | Boolean | `false` | 是否循环播放。 |
| `muted` | Boolean | `false` | 是否静音。 |
| `volume` | Number | `1` | 音量，限制在 `0` 至 `1`。 |
| `playback-rate` | Number | `1` | 播放速率。 |
| `start-time` | Number | `0` | 初始播放位置，单位为秒。 |
| `preload` | String | `metadata` | 预加载策略：`none`、`metadata` 或 `auto`。 |
| `object-fit` | String | `contain` | 画面填充方式：`contain`、`cover` 或 `fill`。 |
| `render-mode` | String | `normal` | 设置为 `wireframe` 时启用线框预览。 |

线框模式还支持 `wireframe-threshold`、`wireframe-thickness`、`wireframe-invert` 和 `wireframe-quality`。

## 事件

通过 `bind<event>` 或 `catch<event>` 监听 `loadstart`、`loadedmetadata`、`canplay`、`play`、`playing`、`pause`、`waiting`、`stalled`、`seeking`、`seeked`、`timeupdate`、`ended`、`volumechange`、`ratechange` 和 `error`。`timeupdate` 返回 `{ currentTime }`，`error` 返回 `{ message }`。

本地路径、网络 URL 和 Object URL 的支持规则请查看[资源（Assets）](/AIUI/framework/open-agent-format-assets)。类型化导入和 TypeScript 注意事项请查看[模块](/AIUI/framework/open-agent-format-module)。
