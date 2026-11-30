# 页面概览

Page 定义用户在 AIUI 智能体中看到的界面以及如何操作。先在 `app.json` 注册页面路径，再在页面文件中编写界面和行为。

## 页面组织方式

先在 `app.json` 的 `pages` 中注册不带扩展名的路径，例如 `pages/index/index`，再用以下任一形式创建文件。

| 形式 | `pages/index/index` 对应文件 |
| --- | --- |
| 单文件 | `index.ink` 包含页面配置、逻辑、结构和样式。 |
| 多文件 | `index.json` 存放配置，`index.js` 或 `index.ts` 默认导出页面逻辑，`index.wxml` 定义结构，`index.wxss` 定义样式。 |

两种形式使用相同的页面数据、生命周期回调和事件处理方式。同一路径保留一种形式，方便确认应该修改哪个文件。[完整页面示例](./page-definition.md)演示如何创建和预览单文件页面。

## 启动环境

在 Rokid 眼镜上，内嵌页面（`_current`）适合在对话中显示简短结果、状态或交互。独立页面（`_blank`）有更多空间，适合表单或多步任务。用户可以双击内嵌页面将其展开。

AIX 生成工具定义时，会读取页面 `<script def>` 或同名 JSON 文件中可选的 `target`。内嵌使用 `"_current"`，独立页面使用 `"_blank"`。`"_inline"` 是 `"_current"` 的别名。页面打开后仍可能切换显示方式，可通过[当前 target 和变更回调](./target.md)调整正在运行的页面。

## 在 Open Agent Format 里的位置

从 Open Agent Format 视角看，页面是 AIUI 把智能体能力变成可交互界面的关键一层：

- `AGENTS.md`：定义智能体身份和系统指令
- `app.json`：定义应用入口和全局配置
- `pages/`：定义具体页面以及界面交互

因此，AIUI 对 OAF 的扩展重点之一，就是把原本只停留在描述层的智能体，扩展成真正可运行、可交互的 AI-Native User Interface。

## 继续阅读

- [页面定义](/AIUI/framework/open-agent-format-page-definition)：查看 `Page` 对象、参数表、示例代码和实例方法
- [生命周期](/AIUI/framework/open-agent-format-page-lifecycle)：查看生命周期顺序、回调表格和交互式演示
- [事件](/AIUI/framework/open-agent-format-page-events)：查看页面级事件回调、语音唤醒说明和示例代码
- [焦点系统](/AIUI/framework/open-agent-format-page-focus)：查看两层焦点、焦点样式、焦点事件和 Navigation 交互模式
- [Target](/AIUI/framework/open-agent-format-page-target)：查看不同 target 的语义、样式分支和 target 变化事件

## 推荐阅读

- [app.json](/AIUI/framework/open-agent-format-app-json)
