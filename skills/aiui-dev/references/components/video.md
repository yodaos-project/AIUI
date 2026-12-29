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

Save an H.264 video as `assets/clip.mp4`. In `pages/index/index.ink`, import the named `path` for a portable playback source. Without import attributes, the default export is a `Blob`, which you cannot bind directly to `src`.

```javascript
import { path as clip } from '../../assets/clip.mp4';

export default {
  data: { clip },
};
```

```xml
<video src="{{clip}}" preload="metadata"></video>
```

If the source loader supports typed media imports, you can replace the import above with the following line. The `type: 'video'` default export is a playback source string. The optional `progressive: 'prefer'` hint requests progressive playback optimization for packaged H.264 MP4 files.

```javascript
import clip from '../../assets/clip.mp4' with { type: 'video', progressive: 'prefer' };
```

If source preview rejects `type: 'video'`, switch to the [named `path` import](../framework.md#bundled-media). Omitting `progressive` alone leaves the typed import in place.

In TypeScript, use `path` directly. Apply `String()` only to the typed default export when the declaration infers a `Blob`.

```ts
import clip from '../../assets/clip.mp4' with { type: 'video' };

export default {
  data: { clip: String(clip) },
};
```

## Properties

| Property | Type | Default | Description |
| --- | --- | --- | --- |
| `src` | String | `""` | Accepts relative paths, application-root paths, HTTP/HTTPS URLs, the named `path` export, or the default export of a `type: 'video'` import. |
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

For packaged paths and network URLs, see [resources](../framework.md#modules-components-and-resources).
