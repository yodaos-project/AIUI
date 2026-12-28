# 在仓库中使用 TeachKit

[中文入门](../README.zh-CN.md) · [English](./configuration.md) · [助手指令](../SKILL.md)

准备 Python 3.9+、Git 和可信的完整仓库。AIUI 的基准命令还需 Node.js 26。在仓库根目录执行 `TK=skills/teachkit/scripts/teachkit.py`，再运行下面的命令。无需安装 pip 或 npm 依赖。

## 项目配置

TeachKit 自动发现 Git 跟踪的 `skills/*/SKILL.md`，排除自己。要限定范围或使用其他目录，可在 `skills` 数组里填写一个或多个相对于仓库根目录的技能目录，路径不能重复或互相嵌套。AIUI 的[共享配置](../../../.teachkit/config.json)让现有 80 题继续只评测开发技能。

```json
{
  "skills": ["skills/aiui-dev"],
  "benchmark": "bench/teachkit.mjs"
}
```

同时维护两个技能的项目可以写 `{"skills":["skills/device","skills/view"]}`。旧版单个 `skill` 字符串仍可单独使用。

- Sync 默认一起复核全部目标技能，共用一份上游确认进度。显式传入 `--targets` 会替换本次复核清单。
- Evaluate 和 Improve 每次只比较一个技能的两个版本。有多个候选时，用 `python3 "$TK" evaluate --skill skills/view` 或 `python3 "$TK" improve --skill skills/device` 指定目录。报告标明所选目录，各技能的输入和分数分开。
- Learn 验证项目任务和回归用例。Create 从生成输入中排除全部已配置的技能目录。

| 用途 | 输入和留存方式 |
| --- | --- |
| 长期偏好 | 本仓库在 `.teachkit/` 中只跟踪 `config.json`。省略文件时使用所有可发现的开发技能。 |
| 一次性输入 | 命令参数或临时 JSON 提供问题、术语、复核目标、题目分组或公开文件选择。命令不保存输入清单。 |
| 上次确认进度 | 仅 Sync 写入 `.teachkit/state.json`。此文件、临时锁 `.teachkit/state.json.lock` 和可选的 `.teachkit/local/` 均应由 Git 忽略。旧状态可以继续使用。 |
| 回归证据 | 长期成果放在任务、判分器、测试或修正后的示例中。原始反馈和轨迹不进入仓库。 |

默认项目基线是 `HEAD`。为兼容旧配置，若其中已有 `baseline` 会继续读取。可用 `--baseline <ref>` 覆盖为另一个可信的本地提交。报告记录完整提交 ID，历史案例各自固定复现版本。命令默认向标准输出打印 JSON 并清理临时工作区。需要报告时显式重定向，只有确认后的 Create 会在仓库外生成新技能。

## 项目入口

`benchmark` 是相对于仓库根目录的一个模块路径。Python 项目可以写 `"benchmark": "bench/teachkit.py"`。省略时，TeachKit 自动查找这个文件或 `bench/teachkit.mjs`。两个文件都存在时需要明确指定。命令行字符串、绝对路径和符号链接均不接受。其他脚本由入口模块导入，配置里只需维护一个路径。

运行 `python3 "$TK" info` 可查看技能目录、入口、运行时、直接导入的模块及各工作流需要的函数，不执行项目代码。[Python 命令行入口](../scripts/teachkit.py)仅在 Learn、Evaluate 和 Improve 中调用[基准加载器](../scripts/benchmark.py)。Python 模块直接加载，`.mjs` 模块使用[可选 Node 适配器](../adapters/node.mjs)。AIUI 的[项目入口](../../../bench/teachkit.mjs)负责以下调用。

| 命令 | 在 AIUI 中调用哪些脚本 |
| --- | --- |
| Learn | [反馈匹配](../scripts/learn.py)用 [schema.js](../../../bench/src/schema.js) 的 `tasks()` 找题，调用 [regressions.mjs](../../../bench/teachkit/regressions.mjs) 的 `verify()` 验证。回放历史案例直接调用 `replay()`。 |
| Evaluate | [配对评测](../scripts/evaluate.py)调用 `benchmark()`。每次尝试使用[工作区准备](../../../bench/src/workspace.js)、[推理](../../../bench/src/infer.js)、[公开校验](../../../bench/src/agent-tools.js)和[判分](../../../bench/src/grader.js)，结果由 [outcomes.js](../../../bench/src/outcomes.js) 汇总。 |
| Improve | [design.mjs](../../../bench/teachkit/design.mjs)提供题目分组和离线执行策略，复用同一套评测流程。 |
| Sync 和 Create | [Sync](../scripts/sync.py) 读取本地 Git 历史，[Create](../scripts/create.py) 使用选定的 Git 文件对象，都不加载项目基准。 |

[bench/tests](../../../bench/tests/) 下的脚本只在测试时运行，命令行工具不会扫描并执行这些脚本。

## Sync

首次比较当前仓库的两个提交可用 `python3 "$TK" sync --from HEAD~1`。若要核对另一份本地检出，把 `SOURCE` 设为该目录，独立核实其来源并把规范化的 `host/owner/project` 赋给 `ORIGIN`。选择本地可读的 `START` 和 `TARGET` 版本。

```sh
python3 "$TK" sync --repo "$SOURCE" --identity "$ORIGIN" --from "$START" --to "$TARGET"
```

- 扫描所有文本增删行，文件名仅用于粗分源码、API、文档、示例、测试和其他。二进制与未命中项仍要人工复核。
- 默认从 Git 跟踪的技能 Markdown 中提取反引号包围的公开标识符。可用 `--terms render,attach` 指定区分大小写的字面子串，用 `--evidence docs/api.md` 指定公开依据，用 `--targets guide.md,examples/view.rs` 指定相对项目根目录的复核范围。只提供允许公开的标识和路径。
- C++ 实现变化可能影响 JavaScript API、Python 示例或测试。计数和命中目标只提供审阅线索，不能证明行为改变或文件已经修改。需要结合源码、约定和测试判断。

修改相关文件后重新预览。只有明确采纳本次结果时，才把输出的 `review` 摘要赋给 `REVIEW`，在同一命令末尾加 `--confirm "$REVIEW"`。本地状态仅含来源标识的摘要、最后确认的提交和提案摘要。下次省略 `--from`，重复确认相同目标返回 `unchanged`。可先运行[混合语言回归](../tests/test_portable.py)，它只更新临时项目。

## Learn

```sh
python3 "$TK" learn --case 056
python3 "$TK" learn --case 166
python3 "$TK" learn --problem "056 missing empty message"
```

前两条重放[历史回归](../../../bench/teachkit/regressions.mjs)。056 来自内部复现。[公开 Issue 166](https://github.com/yodaos-project/AIUI/issues/166) 涉及麦克风清理。中英文文档示例已通过，现有开发技能在启动被拒绝时仍未清理。除文档范围的结果外，还要看 `relatedSkill.fixed` 与 `issueFixed`。

收到新反馈先核实来源。命令用公开题号和描述词匹配，附带题号可减少歧义。`related-regression` 仅说明已有用例的检查结果。用 `--omit "$TEXT"` 可以临时删除 AIUI 场景样例中唯一出现的一段文字，见[实际反例](../../../bench/README.zh-CN.md#当前任务)。也可用 `--input -` 从标准输入读取，或用 `--input "$FILE"` 传入单个 JSON 对象或数组。每项包含 `problem`、可选的 `task` 和 `omit` 字符串。同题相同删除项只执行一次。报告不回显提交的问题和删除文字。

核对正确实现、必需检查失败的反例和独立回归失败的对照。遇到 `gap`、匹配歧义、缺题或缺少样例时，应人工核实，补充或强化题目与回归，再重跑验证。文档问题可直接测试示例。不要执行反馈原文。AIUI 的一次性删除检查适用于已有场景样例，更复杂的问题需要编写项目测试。

## Evaluate

```sh
python3 "$TK" evaluate --tasks 056 --mode on-demand
python3 "$TK" evaluate
```

默认对当前 80 题运行不编辑代码的离线脚本。基线技能取自 Git 提交，候选组使用受 Git 跟踪的当前文件，包含已暂存的新增文件。不会自动加入未跟踪的笔记。联网前仍须逐项检查本地改动。两组使用相同的当前题库和判分器。对照时固定模型、评分版本与技能读取方式，可选默认的 `inline` 或按需读取的 `on-demand`。

`passed` 表示两组执行完整。另看 `resolved`、计划题数、公开校验、隐藏判分失败、未验证、缺失和模型错误。批次不完整时不计算差值，离线及子集结果不排名。经授权并核对公开输入后才可使用 `--provider`、`--model` 和对应密钥。禁止把隐藏判分、私人源码或轨迹交给模型。`--max-steps` 控制步数。`--device` 读取按 `arm`、完整题号、产物摘要和状态绑定的真机观察，不影响判分。

## Improve

执行 `python3 "$TK" improve` 检查指南选择和规范落实。AIUI 的[设计探针](../../../bench/teachkit/design.mjs)使用单绿设计系列，当前分为诊断题 051–053 和保留题 054–055。历史结果已知。要事先固定其他分组，同时传入 `--train` 和 `--holdout`，用逗号分隔互不重复的题号。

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

使用 `python3 "$TK" create --input "$FILE"`，或用 `--input -` 从标准输入读取。路径相对于仓库根，`license` 默认取 `LICENSE`。脚本检查三个公开文本中是否都出现该标识符。语义、示例依赖、链接和分发权限仍需人工复核。[独立测试](../tests/test_portable.py)演示了这条路径。

另有一个 JavaScript 包提取器，要求提供 `package.json`、具有命名导出的 `index.js`、含 `API` 与 `Usage` 二级标题、方法说明和 JavaScript 代码块的 README。在 AIUI 中可先预览公开云服务包。

```sh
python3 "$TK" create --package packages/cloud-integration
```

核对报告中的提交、路径、Git blob ID 和许可证。审核通过后，把本次摘要赋给 `REVIEW`，对同一份选择传入 `--confirm` 和仓库外的全新目录，目录名应与报告中的技能名一致。

```sh
python3 "$TK" create --package packages/cloud-integration --confirm "$REVIEW" --out "$(mktemp -d)/cloud-integration-dev"
```

更换选择或版本会使旧摘要失效。确认生成需要 macOS 沙盒或安装系统库 libseccomp 的 Linux，隔离不可用时停止生成。[Python 子进程](../scripts/generate.py)在空目录和空环境中启动，限制文件、进程和网络访问，验证三次读取均被拒绝后才从标准输入读取已审核的文本，不执行 SDK。父进程另附许可证。用独立项目及本地模拟请求验证生成物，生成结果不计为模型成绩。

## 适配其他项目

整体复制 `skills/teachkit/` 即可使用 Sync 和 Create，无需基准。[AIUI 对接代码](../../../bench/teachkit.mjs)、[回归用例](../../../bench/teachkit/regressions.mjs)和[设计探针](../../../bench/teachkit/design.mjs)仅适用于本仓库。

```sh
python3 "$TK" init --dry-run
python3 "$TK" init
```

第一条命令预览拟生成的代码。第二条创建配置指定的入口，已存在则返回 `preserved`。未指定时，默认生成 `bench/teachkit.py`，识别到兼容的 Node 模块时生成 `bench/teachkit.mjs`。命令不会改写配置。两条命令都不会执行项目代码。后续基准命令会加载项目模块，请先检查生成的引用，并只在可信仓库里运行。

- `bindings` 列出 Python 模块（如 `bench/src/runner.py`）中的函数和赋值，或从 `bench/index.mjs`、`bench/src/runner.mjs`、`bench/src/grader.ts` 等常见 JS 或 TS 模块中识别的直接导出声明，如 `export function` 和 `export const`。[识别逻辑](../scripts/setup_bench.py)按名称匹配，无法核实函数签名。遇到同名冲突会停止生成。
- `catalog` 优先使用项目的 `tasks()`，其次读取 Git 跟踪的 `bench/tasks/**/task.json`。内置目录只向运行器提供公开 ID、描述和任务目录。没有题库时，Learn 可以根据 `test/`、`tests/` 和 `bench/tests/` 下的常见测试文件名定位反馈。仅匹配文件名会返回 `needs-fixture`，不计分。
- `missing` 列出离线运行缺少的接口。可以请使用 [TeachKit](../SKILL.md) 的编码助手接入实际运行器，验证正反例。CLI 能生成已识别接口的对接代码，无法从任意测试中推断可靠的判分规则。运行 `python3 -B skills/teachkit/tests/test_portable.py -k init` 可验证[独立项目示例](../tests/test_portable.py)。

### 基准接口

Python 函数使用字典传参。`verify(request)` 与 `attempt(request)` 各接收一个字典，后者在推理前调用 `request["checkInputs"]()`。也支持 `design_policy` 等下划线命名。参见[可运行的 Python 示例](../tests/test_portable.py)。

- Learn 使用 `tasks()` 的公开 `id` 与 `description`，调用 `verify({task, baseline, omit})` 获得含 `fixed` 的结果，缺少样例时返回 null。可选的 `replay(key)` 返回含 `revision`、`reproduced` 和 `fixed` 的历史案例。
- Evaluate 使用含公开 `workspace/` 的任务目录、`GRADING_VERSION` 和 `benchmark(args, policy)`。后者返回 `{ enabled, meta, attempt }`。每次尝试在独立工作区准备输入，推理前调用 `checkInputs()`，只返回脱敏结果。模型接入与判分归项目维护。离线时 TeachKit 可计算文件指纹和汇总结果。真实模型运行还需要项目提供 `skillFingerprint` 和 `summarizeOutcomes`。
- Improve 另需 `designTasks(catalog)` 返回 `train` 和 `holdout`，并提供可重复的离线 `designPolicy`。

在 AIUI 仓库根执行 `npm run bench:test` 检查基准。执行 `python3 -B skills/teachkit/tests/test_portable.py` 和 `node --test bench/tests/teachkit-integration.mjs` 运行可移植性与 AIUI 集成测试。
