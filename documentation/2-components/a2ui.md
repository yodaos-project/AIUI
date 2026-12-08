# A2UI AI 界面

`a2ui` 用于把 AI 生成的结构化指令转换成可见的界面。适合在界面内容由智能体动态决定时使用，例如根据用户问题生成结果卡片、列表或图表。

如果界面结构是固定的，直接使用 `view`、`text` 等普通组件会更简单。

## 显示初始界面

先给组件设置一个唯一的 `id`，再通过 `commands` 传入 A2UI 指令。`commands` 只会在组件首次渲染时处理一次。

```xml
<a2ui id="answer" commands="{{initialCommands}}"></a2ui>
```

```javascript
export default {
  data: {
    initialCommands: JSON.stringify([
      {
        version: 'v0.9',
        createSurface: { surfaceId: 'main' }
      },
      {
        version: 'v0.9',
        updateComponents: {
          surfaceId: 'main',
          components: [
            { id: 'title', component: 'Text', text: '今日天气：晴' }
          ]
        }
      }
    ])
  }
};
```

`commands` 接收字符串，因此需要使用 `JSON.stringify()` 把指令数组转换成 JSON 字符串。

## 更新已经显示的界面

当新的 AI 结果到达时，通过组件的 `id` 创建上下文，再调用 `write()`：

```javascript
const context = a2ui.createA2UIContext('answer');

if (context) {
  context.write(JSON.stringify([
    {
      version: 'v0.9',
      updateComponents: {
        surfaceId: 'main',
        components: [
          { id: 'title', component: 'Text', text: '今日天气：多云' }
        ]
      }
    }
  ]));
}
```

找不到对应 `id` 时，`createA2UIContext()` 返回 `null`，因此调用前应先检查结果。

## 分段接收 AI 输出

如果 AI 的响应是逐步返回的，可以创建写入器，将收到的字符串片段依次写入。最后必须调用 `close()`，让组件处理剩余内容。

```javascript
const context = a2ui.createA2UIContext('answer');

if (context) {
  const writer = context.startStream();
  writer.writeChunk('{"version":"v0.9","createSurface":');
  writer.writeChunk('{"surfaceId":"stream-result"}}');
  writer.close();
}
```

需要移除当前生成的界面时，调用 `context.clear()`。

## 更新数据模型

除了组件列表，v0.9 的 `updateDataModel` 指令可以按 JSON Pointer 语义修改某个 surface 的数据模型：

```json
{
  "version": "v0.9",
  "updateDataModel": {
    "surfaceId": "main",
    "path": "/profile/name",
    "value": "Alex"
  }
}
```

`path` 的规则如下：

- 省略 `path`、使用空字符串 `""` 或使用 `/` 时，整体替换目标 surface 的数据模型。
- 其他取值必须是以 `/` 开头的 JSON Pointer，例如 `/profile/name` 或 `/items/0`。Pointer 片段遵循 JSON Pointer 转义规则，`~1` 还原为 `/`，`~0` 还原为 `~`。
- 沿对象路径写入时，会按需自动补齐缺失的中间对象节点，因此 `/profile/location` 这样的写入可以初始化空数据模型。
- 省略 `value` 表示删除目标字段或数组项，而不是写入 JSON `null`；显式传入 `"value": null` 时写入空值。根路径例外：省略 `value` 会把整个数据模型置为 `null`。
- 无法解析的路径会被安全地忽略：数据模型保持不变，并记录一条警告日志。尤其是数组下标必须已经存在。

下面的指令删除当前数据模型中的 `profile.name`：

```json
{
  "version": "v0.9",
  "updateDataModel": {
    "surfaceId": "main",
    "path": "/profile/name"
  }
}
```

下面的指令整体替换 `main` 的数据模型：

```json
{
  "version": "v0.9",
  "updateDataModel": {
    "surfaceId": "main",
    "path": "/",
    "value": {
      "profile": {
        "name": "Alex"
      }
    }
  }
}
```

## 接收交互事件

用 `bindaction` 绑定页面处理函数，接收 A2UI 组件发出的交互请求：

```xml
<a2ui id="answer" bindaction="onAction" />
```

```javascript
export default {
  onAction(event) {
    // 将 event.detail 转发给 agent，或处理允许的本地函数。
    this.postMessage(event.detail);
  }
};
```

`event.detail.action` 包含以下字段：

| 字段 | 说明 |
| --- | --- |
| `name` | 交互名称。 |
| `surfaceId` | 触发交互的 surface 标识。 |
| `sourceComponentId` | 触发交互的组件标识。 |
| `timestamp` | ISO 格式的时间戳。 |
| `context` | 解析后的上下文数据。 |

`context` 中的相对路径按模板条目的数据解析，以 `/` 开头的路径按 surface 的数据模型解析。

`bindaction` 是组件事件绑定接口，不是 A2UI 协议字段。应用通过它发出两类出站请求：

- `Button.action.event` 发出标准的 `{ version, action }` 消息，`action` 即上面的 `event.detail.action`。
- `Button.action.functionCall` 发出的消息顶层字段是 `functionCall`，有意与标准的 `{ version, action }` 消息区分；消息还带有 `surfaceId` 和 `sourceComponentId`。这类消息只表达函数调用意图，不会执行任意 JavaScript。应用需要实现并放行对应的函数，遇到未实现的函数应报告错误，而不是求值执行。

## 属性

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `id` | String | - | 组件标识，供 `a2ui.createA2UIContext()` 查找组件。动态更新时必须设置。 |
| `commands` | String | - | 首次渲染时处理的 A2UI JSON 指令，只处理一次。 |
| `default-chart-animate` | Boolean | `true` | A2UI 创建图表且指令没有明确设置动画时，是否默认启用动画。也可写成 `defaultChartAnimate`。 |

## JavaScript 方法

| 方法 | 说明 |
| --- | --- |
| `a2ui.createA2UIContext(id)` | 根据组件 `id` 返回操作上下文；找不到组件时返回 `null`。 |
| `context.write(data)` | 使用完整的 JSON 字符串更新界面。 |
| `context.startStream()` | 开始一次分段写入并返回写入器。 |
| `writer.writeChunk(chunk)` | 写入一段字符串。 |
| `writer.close()` | 结束本次分段写入。 |
| `context.clear()` | 清除当前生成的界面内容。 |

`a2ui` 不提供 `agent-id`、`session-id` 或 `bindmessage` 属性。智能体会话和消息接收应由页面或 Agent Worker 管理，再把最终的 A2UI 指令交给组件显示。

## 为生成的图片着色和适配

A2UI `Image` / `image` 的属性映射到 `<image>` 组件属性：

| A2UI 属性 | 组件属性 | 行为 |
| --- | --- | --- |
| `tintColor` | `tint-color` | 颜色字符串或数据绑定；同时提供两种拼写时，显式 `tint-color` 优先。 |
| `fit: 'contain'` | `mode="aspectFit"` | 保持比例，完整显示图片。 |
| `fit: 'cover'` | `mode="aspectFill"` | 保持比例并裁剪以填满区域。 |
| `fit: 'fill'` | `mode="scaleToFill"` | 拉伸以填满区域。 |
| `mode` | `mode` | 显式 `mode` 优先于 `fit`。 |

透明度相乘和 SVG 主题着色规则见 [Image](/AIUI/components/image)。更新保留相同类型的图片组件，并按位置复用模板项，减少重复加载并保留播放状态；组件类型改变时会重新创建。

## 在生成的界面中播放视频

在 A2UI 的 `updateComponents` 中加入 `Video`，并设置尺寸、视频地址和播放选项：

```json
{
  "id": "clip",
  "component": "Video",
  "props": {
    "src": "/assets/intro.mp4",
    "width": 160,
    "height": 90,
    "objectFit": "contain",
    "autoplay": true,
    "loop": true,
    "muted": true
  }
}
```

建议使用 H.264 编码的 MP4；声音可使用 AAC。是否能播放取决于设备的视频能力。`src` 也可使用数据绑定，更多视频用法见 [Video](/AIUI/components/video)。

## 调整弹窗外观

A2UI `Modal` 可通过 `headerChild` 指定标题组件，通过 `panelAppearance`、`closeAppearance` 调整弹窗和关闭按钮。需要更细的布局时，还可使用 `props.contentStyle` 和 `props.closeButtonStyle`；`borderless: true` 可去掉弹窗边框。弹窗内容需为关闭按钮留出空间。

例如，下面的 `Modal` 引用已有的打开按钮、标题和内容组件；把它与这些组件一起放入 `updateComponents.components`：

```json
{
  "id": "dialog",
  "component": "Modal",
  "trigger": "open_button",
  "content": "dialog_body",
  "headerChild": "dialog_title",
  "panelAppearance": { "borderRadius": 16, "padding": 20 }
}
```

A2UI 弹窗打开时会显示半透明遮罩。需要通过页面数据和事件直接控制弹窗时，可用 [WXML 弹窗组件](/AIUI/components/modal)。
