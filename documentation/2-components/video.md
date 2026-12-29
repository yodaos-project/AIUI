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

将 H.264 视频保存为 `assets/clip.mp4`。在 `pages/index/index.ink` 中导入 `path`，即可在 AIUI 0.22.0 及更高版本中绑定视频地址。普通导入的默认导出是 `Blob`，不能直接绑定到 `src`。

```javascript
import { path as clip } from '../../assets/clip.mp4';

export default {
  data: { clip },
};
```

```xml
<video src="{{clip}}" preload="metadata"></video>
```

从 AIUI 0.22.1 起，可以将上面的 `import` 行替换为以下写法。`type: 'video'` 的默认导出是播放来源字符串。可选的 `progressive: 'prefer'` 提示打包工具为 H.264 MP4 优化分段播放。

```javascript
import clip from '../../assets/clip.mp4' with { type: 'video', progressive: 'prefer' };
```

在 0.22.0 上预览源码时，请保留 `path` 写法。即使去掉 `progressive`，类型化导入也会导致页面启动失败。

在 TypeScript 中，可直接使用 `path`。如果使用 0.22.1 及更高版本的类型化导入，可用 `String()` 转换默认导出。

```ts
import clip from '../../assets/clip.mp4' with { type: 'video' };

export default {
  data: { clip: String(clip) },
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

使用 WXSS 的 `object-fit` 与 `object-position` 控制页内视频画面和封面的排版。详见 [WXSS 属性](../1-framework/wxss/property.md)。

## 属性

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `src` | String | `""` | 支持相对路径、包根路径、HTTP/HTTPS URL 和视频文件的 `path` 命名导出。AIUI 0.22.1 起还支持 `type: 'video'` 导入的默认导出。 |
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
