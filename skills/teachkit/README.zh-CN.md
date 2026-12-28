# TeachKit

[English](./README.md) · [助手指令](./SKILL.md) · [配置手册（英文）](./references/configuration.md)

开发者反馈刷新后页面空白，测试却仍然通过。TeachKit 帮助维护者复现这类漏判，再用同一组题对比开发技能的两个版本。结合不同语言的源码、公开 API 契约、测试、示例和经过核实的反馈，可以让技能和基准跟上项目的变化。

## 离线试用

准备 **Python 3.9+** 和 **Git**，在**本技能目录**运行自带示例。无需检出其他项目、安装 Node.js 或依赖包，也无需模型密钥。

```sh
python3 -B tests/test_portable.py -v -k test_init_python_all_workflows
```

预期运行一项测试，最后显示 `OK`。[示例](./tests/test_portable.py)会创建临时 Git 项目，生成 Python 基准入口，核对两个关于图表刷新的问题，再对比技能的两个版本。结束后自动清理临时项目。

| Learn 移除的内容 | 预期结果 | 含义 |
| --- | --- | --- |
| `refreshed` | `protected` | 项目检查能发现这处缺失。 |
| `diagram` | `gap` | 移除后检查仍通过，说明存在漏判。 |

示例会验证这两种结果。固定脚本的对照结果不产生模型排名，也不能证明真机效果。

## 接入自己的项目

整体复制技能目录，也可以将它单独存放。在**目标 Git 仓库根目录**把 `TK` 指向[命令行入口](./scripts/teachkit.py)。以下示例假定技能已复制到 `skills/teachkit/`。

```sh
TK=skills/teachkit/scripts/teachkit.py
python3 "$TK" info
python3 "$TK" init --dry-run
```

`info` 显示目标技能、基准入口、运行时和直接导入的模块。要使用 Learn、Evaluate 或 Improve，先查看预览，再运行 `python3 "$TK" init` 生成缺少的入口。已有文件会保留。执行可信项目代码前，先核对 `bindings` 和 `missing`。详见[自动识别范围（英文）](./references/configuration.md#use-another-benchmark)。

如果项目有自定义运行器，可以请编码助手阅读 [TeachKit 指令](./SKILL.md)，接入项目的测试和判分器，再离线验证一个应通过的正例和一个应失败的反例。

## 选择工作流

| 工作流 | 用途 | 需要的项目基准能力 |
| --- | --- | --- |
| [Sync](./references/configuration.md#sync) | 复核上游变更和受影响的指南，确认后再推进版本。 | 无需基准 |
| [Learn](./references/configuration.md#learn) | 定位相关任务，验证已核实的反馈。 | 题库和检查 |
| [Evaluate](./references/configuration.md#evaluate) | 用相同任务对比基线和当前技能。 | 运行器和判分器 |
| [Improve](./references/configuration.md#improve) | 分析失败，用单独保留的题目检验改动。 | 评测能力和项目策略 |
| [Create](./references/configuration.md#create) | 用经过审核的公开资料生成独立技能。 | 无需基准 |

在项目的 `.teachkit/config.json` 中，用 `skills` 数组选择一个或多个技能目录，用 `benchmark` 指定相对于仓库根目录的基准入口。只需配置一个入口，其余脚本由它导入。详见[项目配置](./references/configuration.md#what-to-keep)和[基准入口](./references/configuration.md#project-entry)。命令行工具输出验证结果，技能、题目、测试或文档的实际修改由维护者或编码助手完成。
