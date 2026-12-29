# AIUI

**用 JavaScript 为 Rokid 眼镜开发可交互的智能体。**

[English](./README.md) · [快速开始](#快速开始) · [示例](#示例) · [评测结果](#aiui-编码基准测试) · [TeachKit](#teachkit) · [开发文档](./documentation/) · [示例项目](./samples/) · [Awesome AIUI](https://github.com/yodaos-project/awesome-aiui)

| 单绿 | 全彩 |
| --- | --- |
| ![单绿界面概念图：戴眼镜的像素猴子豆豆、蝴蝶和香蕉](./documentation/image/readme/single-green.png) | ![全彩界面概念图：落日山径导航，前方右转前往观景台](./documentation/image/readme/full-color.png) |

这两张首屏图是两种眼镜显示模式的界面概念稿。

## 快速开始

准备好 Node.js 20 或更高版本和 npm，在存放项目的目录中运行以下命令。

```bash
npm create @yodaos-pkg/aiui-agent@latest my-agent
cd my-agent
npm install -g @yodaos-pkg/aix-cli
aix preview .
```

打开终端打印的地址，按下「点击我」按钮，`Hello AIUI!` 会短暂变成 `你好，世界！`。按 `Ctrl+C` 停止预览。要修改问候语，编辑 `pages/index/index.ink`，再运行 `aix preview .` 查看效果。

[快速开始指南](./documentation/0-guide/quickstart/index.md) · [使用 AIUI Studio 开发](./documentation/0-guide/quickstart/quickstart.md) · [构建交互计数器](./documentation/4-tutorials/interface/build-interactive-counter.md)

## 示例

- **对话中的天气卡片。** 用户询问天气后，AIUI 可以[在对话中展示天气卡片](./documentation/0-guide/quickstart/first-chat.md)。用户不用离开当前对话，就能查看卡片并点击操作。
- **实时语音。** [实时语音示例](./samples/realtime-voice-intelligence/)会在你与他人交谈时持续聆听，转写每一句，并显示解释、参考和建议。
- **NES 模拟器。** [WebAssembly NES 模拟器](./samples/nes/)从游戏库进入模拟器页面，可在眼镜或预览中运行内置卡带。

也可以打开[沉浸式页面](./documentation/0-guide/quickstart/first-immersive.md)，让用户分步完成任务。

## 用 AI 编码助手开发

在项目目录中按需安装[开发](./skills/aiui-dev/SKILL.md)、[调试](./skills/aiui-debug/SKILL.md)或[包体优化](./skills/aiui-optimize/SKILL.md)技能。

```bash
npx skills add https://github.com/yodaos-project/AIUI/tree/main/skills/aiui-dev
npx skills add https://github.com/yodaos-project/AIUI/tree/main/skills/aiui-debug
npx skills add https://github.com/yodaos-project/AIUI/tree/main/skills/aiui-optimize
```

可以在刚创建的项目里试试基准测试中的[计数器任务](./bench/tasks/create/002-create-counter/)。把下面的提示词交给编码助手。

> 把首页改成一个从 0 开始的计数器，添加「加一」和「重置」两个按钮，每次点击后显示当前计数。

需要使用云服务时，可用 [`aiui-cloud-apis`](./skills/aiui-cloud-apis/SKILL.md) 在智能体中调用云 API，用 [`aiui-cloud-integration`](./skills/aiui-cloud-integration/SKILL.md) 在服务端收发消息和下发通知。

## AIUI 编码基准测试

AIUI Coding Benchmark 评估编码智能体创建、修改、修复和迁移 AIUI 项目的能力，同时检查代码是否符合平台约束和设计规范。

**2026 年 12 月 7 日评测结果** · 五个模型参加了同一套 80 道题的评测，均可使用 [`aiui-dev` 技能](./skills/aiui-dev/SKILL.md)。

<picture>
  <source media="(max-width: 680px) and (prefers-color-scheme: dark)" srcset="./documentation/image/readme/coding-benchmark-mobile.svg#dark">
  <source media="(max-width: 680px)" srcset="./documentation/image/readme/coding-benchmark-mobile.svg">
  <source media="(prefers-color-scheme: dark)" srcset="./documentation/image/readme/coding-benchmark.svg#dark">
  <img src="./documentation/image/readme/coding-benchmark.svg" width="100%" alt="五个模型的总成绩和六类任务通过率。GPT-6.1 Sol 以 73/80（91.25%）排名第一。下方可展开完整数据。">
</picture>

<details>
<summary>以表格查看评测结果</summary>

| 模型 | 通过题数 | 通过率 |
| --- | ---: | ---: |
| **GPT-6.1 Sol** | **73/80** | **91.25%** |
| GPT-6.1 Terra | 72/80 | 90.00% |
| GPT-6 Luna | 71/80 | 88.75% |
| DeepSeek Flash | 69/80 | 86.25% |
| DeepSeek V4 Flash | 65/80 | 81.25% |

| 任务类别 | GPT-6.1 Sol | GPT-6.1 Terra | GPT-6 Luna | DeepSeek Flash | DeepSeek V4 Flash |
| --- | ---: | ---: | ---: | ---: | ---: |
| 功能创建 | 94.74% (18/19) | **100.00% (19/19)** | **100.00% (19/19)** | 89.47% (17/19) | 89.47% (17/19) |
| 功能修改 | **100.00% (21/21)** | 95.24% (20/21) | 90.48% (19/21) | 90.48% (19/21) | 85.71% (18/21) |
| 缺陷修复 | **100.00% (22/22)** | 95.45% (21/22) | 95.45% (21/22) | 95.45% (21/22) | 86.36% (19/22) |
| 项目迁移 | 85.71% (6/7) | **100.00% (7/7)** | **100.00% (7/7)** | **100.00% (7/7)** | **100.00% (7/7)** |
| 平台约束 | **100.00% (4/4)** | **100.00% (4/4)** | 75.00% (3/4) | **100.00% (4/4)** | 75.00% (3/4) |
| 设计规范 | **28.57% (2/7)** | 14.29% (1/7) | **28.57% (2/7)** | 14.29% (1/7) | 14.29% (1/7) |

</details>

GPT-6.1 Sol 通过了全部 21 道功能修改题和 22 道缺陷修复题。[设计规范题](./bench/tasks/design/)的通过率最低，五个模型合计尝试 35 次，通过 7 次。

评分器检查源码、配置和部分交互逻辑。代码必须通过全部需求检查和回归检查，并符合所有约束，才算通过该题。渲染效果和眼镜上的交互体验仍需真机验证。

[最新榜单](https://open.rokid.com/aiui/dashboard/coding/?lang=zh-CN) · [本轮逐题报告](https://open.rokid.com/aiui/dashboard/coding/runs/52dd8eb0-d5af-4d1d-9707-c6e52aa5cd91?lang=zh-CN) · [在本地运行评测](./bench/README.zh-CN.md#本地运行)

### TeachKit

用 TeachKit 让开发技能和基准测试跟上代码库的变化。可以只用 Python 和 Git [独立试用 TeachKit](./skills/teachkit/README.zh-CN.md)，也可以[离线回放 AIUI 第 056 题](./bench/README.zh-CN.md#teachkit)，看看为什么删掉筛选页的「无结果」提示后，评测仍能通过。

## 探索平台

| 资源 | 推荐入口 |
| --- | --- |
| [开发文档](./documentation/) | [项目结构](./documentation/0-guide/structure.md)、[组件](./documentation/2-components/)、[API](./documentation/3-api/) 和[开发教程](./documentation/4-tutorials/)。 |
| [API 稳定性分级](./documentation/3-api/stability.md) | 查看哪些 API 处于实验阶段、哪些属于旧版，以及新代码的推荐写法。 |
| [示例项目](./samples/) | [能力展示](./samples/capabilities/)、[陀螺仪诊断](./samples/gyroscope-test/)、[设备信息](./samples/navigator-info/)、[扫码](./samples/scanner/)、[语音合成](./samples/tts/)、[实时语音](./samples/realtime-voice-intelligence/)和 [WebAssembly NES 模拟器](./samples/nes/)。 |
| [设计系统](./design/) | 对比[单色绿显](./design/monochrome/preview-green.html)和[全彩显示](./design/fullcolor/preview-color.html)的预览效果。 |
| [项目脚手架](./packages/create-aiui-agent/) | 查看 `npm create` 使用的[项目模板](./packages/create-aiui-agent/template/)。 |
| [云端集成](./packages/cloud-integration/) | 在 Node.js 服务端[实时推送和补收消息](./documentation/5-cloud/messaging.md#实时消息推送)、[暂存消息](./documentation/5-cloud/messaging.md#消息暂存)和下发眼镜通知。 |
| [编码技能](./skills/) | 查看 AI 编码助手使用的开发指引和参考资料。 |
| [编码基准测试](./bench/README.zh-CN.md) | 浏览[题库](./bench/README.zh-CN.md#当前任务)、为代码评分或对比模型表现。 |

## 参与和反馈

[提交缺陷](https://github.com/yodaos-project/AIUI/issues/new?template=bug_report.zh-CN.yml) · [提出功能建议](https://github.com/yodaos-project/AIUI/issues/new?template=feature_request.zh-CN.yml) · [探索社区生态](https://github.com/yodaos-project/awesome-aiui)

本项目采用 Apache 2.0 许可证。
