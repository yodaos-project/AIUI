# LottieView Lottie Animation

The `lottie-view` component is used to render Lottie animations, a JSON-based animation format exported from After Effects.

## Usage

```xml
<lottie-view
  src="/assets/animation.json"
  autoplay="true"
  loop="true"
  speed="1.0"
  width="200"
  height="200"
></lottie-view>
```

## Properties

| Property | Type | Description | Default |
|-----------|------|-------------|---------|
| `src` | String | Path or URL of a Lottie JSON file or `.lottie` archive. | `""` |
| `autoplay` | Boolean | Whether to automatically start playback after loading is complete. The `auto-play` alias is also accepted. | `true` |
| `loop` | Boolean | Whether to loop the animation after it reaches the end. | `true` |
| `speed` | Number | The animation playback speed multiplier (for example, `1.0` is normal speed). | `1.0` |
| `progress` | Number | The current progress to display, clamped to `0.0` through `1.0`. When set, the component shows that static frame instead of autoplaying. | `None` |

## Events

Currently, the `lottie-view` component does not expose public events to WXML/JS and mainly handles loading-related events internally.

See [Assets](/AIUI/framework/open-agent-format-assets) for local paths, network URLs, external images, and `.lottie` archives.

## Bind attributes in slots

When content is projected through custom-component slots or templates, bound attributes such as `src` use the current resolved values. Updating resource addresses or display settings with `setData()` updates projected content without recreating the entire component.
