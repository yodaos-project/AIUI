# TeachKit

[English](./README.md)

筛选后没有匹配项，页面一片空白，评测却通过了。维护编码技能的开发者可以用 TeachKit 复现这类漏判，把反馈变成回归检查，再用同一组题对比两个版本的技能。

## 复现一次漏判

准备 **Node.js 26** 和通过 Git 完整克隆的 [AIUI 仓库](../../README.zh-CN.md)。在**仓库根目录**运行这条离线命令。无需安装依赖、配置模型密钥或获取上游 SDK 仓库。

```sh
node skills/teachkit/scripts/teachkit.mjs learn --case 056
```

预期退出码为 **0**，输出包含 `"passed": true`，且 `results[0]` 里的 `reproduced` 和 `fixed` 都为 `true`。展开 `results[0].results` 就能看到原因。

| 输入 | 公开校验 `publicValid` | 判分器 v4 `before` | 判分器 v5 `after` |
| --- | --- | --- | --- |
| `control` · 原页面 | 通过 | 通过 | 通过 |
| `removed` · 移除空结果提示 | 通过 | 通过 | **失败** |

旧版只检查筛选状态，漏掉了提示缺失的问题。新版会随数据变化检查条件文本。**最后一格失败正是预期结果。** 两个页面都通过了公开校验。这次离线复现不产生模型排名，也不能证明眼镜上的实际显示效果。

需要完整副本时，运行 `git clone https://github.com/yodaos-project/AIUI.git`，然后执行 `cd AIUI`。ZIP 或浅克隆可能缺少旧版判分器。如果你打开的是某个提交对应的指南，请先检出该版本。

## 交给编码助手还是直接运行命令

让编码助手先读 [TeachKit 技能说明](./SKILL.md)，再给它一个具体任务。

> 复现案例 056，解释哪项检查漏掉了问题，提出一条回归测试建议。保持开发技能不变。

[命令行工具](./scripts/teachkit.mjs)执行已配置的检查并输出 JSON。核实新反馈、设计检查和审阅改动仍需维护者或编码助手参与。下面的命令都不会改写开发技能。

## 选择工作流

在仓库根目录的 POSIX Shell 中执行 `TK=skills/teachkit/scripts/teachkit.mjs`。以下五个示例都能离线运行。

| 工作流 | 试一试 | 看什么 |
| --- | --- | --- |
| [Sync](../../.teachkit/README.md#sync) | `node --test --test-name-pattern='sync binds' .teachkit/tests.mjs` | 比较临时 Git 仓库里的版本，验证目标文件改变后旧确认码会失效，不推进真实项目的状态。 |
| [Learn](../../.teachkit/README.md#learn) | `node "$TK" learn --case 166` | 复现麦克风启动失败。文档示例已通过，原开发技能仍有清理缺口，`relatedSkill.fixed` 和 `issueFixed` 均为 `false`。 |
| [Evaluate](../../.teachkit/README.md#evaluate) | `node "$TK" evaluate --tasks 056 --mode on-demand` | 在独立工作区对比基线和当前技能。默认脚本不改代码，`passed` 表示两组运行完整，实际通过题数看 `resolved`。 |
| [Improve](../../.teachkit/README.md#improve) | `node "$TK" improve` | 分别查看诊断题和保留题的指南读取次数、必需检查通过数。固定脚本只修改临时页面。 |
| [Create](../../.teachkit/README.md#create) | `node "$TK" create --out "$(mktemp -d)/cloud-integration-dev"` | 用审核过的公开文件生成一份独立的 SDK 技能。生成成功不代表模型通过了评测。 |

当前 AIUI 开发技能与基线相同，两组指纹一致。这些命令不会自动改进技能，也不能一键复现四组模型对照实验。

## 三个目录各做什么

- [`skills/teachkit/`](./SKILL.md) 提供可移植的助手指令、命令行入口、Sync 和 Create。
- [`.teachkit/`](../../.teachkit/README.md) 负责对接 AIUI，包含[共享配置](../../.teachkit/config.json)、项目适配器、测试和维护手册。同步确认状态和本地报告不提交到 Git。
- [`skills/aiui-dev/`](../aiui-dev/SKILL.md) 是 AIUI 评测的现有开发技能。

要适配自己的仓库，请从[文件清单、配置字段和适配器约定](../../.teachkit/README.md#项目配置)开始。编写任务和判分规则请看 [AIUI 编码基准测试](../../bench/README.zh-CN.md)。
