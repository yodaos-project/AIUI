# 使用 AI 开发

用 `aiui-dev` 让编码助手按 AIUI 的项目结构、组件和 API 编写页面。下面沿用[快速开始](./index.md)的本地项目，在计数器上练习描述需求和验证改动。

## 安装 Skill

准备支持 Skills 的编码助手和 Git。在包含 `app.json` 的项目目录运行以下命令，按提示选择编码助手。Skills CLI 1.13.0 需要 Node.js 22.20.0 或更高版本，可先用 `node -v` 检查。

```bash
npx skills add https://github.com/yodaos-project/AIUI/tree/main/skills/aiui-dev --project
npx skills list --project
```

确认项目技能列表中有 `aiui-dev`。如果没找到，检查两条命令是否在同一个项目目录下运行。使用 [AIUI Studio](./quickstart.md) 时，可以登录 Rokid 账号，在 AIUI CODING 中下载并启用内置技能。

## 功能介绍与使用

在项目中打开编码助手，写明目标文件、交互行为和预期结果。例如，发送以下提示。

> 使用 `aiui-dev`，把 `pages/index/index.ink` 改成从 0 开始的计数器。保留页面标题，加上「增加」和「减少」两个按钮。点击「增加」加 1，点击「减少」减 1，每次点击后立即显示新数值。

检查修改后，在项目根目录运行 `aix check .` 和 `aix preview .`。打开终端打印的地址，依次点击「增加」「减少」，确认计数从 0 变成 1 再回到 0。如果数值不变，对照[交互计数器示例](../../4-tutorials/interface/build-interactive-counter.md)检查 `bindtap` 和 `setData()`。按 `Ctrl+C` 停止预览。

### 核心功能

- 根据 `app.json` 注册的路径，定位 Page、Widget 或 Agent Worker。
- 在 `.ink` 文件中编写页面配置、数据绑定、事件处理和布局。
- 查阅组件、Web API、`wx.*` 兼容 API 以及单色和全彩眼镜的设计规范。

### 安装到 Coding Agent

上面的 `--project` 将技能安装到当前项目。其他安装范围和支持的编码助手见 [Skills CLI](https://github.com/vercel-labs/skills)。需要排查真机问题、优化包体或接入云服务时，可以[按任务选择其他技能](../../7-tools/skills.md)。
