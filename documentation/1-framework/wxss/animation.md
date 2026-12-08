# 动画与变换

使用 `transition` 平滑响应状态变化，使用 `animation` 与 `@keyframes` 定义连续效果。多个动画可以同时运行，动画事件可以驱动后续界面更新。

## 同时播放多个动画

```css
.status {
  animation: fade-in 300ms ease-out, pulse 900ms ease-in-out infinite;
  transition: background-color 200ms ease;
}
@keyframes fade-in {
  from { opacity: 0; }
  to { opacity: 1; }
}
@keyframes pulse {
  from { transform: scale(1); }
  50% { transform: scale(1.05); }
  to { transform: scale(1); }
}
```

逗号分隔的动画分别计时。duration、delay 等列表不足时循环使用已有值，超出动画名称数量的值忽略。同一属性被多个动画影响时，后面的动画优先；该属性正在进行的 transition 优先于 keyframe 动画。普通声明中的 `!important` 可以覆盖 keyframe 值。

无关的 `setData()` 或样式更新不会重启动画。移除动画再重新添加会开始新播放；已结束的 `forwards` / `both` 保留最终效果，但不会持续请求动画帧。

## 监听动画事件

```xml
<view class="status" bindanimationstart="onAnimation"
  bindanimationiteration="onAnimation" bindanimationend="onAnimation"
  bindanimationcancel="onAnimation" />
```

```javascript
export default {
  onAnimation(event) {
    console.log(event.type, event.animationName, event.elapsedTime, event.pseudoElement);
    if (event.type === 'animationend') {
      this.setData({ completed: true });
    }
  },
};
```

事件会冒泡到祖先节点及 Page / Widget，支持 `bind`、`catch`、`addEventListener()` 和对应的 `onanimation...` 属性。`stopPropagation()` 可阻止冒泡；动画事件不可取消。`elapsedTime` 以秒计，不包含 delay；`pseudoElement` 为 `''`、`'::before'` 或 `'::after'`。`detail` 也提供这三个动画字段。

移除动画、节点或设置 `display: none` 会取消仍在播放的动画，派发一次 `animationcancel`。关闭 Page / Widget 时取消事件在 `onUnload` / `onDestroy` 之前触发。视口外暂停或页面暂时隐藏会保留进度。

## 文字更新时重播装饰效果

```xml
<text class="streaming-text">{{answer}}</text>
```

```css
.streaming-text {
  position: relative;
  event-trigger: --text-update textchange;
}
.streaming-text::after {
  content: '';
  position: absolute;
  left: 100%;
  top: 50%;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background-color: #74f7c5;
  animation: spark 900ms ease-out;
  animation-trigger: --text-update replay;
  -ink-animation-trigger-instance-limit: 5;
}
@keyframes spark {
  from { opacity: 1; transform: translate(-50%, -50%) scale(1); }
  to { opacity: 0; transform: translate(-50%, -28px) scale(0.35); }
}
```

`event-trigger: --name textchange` 在最终绑定文字发生变化时触发；`attributechange` 用于属性生成内容的变化。首次挂载不会触发；同一次布局前的多次更新合并为一次 replay。

`animation-trigger: --name replay` 在所属 `<text>` 的生成伪元素上从头播放。默认保留一个实例；扩展属性 `-ink-animation-trigger-instance-limit` 接受 `1` 到 `32` 的整数，达到上限后丢弃最老实例。每次播放在布局后固定起始锚点，后续文字变化不会移动旧效果。

此功能面向单行 `<text>`，生成盒子仅支持 `transform` 与 `opacity` 动画，不会成为可查询的 Entity 节点。详细边界见[伪元素](/AIUI/framework/wxss-pseudo-element)。需要让每次重播的尺寸或端点变化时，使用[函数页的 `random()`](/AIUI/framework/wxss-function)，并保留字面量回退。

## 可动画属性

支持尺寸与定位、margin / padding、边框宽度、font-size / line-height、颜色、圆角、background-position、visibility、opacity，以及 2D transform / transform-origin。尺寸与排版变化会重新布局；频繁运动优先使用 transform 和 opacity。

以下属性同样参与插值：

- `min-width`、`min-height`、`max-width`、`max-height`
- `gap`、`row-gap`、`column-gap`
- `flex`、`flex-grow`、`flex-shrink`、`flex-basis`
- `grid`、`grid-template`、`grid-template-columns`、`grid-template-rows`、`grid-auto-columns`、`grid-auto-rows`
- `outline`、`outline-width`、`outline-color`、`outline-offset`
- `box-shadow`
- `filter`
- `clip-path`

`margin` 和 `padding` 简写会展开到四个方向，因此每一侧都可以从自己的计算值开始动画。`border-width` 和 `border-color` 在当前样式模型中作用于所有边框边。

### 插值规则

`outline` 同时控制宽度和颜色，用 `outline-offset` 单独动画偏移量。Grid 重复轨道在重复方式、数量和轨道结构都一致时插值。多边形裁剪要求填充规则相同，并且每条轮廓的点数相同。

较短的阴影列表用透明、零尺寸的阴影补齐缺失项；较短的滤镜列表用较长列表中的中性函数补齐，且成对出现的滤镜必须是同一个函数。轨道列表、滤镜列表、裁剪形状和单位不兼容时使用离散插值。当渲染器需要在单阴影路径与有序滤镜链之间切换时，包含多个阴影的列表，或在单阴影路径中把阴影与模糊、颜色调整组合的列表，会在缓动进度的 50% 处离散切换；补齐列表会替换掉单阴影路径上的阴影时同样适用。缓动让有序滤镜链在整个区间保持生效时，匹配的滤镜继续插值。

各属性的可选取值见[属性](/AIUI/framework/wxss-property)。

## 2D 变换

`transform` 接受 `none` 或以下操作的列表：`matrix()`、`translate()` / X / Y、`rotate()`、`rotateZ()`、`scale()` / X / Y、`skew()` / X / Y。`rotateZ()` 是 2D `rotate()` 的别名。

独立变换属性 `translate`、`rotate`、`scale` 同样可用，按 `translate` → `rotate` → `scale` → `transform` 的固定顺序在 `transform` 列表之前合成，与声明顺序无关：

```css
.badge {
  translate: 8px 25%;
  rotate: 0.125turn;
  scale: 120% 0.9;
  transform-origin: left center;
}
```

`transform-origin` 接受一到两个长度或百分比，也可以使用 `left`、`right`、`top`、`bottom` 和 `center` 关键字，默认值为 `center center`。

### 变换插值

变换列表按操作位置匹配：匹配的操作逐分量插值，`translateX` / `translateY` 可以与 `translate` 插值，`scaleX` / `scaleY` 可以与 `scale` 插值。较短的列表会补上恒等操作，例如 `translateX(0)`、`scale(1)` 或 `rotate(0deg)`；不匹配的操作对在进度 50% 处离散切换。

长度与长度插值，百分比与百分比插值，长度与百分比配对同样走 50% 离散切换。矩阵与矩阵之间直接插值六个分量，尚未实现通用的矩阵分解。尽量保持动画两端的变换类型与顺序相同；transform 列表不会被分解成等价表示。

## 3D 变换边界

仍被拒绝的 3D 写法包括 `translateZ`、`translate3d`、`rotate3d`、`scaleZ`、`scale3d`、`matrix3d` 和 `perspective`，`transform-origin` 也不接受第三个分量。

三维几何体使用 `-ink-mesh-transform`，其中 `rotateX()` 和 `rotateY()` 绕几何体中心旋转，可与 `@keyframes` 和 `transition` 一起使用：

```css
.spin {
  animation: spin 3s linear infinite;
}

@keyframes spin {
  from { -ink-mesh-transform: rotateX(-18deg) rotateY(0deg); }
  to { -ink-mesh-transform: rotateX(-18deg) rotateY(360deg); }
}
```

`@keyframes` 中不支持的属性会被跳过，不会让整条动画失效。

## 时间与填充

- `animation-duration` / `animation-delay` 使用 `ms` 或 `s`，支持负 delay；duration 不能为负。
- `animation-iteration-count` 支持次数和 `infinite`；`animation-direction` 支持 `normal`、`reverse`、`alternate`、`alternate-reverse`。
- `animation-fill-mode` 支持 `none`、`forwards`、`backwards`、`both`。
- timing function 支持 `linear`、`ease` 系列、`cubic-bezier()`、`step-start`、`step-end`、`steps()` 和 `linear()`。`steps(n, jump-none)` 要求 `n >= 2`，其他 steps 要求正整数。
- duration 或次数为零时，在 delay 之后完成，不会持续播放。

### 分段线性缓动 `linear()`

`linear()` 用逗号分隔的缓动节点做分段线性插值。每个节点由一个输出数值和最多两个输入百分比组成，两个百分比表示在区间内保持该输出值：

```css
.fade {
  animation: fade-in 1s linear(0, 0.2, 1) both;
}

.panel {
  transition: opacity 400ms linear(0, 0.4 25% 60%, 0.7 60%, 1);
}
```

省略的首尾位置默认为 `0%` 和 `100%`，省略的中间位置在相邻节点之间均匀分布。位置回退时会被抬到前一个位置；位置重复时缓动直接跳到该位置的最后一个节点；前两个节点位置相同时，第二个节点同时提供该位置之前的输出。输出值可以低于 `0` 或高于 `1`，此时数值会越过两端范围；属性自身有上下限时仍以属性范围为准，例如 opacity 始终在 `0` 到 `1` 之间。

## 暂停与继续播放

用 `animation-play-state: paused` 保留当前进度，改回 `running` 后继续播放。延迟期间暂停也会保留剩余的延迟时间。多个动画可分别指定播放状态。

```css
.indicator { animation: pulse 2s infinite; }
.indicator.is-paused { animation-play-state: paused; }
```

## 场景光照动画

用 `-ink-scene-light-*` 属性在 `@keyframes` 中改变颜色、强度或方向，初始灯光在[属性](/AIUI/framework/wxss-property)中配置：

```css
:root {
  -ink-scene-light-ambient-intensity: 0.25;
  animation: sunlight 6s ease-in-out infinite alternate;
}

@keyframes sunlight {
  from {
    -ink-scene-light-directional-color: #fff3d9;
    -ink-scene-light-directional-intensity: 1.6;
    -ink-scene-light-direction: -1 1 2;
  }
  to {
    -ink-scene-light-directional-color: #ff935d;
    -ink-scene-light-directional-intensity: 0.7;
    -ink-scene-light-direction: 1 0.2 2;
  }
}
```

用 `transition` 可以在样式变化时平滑过渡光照。例如给 `preview` 类的 `view` 加上 `warm` 类，改变其中每个预览的环境光。空间页面在 `:root` 上声明过渡，让光照属性的更新作用于整个场景。

```css
.preview {
  -ink-scene-light-ambient-color: #b8d5ff;
  -ink-scene-light-ambient-intensity: 0.25;
  transition: -ink-scene-light-ambient-color 400ms ease,
    -ink-scene-light-ambient-intensity 400ms ease;
}

.preview.warm {
  -ink-scene-light-ambient-color: #ffc48c;
  -ink-scene-light-ambient-intensity: 0.6;
}
```
