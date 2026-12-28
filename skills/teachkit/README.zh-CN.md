# TeachKit

![80 道题、3 个模型的通过率。无技能 47.92%，生成版 87.92%，修订版 87.92%，人工编写 88.75%。](./assets/benchmark.zh-CN.svg)

[English](./README.md) · [基准测试结果](#基准测试结果) · [离线试用](#离线试用) · [接入自己的项目](#接入自己的项目) · [助手指令](./SKILL.md)

TeachKit 帮助 SDK 和框架维护者把经过审核的源码、API 文档和示例整理成一份**开发技能（Skill）**。编码助手遇到「运行环境支持哪些 API」「资源该怎样释放」这类问题，就能查阅可运行的示例。代码库更新后，你可以用 TeachKit 找出过时的指南，再用同一组题验证哪些修改真正有效。

## 基准测试结果

在一个可穿戴设备 UI 框架的基准测试中，没有技能时的通过率是 **47.92%**，提供生成的技能后升至 **87.92%**。每组都由相同的 3 个模型完成相同的 80 道题，涵盖功能开发、缺陷修复和项目迁移等场景。实现必须满足任务要求、保留原有行为并遵守平台限制才能通过。

<details>
<summary>查看通过次数、通过率和提升的百分点</summary>

| 编码助手能查阅的指南 | 通过次数 | 通过率 | 相对无技能组的变化 |
| --- | ---: | ---: | ---: |
| 不提供技能 | 115 / 240 | 47.92% | — |
| 生成的技能（Create） | 211 / 240 | **87.92%** | **+40.00 个百分点** |
| 进一步修订生成的技能（Improve） | 211 / 240 | 87.92% | +40.00 个百分点 |
| 人工编写的技能 | 213 / 240 | 88.75% | +40.83 个百分点 |

</details>

生成版比人工版少通过 2 次。再修订一轮后，**通过总数没有增加**。如果你也遇到这种情况，下一步值得先看剩下的失败有哪些共性，再决定要不要补充指南。

这次生成和修订使用了项目专用的适配器和冻结的输入快照。单次评测无法证明两种技能等效，也无法预测换一个框架能提升多少。设备上的渲染和交互还需要真机验证。

## 为什么要同时检验技能和基准？

编码助手可能会写列表筛选，却不知道你的框架约定在没有匹配项时显示提示。你可以在技能里补上一个可运行的示例。但如果助手没照做，测试能发现吗？

在一道实际的基准题里，我们删掉了空结果提示，**错误实现仍然通过了公开校验和原来的判分器**。加强检查后，判分器拒绝了缺少提示的版本，接受了正确版本，也保留了对另一处回归的检查。

先用 [Learn](./references/configuration.md#learn) 验证检查能抓住错误，再用 [Evaluate](./references/configuration.md#evaluate) 在独立工作区里用同一个判分器对比新旧技能。这样就能避免把评分规则的变化误当成技能带来的提升。

## 离线试用

准备 **Python 3.9+** 和 **Git**，在 **TeachKit 技能目录**运行以下命令。无需检出其他项目、安装依赖包或 Node.js，也无需模型密钥。

```sh
python3 -B tests/test_portable.py -v -k test_init_python_all_workflows
```

预期运行一项测试，最后显示 `OK`。[示例](./tests/test_portable.py)会创建临时项目，生成基准入口，验证以下三个结果后清理临时项目。

| 操作 | 测试验证的结果 |
| --- | --- |
| 从 `diagram refreshed` 中删掉 `refreshed` | Learn 返回 `protected`，检查能发现遗漏。 |
| 改为删掉 `diagram` | Learn 返回 `gap`，检查漏判。 |
| 用相同的两道题对比两个技能版本 | Evaluate 统计的通过次数从 0/2 变为 2/2。 |

这个示例用固定脚本离线验证对比流程。上面四组基准成绩来自真实模型评测，复现它们需要当时的项目环境和模型。

## 接入自己的项目

将本目录复制到 `skills/teachkit/`，或把 `TK` 指向你存放的[命令行入口](./scripts/teachkit.py)。在**目标项目的 Git 根目录**查看识别到的技能，预览即将生成的基准入口。

```sh
TK=skills/teachkit/scripts/teachkit.py
python3 "$TK" info
python3 "$TK" init --dry-run
```

`info` 显示入口、运行时和直接导入的模块。如果需要手动指定，可以在 [`.teachkit/config.json`](./references/configuration.md#what-to-keep) 中用 `skills` 选择多个技能，用 `benchmark` 指定一个[基准入口](./references/configuration.md#project-entry)。

审核预览后，运行 `python3 "$TK" init` 生成缺少的入口。已有入口会保留。执行项目代码前，先对照运行器核对 `bindings` 和 `missing`。

把一份具体的问题报告和 [TeachKit 指令](./SKILL.md) 交给编码助手，可以这样说。

> 复现这个问题。加强检查，让错误实现失败、正确实现通过。尝试修改一处开发技能，用相同的题目对比修改前后的效果。先离线验证。

如果项目只有一个已跟踪的开发技能，且运行器已接通，执行 `python3 "$TK" evaluate` 即可离线对比当前修改与 `HEAD`。查看 `arms.before.resolved` 和 `arms.after.resolved` 了解通过次数。顶层的 `passed: true` 只表示两轮都已跑完。要衡量模型表现，需要[获得授权后运行真实模型评测](./references/configuration.md#evaluate)。

## 选择工作流

| 你想解决的问题 | 从哪里开始 |
| --- | --- |
| 怎样给编码助手一个能跑通的入门示例？ | [Create](./references/configuration.md#create) 用审核过的公开源码、API 文档和示例生成独立技能。 |
| 发布新版本后，哪些指南可能过时了？ | [Sync](./references/configuration.md#sync) 比较不同语言代码的 Git 版本，定位需要复核的文件。 |
| 同一个错误再出现，测试能抓住吗？ | [Learn](./references/configuration.md#learn) 定位相关任务，用反例验证检查。 |
| 刚改的指南有效吗？ | [Evaluate](./references/configuration.md#evaluate) 用同一组题和判分器对比 Git 基线与工作区里已跟踪的文件。 |
| 为什么编码助手还是漏掉要求？ | [Improve](./references/configuration.md#improve) 用项目的检查策略，在诊断题和保留题上分别核对指南选择与执行情况。 |

Create 和 Sync 可以独立使用。Learn、Evaluate 和 Improve 需要接入[项目的检查与运行器](./references/configuration.md#use-another-benchmark)。技能和测试由维护者或编码助手修改，命令行工具提供判断是否采纳改动的证据。
