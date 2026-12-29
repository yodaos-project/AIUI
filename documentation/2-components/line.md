# Line 线段

`<line>` 用带厚度的线段连接三维坐标点。

## 显示线段

```xml
<line width="160" height="100" points="[[-0.5,-0.25,0],[0,0.4,0.2],[0.5,-0.25,0]]"
  line-width="0.08" closed style="color: #d6afff" />
```

`width` 和 `height` 是预览框的逻辑像素尺寸，默认 300 × 150。WXSS 中的 `width` 和 `height` 优先于这两个属性。几何体无法渲染时，组件会显示子节点作为替代内容。

## 设置折线

`points` 是包含 2 到 128 组 `[x, y, z]` 坐标的 JSON 数组。坐标以场景单位表示，Y 轴向上，每个坐标值的范围为 −10000 到 10000，并且至少需要两个互不相同的点。把 `points` 绑定到页面数据时，传入 JSON 字符串。无效的坐标列表或线宽使用默认值。

`closed` 默认为 `false`。至少有三个点时，设为 `true` 会把尾点与首点连起来。

## 属性

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `width` | Number | `300` | 预览框宽度，单位为逻辑像素。 |
| `height` | Number | `150` | 预览框高度，单位为逻辑像素。 |
| `stagemode` | String | — | 设为 `orbit` 后可拖动旋转线段。 |
| `points` | String | `[[-0.5,0,0],[0.5,0,0]]` | JSON 数组，包含 2 到 128 组 `[x, y, z]` 坐标。 |
| `line-width` | Number | `0.05` | 线段厚度，范围为 0.001 到 10000 场景单位。 |
| `closed` | Boolean | `false` | 至少有三个点时，将尾点与首点连起来。 |

## 样式

用 CSS `color` 设置线条的底色。使用 `transform: rotateZ(...)` 在页面平面内旋转。

灯光与网格动画见[WXSS 属性](../1-framework/wxss/property.md)和[动画与变换](../1-framework/wxss/animation.md)。

其他几何体见[长方体](/AIUI/components/box)、[球体](/AIUI/components/sphere)、[平面](/AIUI/components/plane)和[点标记](/AIUI/components/point)。
