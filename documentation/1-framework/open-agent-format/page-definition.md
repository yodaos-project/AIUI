# 页面定义

用一个 `.ink` 文件定义 AIUI 页面。`<script def>` 存放 JSON 配置，`<script setup>` 定义数据和处理函数，`<page>` 描述界面结构，`<style>` 定义样式。

## 完整页面示例

在项目的 `app.json` 中确认 `pages` 包含 `pages/index/index`，然后将下面的代码保存到 `pages/index/index.ink`。

```html
<script type="application/json" def>
{
  "navigationBarTitleText": "状态"
}
</script>

<script setup>
export default {
  data: { status: '等待中' },
  markReady() {
    this.setData({ status: '已就绪' });
  }
};
</script>

<page>
  <view class="panel">
    <text>{{ status }}</text>
    <button bindtap="markReady">标为就绪</button>
  </view>
</page>

<style>
.panel {
  padding: 16px;
}
</style>
```

```bash
aix preview .
```

在项目根目录使用 AIX CLI 启动预览，打开终端打印的地址。页面应显示“等待中”。点击**标为就绪**后，确认文字变为“已就绪”。按 `Ctrl+C` 停止预览。

同一个页面也可以拆成同名的 `.json`、`.wxml`、`.wxss` 和一个 `.js` 或 `.ts` 文件。此时 `.json` 等价于 `<script def>`，脚本以默认导出提供 Page 逻辑。编写 `.ts` 时，请使用[受支持的 TypeScript 语法](./module.md#使用-typescript)。不要为同一路由混用两种结构。

## `<script def>` 页面配置

`<script def>` 必须包含一个合法的 JSON 对象，不能包含注释、函数、变量或尾随逗号。建议保留 `type="application/json"`，用来明确内容类型。

### 常用字段

| 字段 | 类型 | 必填 | 用途 |
| :--- | :--- | :--- | :--- |
| `navigationBarTitleText` | string | 否 | 设置页面显示导航栏时使用的标题 |
| `description` | string | 对话式页面建议填写 | 向模型说明页面能完成什么任务以及何时使用该页面；应描述可观察的能力，而不是泛化标题 |
| `schema` | Object | 否 | 描述打开页面时可传入的参数，定义在 `schema.data` 中 |
| `usingComponents` | Object | 否 | 注册当前页面使用的自定义组件；键是模板标签名，值是组件路径或包导出名 |
| `disableScroll` | boolean | 否 | 是否关闭页面根节点的默认滚动；默认值为 `false` |

`description` 和 `schema.data` 共同把页面描述为可调用的 UI 工具。沉浸式智能体通常直接进入 `app.json` 注册的入口页面，因此页面不一定需要声明为独立工具；对话式卡片页面则应准确填写这两个字段。

### `schema.data`

`schema.data` 使用 JSON Schema 描述传入页面的数据。常用字段如下：

| 字段 | 类型 | 用途 |
| :--- | :--- | :--- |
| `type` | string | 数据根类型，页面输入通常使用 `object` |
| `properties` | Object | 定义每个输入字段及其类型、说明和约束 |
| `required` | string[] | 列出必须提供的字段名；未列出的字段均为可选 |
| `properties.<name>.type` | string | 字段类型，如 `string`、`number`、`integer`、`boolean`、`object` 或 `array` |
| `properties.<name>.description` | string | 告诉模型该字段的语义、格式、单位和取值要求 |
| `properties.<name>.enum` | any[] | 将字段限制为一组离散值 |
| `properties.<name>.items` | Object | 当字段为 `array` 时描述数组元素 |
| `properties.<name>.default` | any | 描述建议的默认值；页面逻辑仍应自行处理字段缺失的情况 |

用 `schema.data` 描述打开页面时可传入的参数，用页面逻辑对象的 `data` 设置界面的初始状态。在 `onLoad(query)` 中读取传入参数，再通过 `setData()` 更新界面需要的值。

```json
{
  "description": "展示指定城市和日期的天气。",
  "schema": {
    "data": {
      "type": "object",
      "properties": {
        "city": {
          "type": "string",
          "minLength": 1,
          "description": "城市名称，例如“杭州”。"
        },
        "date": {
          "type": "string",
          "description": "查询日期，格式为 YYYY-MM-DD。"
        },
        "unit": {
          "type": "string",
          "enum": ["celsius", "fahrenheit"],
          "default": "celsius",
          "description": "温度单位。"
        }
      },
      "required": ["city"]
    }
  }
}
```

### 其他兼容字段

页面配置解析器还接受小程序风格的窗口、背景、渲染器和宿主扩展字段，例如 `navigationBarBackgroundColor`、`navigationBarTextStyle`、`navigationStyle`、`homeButton`、`backgroundColor`、`backgroundColorContent`、`backgroundTextStyle`、`backgroundColorTop`、`backgroundColorBottom`、`enablePullDownRefresh`、`onReachBottomDistance`、`pageOrientation`、`viewport`、`style`、`initialRenderingCache`、`singlePage`、`restartStrategy`、`handleWebviewPreload`、`visualEffectInBackground`、`enablePassiveEvent`、`renderer`、`rendererOptions` 和 `componentFramework`。

解析器为兼容性接受这些字段。页面配置优先使用上方已有行为说明的常用字段，内容样式写在 `<style>` 中。

## `<script setup>` 页面逻辑

页面逻辑通过 `export default` 导出一个对象。该对象中的字段会成为页面实例的状态、生命周期和事件处理方法。

| 字段 | 类型 | 必填 | 用途 |
| :--- | :--- | :--- | :--- |
| `data` | Object | 否 | 页面的初始渲染状态；内容必须可 JSON 序列化 |
| `onLoad` | function | 否 | 页面加载时调用一次，并接收路由或工具调用参数 |
| `onShow` | function | 否 | 页面显示或重新进入前台时调用 |
| `onReady` | function | 否 | 包含初始视图的首帧呈现后调用一次 |
| `onHide` | function | 否 | 页面隐藏或切入后台时调用 |
| `onUnload` | function | 否 | 页面卸载时调用，适合释放计时器、监听器和其他资源 |
| `onKeyDown` | function | 否 | 按键按下时调用，通过 `event.code` 读取按键编码 |
| `onKeyUp` | function | 否 | 按键抬起时调用；可用 `event.preventDefault()` 拦截支持拦截的默认按键动作 |
| `onVoiceWakeup` | function | 否 | 收到语音或触控唤醒事件时调用，通过 `event.keyword` 区分来源 |
| 自定义方法 | function | 否 | 响应模板事件或复用页面逻辑，可通过 `this` 访问页面实例 |
| 自定义字段 | any | 否 | 保存不参与模板渲染的页面成员；需要驱动界面更新的数据应放入 `data` |

页面配置中的 `options` 不应写入这里作为标准字段。打开页面时携带的参数由 `onLoad(query)` 接收；自定义组件的配置则通过 `<script def>` 的 `usingComponents` 声明。

## 页面实例

页面回调和自定义方法中的 `this` 指向当前页面实例。

### `this.data`

读取页面当前状态。不要只直接修改 `this.data` 来驱动界面；需要更新绑定内容时使用 `this.setData()`。

### `this.setData(Object patch, Function? callback)`

异步把数据更新发送到视图层，同时更新 `this.data`。`patch` 支持路径式键名，例如 `'user.name': 'Rokid'`；可选回调会在本次视图更新完成后执行。

```javascript
this.setData({
  status: 'ready',
  'user.name': 'Rokid'
}, () => {
  console.log('view updated');
});
```

### `this.finish()`

用户完成当前任务时，调用 `this.finish()`。Cut（快切）智能体通常会退出当前展示并交回焦点，Scene（场景）智能体通常会结束当前交互流程。普通页面返回使用导航 API。

## 生命周期与事件

新页面呈现首帧时，回调顺序为 `onLoad` → `onShow` → `onReady`。页面被覆盖时触发 `onHide`，重新显示时再次触发 `onShow`，销毁时触发 `onUnload`。

按键和唤醒事件的默认行为、事件字段及拦截方式，请参阅 [事件](/AIUI/framework/open-agent-format-page-events)。完整生命周期说明请参阅 [生命周期](/AIUI/framework/open-agent-format-page-lifecycle)。

## 推荐阅读

- [页面概览](/AIUI/framework/open-agent-format-page)
- [生命周期](/AIUI/framework/open-agent-format-page-lifecycle)
- [事件](/AIUI/framework/open-agent-format-page-events)
- [组件](/AIUI/framework/open-agent-format-custom-components)
