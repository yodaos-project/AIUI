# Point 点标记

`<point>` 在三维预览框中心显示一个球形标记。

## 显示点标记

```xml
<point width="80" height="80" size="0.3" width-segments="16" height-segments="8"
  style="color: #ff91a9" />
```

`width` 和 `height` 是预览框的逻辑像素尺寸，默认 300 × 150。WXSS 中的 `width` 和 `height` 优先于这两个属性。几何体无法渲染时，组件会显示子节点作为替代内容。

## 调整标记大小

`size` 是标记的直径，范围为 0.001 到 10000 场景单位，无效值使用默认值。增大直径会让标记变大，直到几何体填满预览框。

`width-segments` 和 `height-segments` 设置经向和纬向的细分段数，默认分别是 24 和 12，范围分别是 3 到 64 和 2 到 64，超出范围时取最接近的边界值。

## 属性

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `width` | Number | `300` | 预览框宽度，单位为逻辑像素。 |
| `height` | Number | `150` | 预览框高度，单位为逻辑像素。 |
| `stagemode` | String | — | 设为 `orbit` 后可拖动旋转点标记。 |
| `size` | Number | `0.09` | 标记直径，范围为 0.001 到 10000 场景单位。 |
| `width-segments` | Number | `24` | 经向细分段数，范围为 3 到 64。 |
| `height-segments` | Number | `12` | 纬向细分段数，范围为 2 到 64。 |

## 样式

用 CSS `color` 设置标记的底色。用 `transform: scale(...)` 在页面内缩放标记。

灯光与网格动画见[WXSS 属性](../1-framework/wxss/property.md)和[动画与变换](../1-framework/wxss/animation.md)。

其他几何体见[长方体](/AIUI/components/box)、[球体](/AIUI/components/sphere)、[平面](/AIUI/components/plane)和[线段](/AIUI/components/line)。
