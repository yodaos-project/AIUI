# Window（窗口）
<!-- aiui-stability: module=2 -->

`Window` 表示当前 AIUI 智能体的窗口。通过全局 `window` 对象，可以读取窗口尺寸、打开已配置的 Widget 或请求关闭当前智能体。

## 读取窗口尺寸

使用 `innerWidth` 和 `innerHeight` 获取当前窗口视口的像素尺寸：

```javascript
const viewport = {
  width: window.innerWidth,
  height: window.innerHeight,
};

console.log(viewport);
```

这两个属性是只读信息，智能体不应修改它们。

## 打开 Widget

调用 `window.open()` 打开当前智能体在 `app.json` 的 `widgets` 列表中声明的 Widget。传入 Widget 路径时省略 `.ink` 扩展名，可以附带查询参数：

```javascript
window.open('widgets/weather/index?city=hangzhou');
```

`target` 可以省略，默认值为 `_widget`；也可以明确传入该值：

```javascript
window.open('widgets/weather/index?city=hangzhou', '_widget');
```

AIUI 仅支持通过 `window.open()` 打开已声明的 Widget，不支持打开 Page、外部 URL 或任意未在 `app.json.widgets` 中配置的 Widget。调用会立即返回，不会返回 Widget 实例或打开结果。Widget 的声明方式请参阅 [Widget](/AIUI/framework/open-agent-format-widget)，完整路由说明请参阅[路由](/AIUI/api/route)。

## 关闭当前智能体

调用 `window.close()` 请求关闭当前智能体实例：

```javascript
window.close();
```

该方法只发出关闭请求，实际关闭时机由系统决定。

## 直接编码 ImageBitmap

```javascript
const imageData = new ImageData(2, 2);
const bitmap = await createImageBitmap(imageData);
try {
  const blob = await createImageBlob(bitmap, { type: 'image/png' });
  await upload(blob);
} finally {
  bitmap.close();
}
```

`createImageBlob()` 是全局函数，用于将打开状态的 `ImageBitmap` 异步编码为
PNG 或 JPEG `Blob`。不需要 Canvas 合成时可直接使用。调用开始后再关闭 bitmap
不会取消编码；在调用时传入已关闭的 bitmap 会以 `InvalidStateError` reject。

## 全局访问

在普通 AIUI 窗口中，`window`、`self`、`globalThis` 和 `global` 指向同一个全局对象：

```javascript
console.log(window === globalThis); // true
console.log(window === self); // true
console.log(window === global); // true
```

AIUI 会将部分 Web API 显式挂载到 `window`，但不要据此推断每个可直接使用的全局符号都存在对应的 `window.xxx` 属性。具体暴露方式与限制请查看对应的 API 页面。

Agent Worker 使用独立的全局作用域，不提供 `Window`。有关 Worker 全局对象和生命周期，请参阅 [AgentWorker](/AIUI/api/framework-agent-worker)。

## Web API 兼容性

Page 与 Agent Worker 各自可以使用的 Web API 如下。

| API 分组 | Page | Agent Worker | 说明 |
| --- | --- | --- | --- |
| 几何（`DOMRect`、`DOMRectReadOnly`、`DOMPoint`、`DOMPointReadOnly`、`DOMQuad`） | 支持 | 支持 | `dom` 模块也导出这些构造器。 |
| 媒体查询（`matchMedia`、`MediaQueryList`、`MediaQueryListEvent`） | 支持 | 不支持 | 仅 Page；支持 AIUI 的 WXSS 媒体查询子集。 |
| CSS 特性查询（`CSS.supports()`） | 支持 | 不支持 | 与 WXSS `@supports` 使用相同的判断。 |

## 检查 WXSS 特性支持

使用 `CSS.supports()` 查询运行环境是否支持某个 WXSS 属性值或选择器。在 Page 中，`CSS` 与 `window.CSS` 指向同一个对象，WXSS 的 `@supports` 规则使用相同的判断。

```javascript
const gridSupported = CSS.supports('display', 'grid');
const selectorSupported = CSS.supports('selector(view:first-of-type)');
```

单参数形式接受声明条件和 `selector()` 查询，也可以使用 `not`、`and`、`or` 以及括号组合。当前支持基于 WXSS 属性和值语法的查询。字体能力查询返回 `false`。

`CSS.supports()` 仅在 Page 中可用，Agent Worker 不提供。

## 发送自定义事件

在 Page 或 Agent Worker 中，可用 `CustomEvent` 向 `EventTarget` 上的监听器传递数据。

```javascript
const target = new EventTarget();
target.addEventListener('selectionchange', (event) => {
  console.log(event.detail.itemId);
});
target.dispatchEvent(new CustomEvent('selectionchange', {
  detail: { itemId: 'a1' },
}));
```

## API Reference

### `window.innerWidth`

- **类型**：只读 `number`。
- **说明**：返回当前窗口视口的宽度，单位为像素。

### `window.innerHeight`

- **类型**：只读 `number`。
- **说明**：返回当前窗口视口的高度，单位为像素。

### `window.open(url, target?)`

请求打开当前智能体中已声明的 Widget。

| 参数 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `url` | `string` | 是 | `app.json.widgets` 中已声明的 Widget 路径，可附带查询参数；省略 `.ink` 扩展名。 |
| `target` | `'_widget'` | 否 | 打开目标，默认值为 `_widget`，也是当前唯一支持的值。 |

**返回值**：`undefined`。

`url` 为空时抛出 `TypeError`。不要传入 `_widget` 以外的 `target` 值；AIUI 不支持通过该方法打开其他目标。

### `window.close()`

请求关闭当前智能体实例。

**返回值**：`undefined`。

### `window.atob(encodedData)`

将 Base64 编码的字符串解码为二进制字符串。

- **参数**：`encodedData`，`string`，要解码的 Base64 字符串。
- **返回值**：解码后的 `string`。

### `window.btoa(stringToEncode)`

将二进制字符串编码为 Base64 字符串。

- **参数**：`stringToEncode`，`string`，要编码的二进制字符串。
- **返回值**：Base64 编码后的 `string`。

关于空白、填充和字符范围，详见 [Base64 编码](/AIUI/api/encoding)。

### `createImageBlob(source, options?)`
<!-- aiui-stability: module=2 -->

将 `ImageBitmap` 异步编码为 PNG 或 JPEG `Blob`。`source` 必须在调用时处于打开
状态；像素无法稳定读取的图像会以 `NotSupportedError`
reject，编码队列已满时会以 `EncodingError` reject。

| 参数 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `source` | `ImageBitmap` | 是 | 待读取并编码的位图。 |
| `options.type` | `string` | 否 | 输出 MIME type，默认为 `image/png`；`image/jpeg` 选择 JPEG，其他值回落为 PNG。 |
| `options.quality` | `number` | 否 | JPEG 质量，取值 0 至 1；无效值使用编码器默认值，PNG 会忽略。 |

**返回值**：`Promise<Blob>`，其 `type` 表示实际输出格式。

### `CustomEvent`
<!-- aiui-stability: module=1.2 -->

#### `new CustomEvent(type, init?)`

创建指定类型的事件。`init.detail` 会传给监听器，默认 `null`。可选的 `bubbles`、`cancelable` 和 `composed` 均默认为 `false`。

#### `detail`

只读，返回传入的原始值，对象身份保持一致。

#### `initCustomEvent(type, bubbles?, cancelable?, detail?)`
<!-- aiui-stability: member=3 -->

现有代码可以在事件派发之外调用此方法重新初始化事件。新代码请用 [`new CustomEvent(type, init)`](#new-customeventtype-init) 创建事件。

### `DOMRect` 和 `DOMRectReadOnly`
<!-- aiui-stability: module=1.2 -->

#### 构造函数

`new DOMRect(x?, y?, width?, height?)` 创建坐标与尺寸可写的矩形。`new DOMRectReadOnly(...)` 创建只读矩形。省略或传入 `undefined` 的值默认为零。Page 和 Agent Worker 均可使用两种构造函数。

#### 边界和快照

`top`、`right`、`bottom` 和 `left` 根据坐标和尺寸计算，包含尺寸为负数的情况，并随 `DOMRect` 的坐标或尺寸变化而更新。坐标和尺寸使用 JavaScript 数值转换，可以保存 `NaN`、无穷值和带符号的零。

`DOMRect.fromRect(value?)` 和 `DOMRectReadOnly.fromRect(value?)` 复制坐标和尺寸。`toJSON()` 返回坐标、尺寸及计算出的边界。

`dom` 模块也导出 `DOMRect` 和 `DOMRectReadOnly` 构造器。

### `DOMPoint` 和 `DOMPointReadOnly`
<!-- aiui-stability: module=1.2 -->

#### 构造函数

`new DOMPoint(x?, y?, z?, w?)` 与 `new DOMPointReadOnly(x?, y?, z?, w?)` 将省略或传入 `undefined` 的坐标按 `(0, 0, 0, 1)` 取默认值。坐标遵循 JavaScript 数值转换规则，保留双精度，包括 `NaN`、无穷值和带符号的零。

#### 属性

`DOMPoint` 继承自 `DOMPointReadOnly`。`x`、`y`、`z` 和齐次坐标 `w` 在 `DOMPoint` 上可写，在 `DOMPointReadOnly` 上只读。

#### 方法

- `DOMPoint.fromPoint(point?)` 和 `DOMPointReadOnly.fromPoint(point?)` 从点或坐标字典复制数据，创建对应类的新实例。
- `matrixTransform(matrix?)` 返回新的 `DOMPoint`。可以传入 `DOMMatrix`、`DOMMatrixReadOnly`，或包含 `a` 到 `f` 的二维别名或 `m11` 到 `m44` 的 4×4 矩阵分量的字典。默认使用单位矩阵。
- `toJSON()` 返回包含 `x`、`y`、`z` 和 `w` 的普通对象。

### `DOMQuad`
<!-- aiui-stability: module=1.2 -->

#### 构造函数

`new DOMQuad(p1?, p2?, p3?, p4?)` 复制四个顶点。每个顶点可以是点或坐标字典，省略时使用 `(0, 0, 0, 1)`。

#### 属性

`p1` 到 `p4` 是对可变 `DOMPoint` 对象的只读引用。修改其中任意一个点会更新四边形。

#### 方法

- `DOMQuad.fromRect(rect?)` 从矩形或矩形字典创建四边形，顶点从 `(x, y)` 开始，依次沿宽度和高度排列。
- `DOMQuad.fromQuad(quad?)` 复制四边形或包含 `p1` 到 `p4` 的字典。
- `getBounds()` 根据四对 `x` 和 `y` 坐标返回新的轴对齐 `DOMRect`。
- `toJSON()` 返回包含四个顶点坐标快照的普通对象。

#### 示例

```javascript
const point = new DOMPointReadOnly(5, 4);
const moved = point.matrixTransform({ m41: 10, m42: 20 });
const quad = new DOMQuad(point, { x: 15, y: 4 }, moved, { x: 5, y: 24 });
const bounds = quad.getBounds();
console.log(bounds.width, bounds.height); // 10, 20
```

### 定时器
<!-- aiui-stability: module=2 -->

#### `setTimeout(callback, delay?, ...args)`

在延时后调度回调，按顺序传入额外参数。可用 `clearTimeout()` 清除返回的定时器 ID。

#### `setInterval(callback, delay?, ...args)`

重复调用回调，每次传入同一组参数。可用 `clearInterval()` 清除返回的定时器 ID。

### 媒体查询事件
<!-- aiui-stability: module=2 -->

#### `window.matchMedia(query)`

计算逗号分隔的查询列表。任意一项匹配时，整组匹配。整体结果变化时，返回对象会触发 `change`。详见 [WXSS 媒体查询](../1-framework/wxss/at-rule.md)。

#### `new MediaQueryListEvent(type, init?)`

创建带 `media` 和 `matches` 的事件，默认值为空字符串和 `false`。可选的 `bubbles`、`cancelable` 和 `composed` 均默认为 `false`。当 `cancelable` 为 `true` 时，调用 `preventDefault()` 会将 `defaultPrevented` 设为 `true`。

### `CSS.supports()`
<!-- aiui-stability: module=1.2 -->

#### `CSS.supports(property, value)`

两参数形式，检查运行环境是否支持某个 WXSS 属性值。两个参数都是 `string`。

#### `CSS.supports(condition)`

单参数形式，`condition` 是声明条件或 `selector()` 查询。

**返回值**：`boolean`。
