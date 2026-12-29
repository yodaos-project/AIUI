# Plane 平面

`<plane>` 在页面的 XY 平面上显示一个矩形，默认正反两面都可见。

## 显示平面

```xml
<plane width="160" height="140" geometry-width="1.6" geometry-height="0.8"
  width-segments="4" height-segments="2"
  style="color: #70e8c1; -ink-mesh-transform: rotateX(45deg)" />
```

`width` 和 `height` 是预览框的逻辑像素尺寸，默认 300 × 150。WXSS 中的 `width` 和 `height` 优先于这两个属性。几何体无法渲染时，组件会显示子节点作为替代内容。

## 调整大小和细分

`geometry-width` 和 `geometry-height` 设置平面在 X、Y 轴上的长度，默认都是 1 场景单位。几何尺寸的范围是 0.001 到 10000 场景单位，无效值使用默认值。

`width-segments` 和 `height-segments` 设置两个轴上的细分段数，默认都是 1，范围是 1 到 64，超出范围时取最接近的边界值。

## 只显示正面

`double-sided` 默认为 `true`。设为 `false` 时只显示朝向 +Z 的正面。

## 属性

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `width` | Number | `300` | 预览框宽度，单位为逻辑像素。 |
| `height` | Number | `150` | 预览框高度，单位为逻辑像素。 |
| `stagemode` | String | — | 设为 `orbit` 后可拖动旋转平面。 |
| `geometry-width` | Number | `1` | 沿 X 轴的长度，单位为场景单位。 |
| `geometry-height` | Number | `1` | 沿 Y 轴的长度，单位为场景单位。 |
| `width-segments` | Number | `1` | 沿 X 轴的细分段数，范围为 1 到 64。 |
| `height-segments` | Number | `1` | 沿 Y 轴的细分段数，范围为 1 到 64。 |
| `double-sided` | Boolean | `true` | 设为 `false` 时仅显示朝向 +Z 的正面。 |

## 样式

用 CSS `color` 设置平面的底色。给 `-ink-mesh-transform` 添加动画，可让平面绕中心倾斜。

灯光与网格动画见[WXSS 属性](../1-framework/wxss/property.md)和[动画与变换](../1-framework/wxss/animation.md)。

其他几何体见[长方体](/AIUI/components/box)、[球体](/AIUI/components/sphere)、[线段](/AIUI/components/line)和[点标记](/AIUI/components/point)。
