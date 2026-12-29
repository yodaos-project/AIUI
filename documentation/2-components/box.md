# Box 长方体

`<box>` 在页面中显示一个长方体。调整三个几何尺寸可以改变它的长、宽、高比例。

## 显示长方体

```xml
<box width="160" height="160" geometry-width="1.4" geometry-height="0.8"
  geometry-depth="0.6" width-segments="3" stagemode="orbit" style="color: #408cff">
  <text>预览不可用</text>
</box>
```

`width` 和 `height` 是预览框的逻辑像素尺寸，默认 300 × 150。WXSS 中的 `width` 和 `height` 优先于这两个属性。几何体无法渲染时，组件会显示子节点作为替代内容。

## 调整长宽高

`geometry-width`、`geometry-height` 和 `geometry-depth` 分别设置沿 X、Y、Z 轴的长度，默认都是 1 场景单位。几何尺寸的范围是 0.001 到 10000 场景单位，无效值使用默认值。预览框会容纳整个长方体。

`width-segments`、`height-segments` 和 `depth-segments` 设置三个轴上的细分段数，默认都是 1，范围是 1 到 64，超出范围时取最接近的边界值。

## 让用户转动长方体

给组件添加 `stagemode="orbit"`，用户拖动即可改变观察角度。

## 属性

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `width` | Number | `300` | 预览框宽度，单位为逻辑像素。 |
| `height` | Number | `150` | 预览框高度，单位为逻辑像素。 |
| `stagemode` | String | — | 设为 `orbit` 后可拖动旋转长方体。 |
| `geometry-width` | Number | `1` | 沿 X 轴的长度，单位为场景单位。 |
| `geometry-height` | Number | `1` | 沿 Y 轴的长度，单位为场景单位。 |
| `geometry-depth` | Number | `1` | 沿 Z 轴的长度，单位为场景单位。 |
| `width-segments` | Number | `1` | 沿 X 轴的细分段数，范围为 1 到 64。 |
| `height-segments` | Number | `1` | 沿 Y 轴的细分段数，范围为 1 到 64。 |
| `depth-segments` | Number | `1` | 沿 Z 轴的细分段数，范围为 1 到 64。 |

## 样式

用 CSS `color` 设置长方体底色。用 `-ink-mesh-transform: rotateY(30deg)` 设置初始朝向。

灯光与网格动画见[WXSS 属性](../1-framework/wxss/property.md)和[动画与变换](../1-framework/wxss/animation.md)。

其他几何体见[球体](/AIUI/components/sphere)、[平面](/AIUI/components/plane)、[线段](/AIUI/components/line)和[点标记](/AIUI/components/point)。
