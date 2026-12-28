# TeachKit

[English](./README.md)

筛选后没有匹配项，页面一片空白，评测却通过了。维护者可以用 TeachKit 复现这类漏判，再用同一组题对比两个版本的技能。结合不同语言的源码、文档、测试、示例和开发者反馈，让开发技能和基准测试跟上代码库的变化。

## 复现一次漏判

准备 **Python 3.9+** 运行 TeachKit、**Node.js 26** 运行 AIUI 判分器，以及通过 Git 完整克隆的 [AIUI 仓库](../../README.zh-CN.md)。在**仓库根目录**运行这条离线命令。无需安装依赖、配置模型密钥或获取上游 SDK 仓库。

```sh
python3 skills/teachkit/scripts/teachkit.py learn --case 056
```

预期退出码为 **0**，输出包含 `"passed": true`，且 `results[0]` 里的 `reproduced` 和 `fixed` 都为 `true`。展开 `results[0].results` 就能看到原因。

| 输入 | 公开校验 `publicValid` | 判分器 v4 `before` | 判分器 v5 `after` |
| --- | --- | --- | --- |
| `control` · 原页面 | 通过 | 通过 | 通过 |
| `removed` · 移除空结果提示 | 通过 | 通过 | **失败** |

旧版只检查筛选状态，漏掉了提示缺失的问题。新版会随数据变化检查条件文本。**最后一格失败正是预期结果。** 两个页面都通过了公开校验。另一个独立的 `regression` 输入破坏了原有的 About 操作，两版判分器都应拒绝它。

这次离线复现不产生模型排名，也不能证明眼镜上的实际显示效果。

需要完整副本时，运行 `git clone https://github.com/yodaos-project/AIUI.git`，然后执行 `cd AIUI`。ZIP 或浅克隆可能缺少旧版判分器。如果你打开的是某个提交对应的指南，请先检出该版本。

## 交给编码助手还是直接运行命令

让编码助手先读 [TeachKit 技能说明](./SKILL.md)，再给它一个具体任务。

> 复现案例 056，解释哪项检查漏掉了问题，提出一条回归测试建议。保持开发技能不变。

[命令行工具](./scripts/teachkit.py)核对本地证据并输出 JSON。维护者或编码助手负责核实新反馈并修改题目、判分规则、文档或测试。下面的命令都不会改写开发技能。

收到新问题时，试试 `python3 skills/teachkit/scripts/teachkit.py learn --problem "056 missing empty message"`。它会搜索当前题库并检查相关回归。已有测试通过并不能证明这次反馈已解决。可以[传入一次性反例](../../bench/README.zh-CN.md#当前任务)，或在基准中补充回归。回放原案例无需保留反馈记录。

## 选择工作流

在仓库根目录的 POSIX Shell 中执行 `TK=skills/teachkit/scripts/teachkit.py`。以下五个示例都能离线运行。

| 工作流 | 试一试 | 看什么 |
| --- | --- | --- |
| [Sync](./references/configuration.zh-CN.md#sync) | `python3 -B skills/teachkit/tests/test_portable.py -k sync` | 在 C++、Rust 等变更中定位公开术语。测试只确认临时仓库中的版本。 |
| [Learn](./references/configuration.zh-CN.md#learn) | `python3 "$TK" learn --case 166` | 复现麦克风启动失败。文档示例已通过，原开发技能仍有清理缺口，`relatedSkill.fixed` 和 `issueFixed` 均为 `false`。 |
| [Evaluate](./references/configuration.zh-CN.md#evaluate) | `python3 "$TK" evaluate --tasks 056 --mode on-demand` | 在独立工作区对比基线和当前技能。默认脚本不改代码，`passed` 表示两组运行完整，实际通过题数看 `resolved`。 |
| [Improve](./references/configuration.zh-CN.md#improve) | `python3 "$TK" improve` | 分别查看诊断题和保留题的指南读取次数、必需检查通过数。固定脚本只修改临时页面。 |
| [Create](./references/configuration.zh-CN.md#create) | `python3 "$TK" create --package packages/cloud-integration` | 先核实文件和摘要，再生成独立技能。其他语言可直接提供公开文件清单。 |

默认基线为 Git HEAD。开发技能没有改动时，两组指纹一致。这些命令不会自动改进技能，也不能一键复现四组模型对照实验。

## 三个目录各做什么

- [`skills/teachkit/`](./SKILL.md) 提供助手指令和全部五个工作流的命令。
- [`.teachkit/config.json`](../../.teachkit/config.json) 用 `skills` 数组列出目标技能目录，用 `benchmark` 指定[项目入口](../../bench/teachkit.mjs)。Sync 一起复核这些技能，共用一份本地确认进度。有多个技能时，每次 Evaluate 或 Improve 用 `--skill <目录>` 选一个。
- [`skills/aiui-dev/`](../aiui-dev/SKILL.md) 是 AIUI 评测的现有开发技能。

运行 `python3 "$TK" info` 可以查看运行时、入口和导入的模块，不会执行项目代码。参见[各命令调用哪些脚本](./references/configuration.zh-CN.md#项目入口)。

## 在其他仓库使用 TeachKit

整体复制 `skills/teachkit/`。Python 基准、Sync 和 Create 都无需 Node。生成文件前请核对 [Create 的隔离要求](./references/configuration.zh-CN.md#create)。要接入 Learn、Evaluate 或 Improve，在新仓库根目录运行以下命令。

```sh
python3 skills/teachkit/scripts/teachkit.py init
```

命令默认生成 `bench/teachkit.py`，识别到兼容的 Node 模块时生成 `bench/teachkit.mjs`，不执行项目代码，也不覆盖已有文件。使用前核对 `bindings` 和 `missing`。如果项目有自定义的运行方式，可以对编码助手说「用 TeachKit 接入这个项目的测试和判分器，并离线验证生成的适配文件」。详见[自动识别范围](./references/configuration.zh-CN.md#适配其他项目)。无需复制 [AIUI 基准](../../bench/README.zh-CN.md)中的专属用例。
