# 在仓库中使用 TeachKit

[中文入门](../README.zh-CN.md) · [English](./configuration.md) · [助手指令](../SKILL.md)

准备 Node.js 26、Git 和可信的完整仓库。在仓库根目录执行 `TK=skills/teachkit/scripts/teachkit.mjs`，再运行下面的命令。脚本无需安装 npm 依赖。

## 项目配置

如果 Git 只跟踪一份 TeachKit 以外的 `skills/*/SKILL.md`，命令可以自动找到它。AIUI 有多个技能，所以[完整配置](../../../.teachkit/config.json)只指定目标技能相对于仓库根目录的位置。

```json
{
  "skill": "skills/aiui-dev"
}
```

| 用途 | 输入和留存方式 |
| --- | --- |
| 长期偏好 | 本仓库在 `.teachkit/` 中只跟踪 `config.json`。只有一个可发现技能的项目可以省略它。 |
| 一次性输入 | 命令参数或临时 JSON 提供问题、术语、复核目标、题目分组或公开文件选择。命令不保存输入清单。 |
| 上次确认进度 | 仅 Sync 写入 `.teachkit/state.json`。此文件、临时锁 `.teachkit/state.json.lock` 和可选的 `.teachkit/local/` 均应由 Git 忽略。旧状态可以继续使用。 |
| 回归证据 | 长期成果放在任务、判分器、测试或修正后的示例中。原始反馈和轨迹不进入仓库。 |

默认项目基线是 `HEAD`。为兼容旧配置，若其中已有 `baseline` 会继续读取。可用 `--baseline <ref>` 覆盖为另一个可信的本地提交。报告记录完整提交 ID，历史案例各自固定复现版本。命令默认向标准输出打印 JSON 并清理临时工作区。需要报告时显式重定向，只有确认后的 Create 会在仓库外生成新技能。

## Sync

首次比较当前仓库的两个提交可用 `node "$TK" sync --from HEAD~1`。若要核对另一份本地检出，把 `SOURCE` 设为该目录，独立核实其来源并把规范化的 `host/owner/project` 赋给 `ORIGIN`。选择本地可读的 `START` 和 `TARGET` 版本。

```sh
node "$TK" sync --repo "$SOURCE" --identity "$ORIGIN" --from "$START" --to "$TARGET"
```

- 扫描所有文本增删行，文件名仅用于粗分源码、API、文档、示例、测试和其他。二进制与未命中项仍要人工复核。
- 默认从 Git 跟踪的技能 Markdown 中提取反引号包围的公开标识符。可用 `--terms render,attach` 指定区分大小写的字面子串，用 `--evidence docs/api.md` 指定公开依据，用 `--targets guide.md,examples/view.rs` 指定相对项目根目录的复核范围。只提供允许公开的标识和路径。
- C++ 实现变化可能影响 JavaScript API、Python 示例或测试。计数和命中目标只提供审阅线索，不能证明行为改变或文件已经修改。需要结合源码、约定和测试判断。

修改相关文件后重新预览。只有明确采纳本次结果时，才把输出的 `review` 摘要赋给 `REVIEW`，在同一命令末尾加 `--confirm "$REVIEW"`。本地状态仅含来源标识的摘要、最后确认的提交和提案摘要。下次省略 `--from`，重复确认相同目标返回 `unchanged`。可先运行[混合语言回归](../tests/portable.test.mjs)，它只更新临时项目。

## Learn

```sh
node "$TK" learn --case 056
node "$TK" learn --case 166
node "$TK" learn --problem "056 missing empty message"
```

前两条重放[历史回归](../../../bench/teachkit/regressions.mjs)。056 来自内部复现。[公开 Issue 166](https://github.com/yodaos-project/AIUI/issues/166) 涉及麦克风清理。中英文文档示例已通过，现有开发技能在启动被拒绝时仍未清理。除文档范围的结果外，还要看 `relatedSkill.fixed` 与 `issueFixed`。

收到新反馈先核实来源。命令用公开题号和描述词匹配，附带题号可减少歧义。`related-regression` 仅说明已有用例的检查结果。用 `--omit "$TEXT"` 可以临时删除 AIUI 场景样例中唯一出现的一段文字，见[实际反例](../../../bench/README.zh-CN.md#当前任务)。也可用 `--input -` 从标准输入读取，或用 `--input "$FILE"` 传入单个 JSON 对象或数组。每项包含 `problem`、可选的 `task` 和 `omit` 字符串。同题相同删除项只执行一次。报告不回显提交的问题和删除文字。

核对正确实现、必需检查失败的反例和独立回归失败的对照。遇到 `gap`、匹配歧义、缺题或缺少样例时，应人工核实，补充或强化题目与回归，再重跑验证。文档问题可直接测试示例。不要执行反馈原文。AIUI 的一次性删除检查适用于已有场景样例，更复杂的问题需要编写项目测试。

## Evaluate

```sh
node "$TK" evaluate --tasks 056 --mode on-demand
node "$TK" evaluate
```

默认对当前 80 题运行不编辑代码的离线脚本。基线技能取自 Git 提交，候选组使用受 Git 跟踪的当前文件，包含已暂存的新增文件。不会自动加入未跟踪的笔记。联网前仍须逐项检查本地改动。两组使用相同的当前题库和判分器。对照时固定模型、评分版本与技能读取方式，可选默认的 `inline` 或按需读取的 `on-demand`。

`passed` 表示两组执行完整。另看 `resolved`、计划题数、公开校验、隐藏判分失败、未验证、缺失和模型错误。批次不完整时不计算差值，离线及子集结果不排名。经授权并核对公开输入后才可使用 `--provider`、`--model` 和对应密钥。禁止把隐藏判分、私人源码或轨迹交给模型。`--max-steps` 控制步数。`--device` 读取按 `arm`、完整题号、产物摘要和状态绑定的真机观察，不影响判分。

## Improve

执行 `node "$TK" improve` 检查指南选择和规范落实。AIUI 的[设计探针](../../../bench/teachkit/design.mjs)使用单绿设计系列，当前分为诊断题 051–053 和保留题 054–055。历史结果已知。要事先固定其他分组，同时传入 `--train` 和 `--holdout`，用逗号分隔互不重复的题号。

分开看 `readGuide`、`requiredPassed` 和 `resolved`。当前未修改的技能仍不能让脚本按设备名找到单绿指南。需区分指南选择、文档歧义、规范执行和判分偏差。固定脚本仅修改临时页面，成功路由用独立样例测试。这些命令不验证真机显示，也不会重现四组模型对照实验。

## Create

任何语言都可以从同一份已审查的提交里选择公开源码、API 文档、可运行示例与许可证。结合项目测试核对行为。例如 Rust 库可以用下面的一次性 JSON。

```json
{
  "name": "display-dev",
  "symbol": "render",
  "source": "src/lib.rs",
  "api": "public.md",
  "example": "examples/view.rs"
}
```

使用 `node "$TK" create --input "$FILE"`，或用 `--input -` 从标准输入读取。路径相对于仓库根，`license` 默认取 `LICENSE`。脚本检查三个公开文本中是否都出现该标识符。语义、示例依赖、链接和分发权限仍需人工复核。[独立测试](../tests/portable.test.mjs)演示了这条路径。

另有一个 JavaScript 包提取器，要求提供 `package.json`、具有命名导出的 `index.js`、含 `API` 与 `Usage` 二级标题、方法说明和 JavaScript 代码块的 README。在 AIUI 中可先预览公开云服务包。

```sh
node "$TK" create --package packages/cloud-integration
```

核对报告中的提交、路径、Git blob ID 和许可证。审核通过后，把本次摘要赋给 `REVIEW`，对同一份选择传入 `--confirm` 和仓库外的全新目录，目录名应与报告中的技能名一致。

```sh
node "$TK" create --package packages/cloud-integration --confirm "$REVIEW" --out "$(mktemp -d)/cloud-integration-dev"
```

更换选择或版本会使旧摘要失效。子进程在空目录和空环境中通过标准输入接收已确认的公开文本，禁止访问文件系统、子进程、工作线程和网络，不执行 SDK。父进程另附许可证。用独立项目及本地模拟请求验证生成物，生成结果不计为模型成绩。

## 适配其他项目

整体复制 `skills/teachkit/`。Sync 和 Create 无需基准。其余命令按约定读取可信的 `bench/teachkit.mjs`，只需实现使用到的接口。参考 [AIUI 对接代码](../../../bench/teachkit.mjs)和[不依赖 AIUI 的示例](../tests/portable.test.mjs)。

- Learn 使用 `tasks()` 的公开 `id` 与 `description`，调用 `verify({task, baseline, omit})` 获得含 `fixed` 的结果，缺少样例时返回 null。可选的 `replay(key)` 返回含 `revision`、`reproduced` 和 `fixed` 的历史案例。
- Evaluate 使用含公开 `workspace/` 的任务目录、`GRADING_VERSION`、`skillFingerprint`、`summarizeOutcomes` 及 `benchmark(args, policy)`。后者返回 `{ enabled, meta, attempt }`。每次尝试在独立工作区准备输入，推理前调用 `checkInputs()`，只返回脱敏结果。模型接入与判分归项目维护。
- Improve 另需 `designTasks(catalog)` 返回 `train` 和 `holdout`，并提供可重复的离线 `designPolicy`。

在 AIUI 仓库根执行 `npm run bench:test` 检查基准。执行 `node --test skills/teachkit/tests/portable.test.mjs bench/tests/teachkit-integration.mjs` 运行可移植性与 AIUI 集成测试。
