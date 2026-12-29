# Video

`video` plays video resources and automatically pauses or resumes playback with page and viewport visibility.

## Play a Video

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

## Play Bundled Video

Save an H.264 video as `assets/clip.mp4`. In `pages/index/index.ink`, import `path` to bind the video source on AIUI 0.22.0 and later. Without import attributes, the default export is a `Blob`, which you cannot bind directly to `src`.

```javascript
import { path as clip } from '../../assets/clip.mp4';

export default {
  data: { clip },
};
```

```xml
<video src="{{clip}}" preload="metadata"></video>
```

On AIUI 0.22.1 and later, you can replace the `import` line with the following statement. The `type: 'video'` default export is a playback source string. The optional `progressive: 'prefer'` hint requests progressive playback optimization for packaged H.264 MP4 files.

```javascript
import clip from '../../assets/clip.mp4' with { type: 'video', progressive: 'prefer' };
```

Keep the `path` import for 0.22.0. Typed imports prevent the source preview from starting even if you omit `progressive`.

In TypeScript, use `path` directly. For typed imports on 0.22.1 or later, convert the default export with `String()`.

```ts
import clip from '../../assets/clip.mp4' with { type: 'video' };

export default {
  data: { clip: String(clip) },
};
```

## Preview live camera video

Declare `CAMERA` in `app.json`. Bind a button to `startPreview` and use the stream's object URL as the video source:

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

Render this example from a Page, and handle permission errors in the button handler. Stop the stream tracks and revoke its URL when leaving. See [Media Capture](/AIUI/api/media-media-capture).

Use WXSS `object-fit` and `object-position` to control how inline frames and posters fit. See [WXSS properties](../1-framework/wxss/property.en-US.md).

## Properties

| Property | Type | Default | Description |
| --- | --- | --- | --- |
| `src` | String | `""` | Accepts relative paths, application-root paths, HTTP/HTTPS URLs, and the named `path` export. AIUI 0.22.1 and later also accept the default export of a `type: 'video'` import. |
| `poster` | String | `""` | Image shown before video frames are available. |
| `autoplay` | Boolean | `false` | Whether playback starts automatically. |
| `loop` | Boolean | `false` | Whether playback loops. |
| `muted` | Boolean | `false` | Whether audio is muted. |
| `volume` | Number | `1` | Volume clamped to `0` through `1`. |
| `playback-rate` | Number | `1` | Playback rate. |
| `start-time` | Number | `0` | Initial playback position in seconds. |
| `preload` | String | `metadata` | Preload policy: `none`, `metadata`, or `auto`. |
| `object-fit` | String | `contain` | Frame fitting: `contain`, `cover`, or `fill`. |
| `render-mode` | String | `normal` | Set to `wireframe` to enable wireframe preview. |

Wireframe mode also supports `wireframe-threshold`, `wireframe-thickness`, `wireframe-invert`, and `wireframe-quality`.

## Events

Use `bind<event>` or `catch<event>` for `loadstart`, `loadedmetadata`, `canplay`, `play`, `playing`, `pause`, `waiting`, `stalled`, `seeking`, `seeked`, `timeupdate`, `ended`, `volumechange`, `ratechange`, and `error`. `timeupdate` returns `{ currentTime }`; `error` returns `{ message }`.

See [Assets](/AIUI/framework/open-agent-format-assets) for local paths, network URLs, and object URL support. See [Modules](/AIUI/framework/open-agent-format-module) for typed imports and TypeScript notes.
