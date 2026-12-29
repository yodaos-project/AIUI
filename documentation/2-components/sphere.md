# Sphere 球体

`<sphere>` 在页面中显示一个球体，或只显示球面的一部分。

## 显示球体

```xml
<sphere width="140" height="140" radius="0.6" width-segments="32"
  height-segments="16" phi-length="240deg" theta-length="120deg" stagemode="orbit"
  style="color: #ed6b42" />
```

`width` 和 `height` 是预览框的逻辑像素尺寸，默认 300 × 150。WXSS 中的 `width` 和 `height` 优先于这两个属性。几何体无法渲染时，组件会显示子节点作为替代内容。预览框按统一比例缩放几何体。

## 只显示部分球面

`phi-start` 和 `phi-length` 控制经度范围，`theta-start` 和 `theta-length` 控制极角范围。角度可以写成纯数字（弧度），也可以带 `deg`、`rad` 或 `turn` 单位。扫过的角度至少为 0.0001 弧度，局部球面的切口保持敞开。无效的尺寸和角度使用默认值。

## 属性

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `width` | Number | `300` | 预览框宽度，单位为逻辑像素。 |
| `height` | Number | `150` | 预览框高度，单位为逻辑像素。 |
| `stagemode` | String | — | 设为 `orbit` 后可拖动旋转球体。 |
| `radius` | Number | `0.5` | 半径，范围为 0.001 到 10000 场景单位。 |
| `width-segments` | Number | `24` | 经向细分段数，范围为 3 到 64。 |
| `height-segments` | Number | `12` | 纬向细分段数，范围为 2 到 64。 |
| `phi-start` | Number | `0` | 起始经角。从 −X 轴起算，朝 +Z 轴递增。 |
| `phi-length` | Number | `2π` | 经向扫过的角度，最大为一整圈。 |
| `theta-start` | Number | `0` | 从 +Y 轴起算的起始极角。 |
| `theta-length` | Number | `π` | 极角扫过的范围，上限为到 −Y 轴的剩余角度。 |

## 样式

用 CSS `color` 设置球面的底色。

灯光与网格动画见[WXSS 属性](../1-framework/wxss/property.md)和[动画与变换](../1-framework/wxss/animation.md)。

其他几何体见[长方体](/AIUI/components/box)、[平面](/AIUI/components/plane)、[线段](/AIUI/components/line)和[点标记](/AIUI/components/point)。
