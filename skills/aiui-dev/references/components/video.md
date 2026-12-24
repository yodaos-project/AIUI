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

On `with { type: 'video' }` imports, the default export is a playback source string that can be assigned directly to `<video src>`, in source preview and after packaging:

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

An ordinary untyped import returns a `Blob` and is not directly assignable to the string `src`. `progressive: 'prefer'` is an optional hint for packaged playback optimization; pass the default export directly to `src` either way.

In TypeScript, when a string is required, use `String()` on the typed default export or the named `path` export.

```ts
import clip from '../assets/clip.mp4' with { type: 'video' };

export default {
  data: { clipSrc: String(clip) }, // bind to <video src>
};
```

## Properties

| Property | Type | Default | Description |
| --- | --- | --- | --- |
| `src` | String | `""` | Video resource URL or path. Accepts network URLs, local paths, and playback source strings from `type: 'video'` imports. |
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
