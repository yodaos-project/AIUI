# 属性 (Properties)

WXSS 支持以下常用属性，具体范围与浏览器 CSS 不完全相同。

属性名在解析时按 ASCII 大小写不敏感处理，`WIDTH` 与 `width` 等价；自定义属性（`--name`）的名称仍然区分大小写。`word-wrap` 是 `overflow-wrap` 的别名。

## 1. 布局与定位

### Flexbox 布局 (推荐)
Flex 是智能体界面开发的首选布局方式。

```css
.container {
  display: flex;
  flex-direction: column; /* 垂直排列 */
  justify-content: center; /* 水平居中 */
  align-items: center;     /* 垂直居中 */
  height: 400rpx;
}

.item {
  flex: 1; /* 自动撑满剩余空间 */
}
```

用 `place-items: start end` 同时设置 `align-items` 和 `justify-items`。单个元素可用 `place-self` 设置 `align-self` 和 `justify-self`。单个值会用于两个方向。Flex 布局使用其中的 `align-*` 值。

#### 流向简写 `flex-flow`

`flex-flow` 在一条声明中同时设置 `flex-direction` 和 `flex-wrap`。两个成员都可以省略且顺序任意，`flex-flow: row wrap`、`flex-flow: wrap row`、`flex-flow: row` 和 `flex-flow: wrap` 都合法；每个成员最多出现一次，因此 `flex-flow: row column` 非法。

被省略的成员会重置为引擎的初始值，而不是保持不变。运行时的 `flex-direction` 初始值是 `column` 而不是浏览器的 `row`，因此 `flex-flow: wrap` 会解析为 `flex-direction: column` 加 `flex-wrap: wrap`。因为重置本身仍然是一次声明，简写会覆盖它省略成员上更早的长属性：

```css
.list {
  flex-wrap: wrap;
  flex-flow: row; /* 同时把 flex-wrap 重置为 nowrap */
}
```

关键字区分大小写，`inherit`、`initial` 等 CSS 全局关键字暂不支持。

### Grid 布局

`grid-template: 40px / 1fr 1fr` 中斜杠前设置行，斜杠后设置列，`grid-template: none` 清除显式轨道。`grid` 还会重置隐式轨道尺寸和自动放置方式：

```css
.grid {
  display: grid;
  grid-template: 40px / 1fr 1fr;
}

.dense {
  grid: auto-flow dense 40px / 1fr 1fr;
}
```

`grid-auto-flow` 中的 `dense` 会填补前面的空位，可以写在 `row` 或 `column` 的前后；单独写 `dense` 时按行放置。

用 `place-content` 同时设置 `align-content` 和 `justify-content`，单个值会用于两个方向：

```css
.grid {
  place-content: start center;
}
```

### 定位 (Position)
用于精确控制元素在屏幕上的位置。

```css
.sticky-header {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  z-index: 100;
}

.absolute-icon {
  position: absolute;
  right: 20rpx;
  bottom: 20rpx;
}
```

`z-index` 目前只写入计算样式数据，还不会影响真实的层叠顺序或子元素绘制顺序。需要控制上下关系时，请调整元素的排列顺序或使用定位。

## 2. 盒模型

### 尺寸与边距
控制元素的空间占用。

```css
.box {
  width: 200rpx;
  height: 200rpx;
  margin: 20rpx auto; /* 上下20rpx，左右自动居中 */
  padding: 30rpx;
  box-sizing: border-box; /* 宽度包含 padding 和 border */
}
```

#### 溢出 `overflow`

`overflow` 接受 `visible`、`clip` 和 `hidden`。写一个值时两个轴共用该值，写两个值时依次用于 x 轴和 y 轴：

```css
.scroll-area {
  overflow: hidden; /* 两个轴共用 */
}

.panels {
  overflow: hidden clip; /* 依次用于 x 轴和 y 轴 */
}
```

无效取值会丢弃整条声明，`auto` 和 `scroll` 暂不支持。

### 设置媒体比例与对齐

用 `aspect-ratio` 从已知尺寸推算另一条自动尺寸。`2` 等价于 `2 / 1`，`auto` 使用组件的自然尺寸。`max-height` 等约束仍然生效。

```css
.thumbnail {
  width: 240px;
  height: auto;
  aspect-ratio: 16 / 9;
  object-fit: cover;
  object-position: center top;
}
```

图片、页内视频和视频封面支持 `fill`、`contain`、`cover`、`none` 和 `scale-down`。`none` 使用原始尺寸，`scale-down` 只在超出框时等比缩小。`object-position` 控制缩放后的内容在框内的位置。

`object-position` 与 `background-position` 使用同一套位置语法，写法见[背景简写与位置](#背景简写与位置)。

### 边框与圆角
控制元素的边框视觉效果。

```css
.card {
  border: 1px solid #eee;
  border-radius: 12rpx; /* 圆角 */
  background-color: #fff;
}
```

`border-width` 支持非负长度、零以及 `thin` / `medium` / `thick`（分别等于 1px / 3px / 5px），不支持百分比。

## 3. 排版与文本

### 基础文字样式

```css
.title {
  font-size: 36rpx;
  font-weight: bold;
  color: #333;
  text-align: center;
}
```

用 `font` 一次设置字号、字体以及可选的样式、字重和行高，例如 `font: italic 600 16px/1.4 sans-serif`。`font-size` 支持 `xx-small` 到 `xxx-large`，以及相对父元素的 `smaller` 和 `larger`。用 `letter-spacing` 设置字间距，用 `overflow-wrap: break-word` 让长字符串换行。`word-wrap` 是 `overflow-wrap` 的别名。

### 文本溢出处理
处理长文本的截断。

```css
.single-line-ellipsis {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis; /* 单行超出显示省略号 */
}
```

## 4. 视觉与装饰

### 阴影与透明度

```css
.button {
  box-shadow: 0 4rpx 8rpx rgba(0, 0, 0, 0.1);
  opacity: 0.9;
}
```

`opacity` 也接受百分比，`opacity: 50%` 等价于 `opacity: 0.5`。

### 描边 (Outline)

`outline-width`、`outline-style`、`outline-color` 和 `outline-offset` 只影响绘制，不参与布局。`outline-width` 接受非负长度，也接受 `thin` / `medium` / `thick`（分别等于 1px / 3px / 5px），不接受百分比。`outline-style` 接受 `solid`、`dashed` 和 `dotted`，其他样式按 `none` 处理。

```css
.focus-ring {
  outline: 2px solid #40FF5E;
  outline-offset: 4rpx;
}
```

### 滤镜 (Filter)

`filter` 接受下列函数的列表，用 `filter: none` 清除全部效果：`drop-shadow()`、`blur()`、`grayscale()`、`saturate()`、`sepia()`、`hue-rotate()`、`invert()`、`opacity()`、`contrast()`、`brightness()`。

```css
.card {
  filter: drop-shadow(0 4px 8px rgba(0, 0, 0, 0.24)) saturate(120%);
}
```

各函数的取值与限制见[函数](/AIUI/framework/wxss-function)。

### 渐变 (Gradients)

`linear-gradient()` 和 `radial-gradient()` 的每个色标最多可以指定两个位置，`red 0% 40%` 表示在这两个位置之间保持红色；两个颜色共用同一个位置时会形成清晰的分界线。径向渐变可以用一个正长度表示显式圆形，用两个正长度或百分比表示显式椭圆，并用 `at` 设置中心点。

```css
.stripes {
  background-image: linear-gradient(to right, red 0% 40%, blue 40% 100%);
}

.spotlight {
  mask-image: radial-gradient(ellipse 40% 24px at 60% 50%, white 0% 60%, transparent 100%);
}
```

### 背景简写与位置

`background` 同时设置图片、位置、尺寸、重复方式和颜色。多层背景用逗号分隔，最上层写在最前面；尺寸紧跟在位置之后，用 `/` 分隔。最后一层可以包含颜色，颜色绘制在所有图片层下方。省略图片、位置、尺寸、重复方式或颜色时，相应的值分别重置为 `none`、`0% 0%`、`auto`、`repeat` 和 `transparent`。

```css
.card {
  background: url(texture.png) right 10px bottom 5px / 32px auto no-repeat,
    linear-gradient(white, silver) #1c2938;
}
```

`background-position` 与 `object-position` 使用同一套位置语法：写一个值时另一个轴居中，写两个值时先水平后垂直，写三到四个值时可以在边缘关键字后给出偏移量。例如 `right 10px bottom 5px` 表示距右边 10px、距底边 5px，`bottom 5px center` 表示距底边 5px、水平居中。

## 5. 动画与交互

### 过渡 (Transition)

```css
.btn-hover {
  transition: all 0.3s ease;
}

.btn-hover:hover {
  transform: scale(0.95);
}
```

## 6. 场景光照

场景光照属性用于照亮空间场景。在 `:root` 上设置后，场景内的 GUI 面板、模型和基础几何体会共用这些灯光；普通页面中的内嵌预览可以从 `:root` 或外层 `view` 继承。屏幕叠加层保留自己的界面色彩。

| 灯光 | 属性 | 默认值 |
| --- | --- | --- |
| 环境光 | `-ink-scene-light-ambient-color`、`-ink-scene-light-ambient-intensity` | 白色，强度 `0` |
| 半球光 | `-ink-scene-light-sky-color`、`-ink-scene-light-ground-color`、`-ink-scene-light-hemisphere-intensity` | 中性补光，强度 `1` |
| 平行光 | `-ink-scene-light-direction`、`-ink-scene-light-directional-color`、`-ink-scene-light-directional-intensity` | 方向 `-0.45 0.65 1`，白色，强度 `2.2` |

```css
:root {
  -ink-scene-light-ambient-intensity: 0.2;
  -ink-scene-light-sky-color: #90cbff;
  -ink-scene-light-ground-color: #ae7657;
  -ink-scene-light-hemisphere-intensity: 0.8;
  -ink-scene-light-direction: -1 1 2;
  -ink-scene-light-directional-color: #fff2d9;
  -ink-scene-light-directional-intensity: 1.2;
}
```

颜色使用 CSS 颜色值，强度范围是 `0` 到 `16`，把强度设为 `0` 即可关闭对应灯光。未设置光照属性时，网格使用内置摄影棚光照，GUI 面板显示原始色彩。让灯光随时间变化见[动画与变换](/AIUI/framework/wxss-animation)。

---

*完整的 CSS 属性字典及详细说明，请参考 [MDN CSS 属性参考](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Reference#属性)。*

## 单行省略与独立边框

```css
.title {
  width: 200px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.card {
  border-top: 1px solid #444;
  border-right: 2px dashed #40ff5e;
  padding: calc(12px + 4rpx);
  color: #fff !important;
}
```

`text-overflow: ellipsis` 用于受限宽度的单行文字；不会自动实现多行截断。边框支持各边独立的宽度、样式和颜色，以及对应简写。`!important` 按优先级参与样式选择，也可阻止 keyframe 覆盖该属性。

尺寸与 margin / padding / gap / 定位可使用 `calc()`、`min()`、`max()` 和 `clamp()`；语法边界和随机数值见[函数](/AIUI/framework/wxss-function)。并发动画与事件见[动画与变换](/AIUI/framework/wxss-animation)。
