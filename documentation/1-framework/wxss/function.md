# 函数 (Functions)

CSS 函数被用作 CSS 属性的值，允许你在样式表中执行简单的计算、处理颜色或引用外部资源。WXSS 支持以下 CSS 函数子集，具体语法以本页为准。

以下是在 WXSS 开发中最常用的函数及其代码示例：

## 1. 计算与变量

### `calc()`
用于计算尺寸与间距。运算符 `+` 和 `-` 两侧必须留空格，操作数需要是同一类型：长度与长度、百分比与百分比、数字与数字。

```css
.container {
  /* 宽度为视口宽度减去两侧的边距 */
  width: calc(100vw - 60rpx);
  margin: 0 auto;
}
```

不同单位的长度可以混算。除法要求除数是非零的无单位数字，乘法允许任意一侧是无单位因子，例如 `calc((50vw - 1rem) * 2)`。`calc()` 可以嵌套。普通尺寸与间距的计算结果需要是长度或百分比，因此 `width: calc(100% - 20px)` 这类混合百分比与长度的写法无效。

### `min()`、`max()` 与 `clamp()`
`min()` 和 `max()` 在多个取值中选出最小或最大的一个，`clamp(min, value, max)` 把取值限制在上下界之间。它们同样可以嵌套：

```css
.panel {
  width: clamp(200px, calc((50vw - 1rem) * 2), 600px);
  margin-left: min(10%, calc(24% / 2));
  padding: max(8px, 0.5em);
  opacity: calc(0.4 + 0.3);
}
```

计算结果为负的 `padding` 和 `gap` 会限制为零，负的 `margin` 和定位偏移仍然有效。加零可以写成 `calc(0px + 5px)`，`width: 0` 也保持有效。

### `var()`
用于引用自定义属性（CSS 变量）的值。

```css
:root {
  --primary-color: #40FF5E;
}

.button {
  /* 引用变量，并提供回退值 */
  background-color: var(--primary-color, #444);
}
```

## 随机值 `random()`

> [稳定性 1 — 实验性](../../3-api/stability.md)

`random()` 为支持的数值属性生成随机值，适合装饰位置、透明度和动画时长。它不是安全随机数接口；需要安全随机字节时使用 [Crypto](/AIUI/api/crypto)。

```css
.spark {
  opacity: 0.8;
  opacity: random(0.4, 1);
  margin-left: random(-20px, 20px, 5px);
  animation-duration: random(400ms, 1s, 100ms);
}
```

### 语法与取值

```css
random(min, max)
random(min, max, step)
random(auto, min, max)
random(--key, min, max, step)
```

- `min`、`max` 必须是兼容类型的字面量：数字、长度、时间或百分比。不同长度单位可以混用；`ms` 与 `s` 可以混用；百分比不能与长度或无单位数字混用。
- `step` 可选，必须为正值且与区间类型兼容。离散结果为 `min + n × step`；仅当步长恰好落到 `max` 时才可能取到上界。`max < min` 时返回 `min`。
- 属性决定可接受的类型，例如 `opacity` 接受数字，`margin-left` 接受长度，`animation-duration` 接受时间。整数属性会将结果舍入，属性自身的范围限制仍然生效。
- 不支持嵌套 `calc()` / `random()` 参数，也不支持随机角度、频率和分辨率。无效表达式会使对应声明失效，建议先写普通值作为回退。

### 稳定性与共享随机值

随机值以元素或生成的伪元素为作用域，重新计算样式不会每次重新抽样。省略首个参数或使用 `auto` 时，每个属性中的每次函数调用独立取样。

同一元素上的 `--key` 共享随机基值。使用相同区间与步长可得到相同结果；区间不同则将同一基值映射到各自范围。它不在不同元素之间共享：

```css
.spark {
  width: random(--size, 4px, 10px, 2px);
  height: random(--size, 4px, 10px, 2px);
}
```

动画中的随机端点在插值前确定，并在该次播放期间保持稳定。每次事件触发的重播会获得独立的随机上下文，保留下来的旧实例不会改变。自定义属性中的表达式会在使用它的属性处解析。

当前支持范围不包含跨元素共享、`element-shared`、固定随机源或随机缓存语义。动画重播示例见[动画与变换](/AIUI/framework/wxss-animation)。

## 2. 视觉效果

### `linear-gradient()` 与 `radial-gradient()`
创建渐变背景。每个色标最多可以指定两个位置，`red 0% 40%` 表示在这两个位置之间保持红色；两个颜色共用同一个位置时会形成清晰的分界线。

```css
.header {
  background: linear-gradient(180deg, #40FF5E 0%, #06a954 100%);
}

.stripes {
  background-image: linear-gradient(to right, red 0% 40%, blue 40% 100%);
}
```

径向渐变可以显式指定圆形或椭圆的半径，并用 `at` 设置中心点。显式圆形使用一个正长度，椭圆使用两个正长度或百分比，依次表示水平半径和垂直半径；一个半径隐式表示圆形，两个半径隐式表示椭圆。计算得出的长度需要解析为有限的正值。

```css
.spotlight {
  mask-image: radial-gradient(ellipse 40% 24px at 60% 50%, white 0% 60%, transparent 100%);
}
```

### `rgba()`
定义带透明度的颜色。

```css
.mask {
  background-color: rgba(0, 0, 0, 0.6);
}
```

### `filter` 函数
`filter` 属性接受下列函数的列表，用 `filter: none` 清除全部效果：

- `drop-shadow()`
- `blur()`
- `grayscale()`
- `saturate()`
- `sepia()`
- `hue-rotate()`
- `invert()`
- `opacity()`
- `contrast()`
- `brightness()`

```css
.card {
  filter: drop-shadow(0 4px 8px rgba(0, 0, 0, 0.24)) saturate(120%);
}
```

`grayscale()`、`saturate()`、`sepia()`、`invert()`、`opacity()`、`contrast()` 和 `brightness()` 接受非负数字或百分比，默认值为 `1`（`100%`）。其中 `grayscale()`、`sepia()`、`invert()` 和 `opacity()` 的值上限为 `100%`；`saturate()` 为 `0` 时去除色彩饱和度，大于 `100%` 时增强饱和度。

`hue-rotate()` 接受以 `deg`、`rad`、`grad`、`turn` 为单位的角度，也接受无单位的 `0`，默认值为 `0deg`。色相旋转、饱和度调整和棕褐色滤镜保留透明度，并与列表中的其他滤镜按声明顺序应用。

`blur()` 接受非负长度，默认为 `0px`。`drop-shadow()` 接受两个偏移长度、一个可选的非负模糊长度和一个可选颜色，颜色可以放在长度之前或之后；模糊长度默认为 `0px`，颜色默认为 `currentColor`。在含有 `saturate()` 或会产生效果的 `sepia()`、`hue-rotate()` 的滤镜列表中，`drop-shadow()` 的可选第三个长度表示模糊的标准差。`sepia(0)` 和整圈的 `hue-rotate()` 保持其他滤镜的行为不变。

### `linear()`
分段线性缓动函数，用于 `animation-timing-function` 和 `transition-timing-function`。节点语法与取值规则见[动画与变换](/AIUI/framework/wxss-animation)。

```css
.fade {
  animation: fade-in 1s linear(0, 0.2, 1) both;
}
```

## 3. 资源引入

### `url()`
用于引入外部资源。在 WXSS 中建议使用网络路径或 base64。

```css
.icon {
  background-image: url('https://res.rokid.com/static/icon.png');
  background-size: cover;
}
```

## 4. 几何变换

### `translate()`, `rotate()`, `scale()`
配合 `transform` 属性实现元素的位移、旋转和缩放。

```css
.active-item {
  transform: translateX(20rpx) scale(1.1);
}

.loading-spinner {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}
```

---

*完整的函数列表及其详细语法，请参考 [MDN CSS 函数](https://developer.mozilla.org/zh-CN/docs/Web/CSS/CSS_Functions)。*
