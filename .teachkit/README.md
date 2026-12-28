# AIUI TeachKit 维护手册

[中文入门](../skills/teachkit/README.zh-CN.md) · [English walkthrough](../skills/teachkit/README.md) · [项目配置](#项目配置) · [Configuration reference](../skills/teachkit/references/configuration.md)

第一次使用时，先按[离线示例](../skills/teachkit/README.zh-CN.md#复现一次漏判)重放 056。维护者可在 AIUI 仓库根目录使用 Git 完整历史和 Node.js 26 运行下列命令，无需安装依赖。原有 bench 仍支持 Node.js 20。下文的 `TK` 指向[命令行入口](../skills/teachkit/scripts/teachkit.mjs)。

```sh
TK=skills/teachkit/scripts/teachkit.mjs
npm run bench:test
node --test .teachkit/tests.mjs
node "$TK" learn
node "$TK" evaluate --tasks 056 --mode on-demand
node "$TK" improve
node "$TK" create --out "$(mktemp -d)/cloud-integration-dev"
```

## 项目配置

[`skills/teachkit/`](../skills/teachkit/SKILL.md) 提供通用指令和脚本，[`skills/aiui-dev/`](../skills/aiui-dev/SKILL.md) 是被评测的开发技能。仓库根目录的 `.teachkit/` 通过以下六个文件把它们与 AIUI 的评测流程接起来。

| 共享文件 | 用途 |
| --- | --- |
| [README.md](./README.md) | 维护手册，供人查阅。命令不会解析这份文档。 |
| [config.json](./config.json) | 五个工作流共享的项目配置。 |
| [learn.mjs](./learn.mjs) | 根据反馈条目复现历史缺口，验证当前修复。 |
| [evaluate.mjs](./evaluate.mjs) | 准备独立工作区，调用现有 bench 推理、校验与判分，汇总两组结果。 |
| [improve.mjs](./improve.mjs) | 用固定脚本检查指南选择和样式应用，分别汇总诊断题和保留题。 |
| [tests.mjs](./tests.mjs) | 离线集成测试入口，包含独立的 Git 样例和跨项目验证。 |

以下路径只留在本机，已由 [.gitignore](../.gitignore) 排除。Sync 确认后才生成 `state.json`，记录来源标识的摘要 `identity`、已采纳的上游提交 `commit` 和提案摘要 `review`。`state.json.lock` 是确认时独占创建的临时文件。命令默认把 JSON 打印到标准输出，需要保存报告时可自行创建 `.teachkit/local/` 并重定向到其中。工具不会自动扫描该目录。

### config.json 的八个顶层字段

| 字段 | 取值和改动影响 |
| --- | --- |
| `baseline` | AIUI 完整提交 ID，当前为 `a7b138c6…`。决定旧技能、项目文件对照和 Create 的公开输入，也可被 Learn 引用。它与 Sync 的上游进度、bench 评分版本相互独立。 |
| `skill` | 仓库根相对目录 `skills/aiui-dev`，供 Evaluate 和 Improve 读取。修改它不会自动改变 Sync 的显式目标或 Learn 的音频示例路径。 |
| `newSkillFiles` | 候选组额外文件的路径数组，相对 `skill` 目录，当前为 `[]`。候选组读取基线清单对应的当前文件和这里列出的新增文件，未列出的新增文件不参与对照。 |
| `adapters` | `learn`、`evaluate`、`improve` 对应的仓库根相对模块路径。只加载可信代码。Sync 和 Create 由通用入口直接导入。 |
| [`sync`](#sync) | 上游变更的筛选词、公开依据和人工复核范围。 |
| [`feedback`](#learn) | 反馈标识、来源、历史版本、复现方法和缺口说明。 |
| [`design`](#improve) | 诊断题与保留题分组、目标指南和测试输入。 |
| [`create`](#create) | 输出技能名称、公开输入路径、文件对象 ID 和文档标题。 |

### 适配其他项目

整体复制 `skills/teachkit/`，在自己的仓库根创建 `.teachkit/config.json`，先确定本地可读的完整基线提交和目标技能。使用 Sync 或 Create 时替换复核规则或公开包清单。使用其他命令时，为自己的任务和判分器实现 `reproduce(item, revision)`、`evaluate(config, args)` 或 `improve(config, args)`，并在 `adapters` 中指定对应模块。Learn 需要返回 `reproduced`、`fixed` 和 `results`，评估未完成时返回 `passed: false`。先用一组正反例离线验证，再接入更多任务。详见[适配器约定](../skills/teachkit/references/configuration.md#adapt-teachkit-to-another-project)。

## 从基线到评分

`bench/src/schema.js` 从 `bench/tasks/<category>/<id>/task.json` 加载题库。`cli.js` 的 inspect 仅返回公开信息，`workspace.js` 的 prepare 仅复制 workspace。`infer.js` 调用模型和 `agent-tools.js`，后者的 validate_workspace 通过 `validator.js` 和语法检查反馈公开问题。对话结束后 `grader.js` 执行隐藏检查，调用 `behavior.js`、`scenario.js` 与 `style.js`。`outcomes.js` 结合完成状态和产物评分，`summary.js` 处理输入文件，`bench/scripts/run-all.js` 写批量结果和报表。

```sh
D=$(mktemp -d)
node bench/src/cli.js prepare-all --workspaces "$D/start" >/dev/null
node bench/src/cli.js grade-all --workspaces "$D/start" >"$D/grades.json"
```

初始工作区故意未解，预期返回 1、0/80。版本 5 新增的条件提示检查仅用于 056。其他 79 题、公开校验与默认入口注入方式保持不变。跨评分版本需要同一判分器重评两批产物。保留原有未完成状态，不把重评分当成重新推理。

## Sync

先跑无需外部仓库的最小用例。它创建独立的本地 Git 样例，覆盖四类文件、重复预览、目标改动使确认失效、确认重放和下一次比较。

```sh
node --test --test-name-pattern='sync binds' .teachkit/tests.mjs
```

实际核对前设置 `SOURCE` 为只读仓库、`ORIGIN` 为独立核实的 `host/owner/project`。本地首次没有已确认版本，明确指定起点。不要把临时起点记录为已经采纳。

```sh
git -C "$SOURCE" tag --sort=-creatordate | head -2
node "$TK" sync --repo "$SOURCE" --identity "$ORIGIN" --from "$START" --to "$TARGET"
```

每条 `sync.rules[]` 规则包含四个字段。上游增删行按大小写匹配 `terms[]` 中的字面子串，任一命中即列入提案。`evidence` 指向公开依据，`impact` 是给审阅者看的说明，`targets[]` 列出复核文件。文件路径均相对 AIUI 仓库根目录。预览只读上游 Git 对象，同时比较 AIUI 基线与当前工作树中的依据和目标。

计数可能包含测试或示例。未命中规则的改动需要人工核对。核实行为后手工修订相关文件，重新生成并审查提案。只有维护者明确采纳后，才在同一条命令末尾加 `--confirm "$REVIEW"`，值为审查过的 `review`。确认只推进本地状态，后续省略 `--from`。

WebXR 规则用[英文 API 说明](../documentation/3-api/webxr.en-US.md)作依据，列出[开发入口](../skills/aiui-dev/SKILL.md)、[API 索引](../skills/aiui-dev/references/apis/index.md)、[中文 API 说明](../documentation/3-api/webxr.md)、[空间模式指南](../documentation/0-guide/basic/spatial-mode.en-US.md)和[专项测试](../bench/tests/teachkit.test.js)供人工核对。目标列表不代表文件已经修改。专项测试用两种语言的 API 文档片段组装临时 Page，验证返回、拒绝进入、图层失败及异步卸载，保持在原有 80 题之外。

## Learn

```sh
node "$TK" learn --case 056
node "$TK" learn --case 166
```

- 056 来自内部复现。对照使用仓库内的正确样例，反例仅移除空结果提示。重放基线任务和原判分器，再对相同输入运行当前版。公开校验都通过。v4 误收反例，v5 仅通过正例。场景的 `emptyMessage` 包含布尔字段 `flag` 和列表字段 `list`。在命中、无匹配及清空后检查条件文本。支持简单的条件、列表长度和 hidden，复杂分支标为未验证。源码检查不判断文案语义、完整样式级联或实际渲染。
- [公开 Issue #166](https://github.com/yodaos-project/AIUI/issues/166) 提供了可核对的历史版本。用本地模拟接口检查 resume 成功、拒绝时的轨道停止、上下文关闭和定时器。专项测试还检查请求未完成就卸载。此案例的 `scope` 限于中英文 Web Audio 文档，`fixed` 和命令的 `passed` 按该范围判断。另对原 Skill 示例执行相同检查，单列为 `relatedSkill`。当前文档已修复，未改动的 Skill 在拒绝时仍未清理，因此 `relatedSkill.fixed` 和整个问题的 `issueFixed` 均为 `false`。
- 新反馈先核实公开出处和受影响提交，按相同行为归并到一个 key。将复现探针加到 [learn.mjs](./learn.mjs)，用已有题或独立回归证明修复。Issue 正文不能作为脚本执行。只处理可公开证据。

`feedback[]` 的 `key` 是字符串，保留前导零。同一标识的来源合并去重，`probe` 或 `revision` 冲突会报错。`source.kind` 标明来源类别，`source.task` 为 `empty` 指定题目，`source.url` 仅用于追溯。历史版本 `revision` 可写 `baseline` 或完整提交 ID。`probe` 选择已实现的 `empty` 或 `audio` 检查，`gap` 是报告中的缺口说明。

## Evaluate

```sh
node "$TK" evaluate
node "$TK" evaluate --tasks 051,052,053 --mode on-demand
```

默认用无编辑的离线工具调用核对完整链路。基线组读取固定 Git 版本，候选组读取同一清单中的当前文件及 `newSkillFiles` 指定的新文件。两组使用相同的当前题库和判分器，每次新建工作区。结果记录题库、运行器和 Skill 指纹，分列已计划、未运行、模型错误、步数耗尽、公开校验、必需项、回归、未验证和设备状态。未完成、异版本、重复或缺项不输出可比较比率。离线与子集均不排名。`passed` 表示流程完整，题目通过数见 `resolved`。退出码 1 表示流程未完成或复现不符，2 表示参数或执行错误。

默认 `inline` 注入 SKILL.md，`on-demand` 通过工具按需读取。只有已获授权、核对所有公开输入及服务范围后，才可添加 `--provider openai --model "$MODEL"` 等现有 bench 参数。联网评测会拒绝任务工作区内未跟踪的文件。运行前仍需检查已跟踪文件的本地修改。密钥仅从对应环境变量读取，未配置时标为未运行。不要把历史轨迹或判分器提供给模型。原始模型消息不写入 TeachKit 报告。使用可信输入运行本地行为检查，Node VM 不能隔离恶意代码。

真机证据默认记为未运行。可用 `--device "$FILE"` 读取本地 JSON 数组，每条填写 `arm`（before 或 after）、`task`（完整 ID）、`artifact`（对应行的内容摘要）和 `status`（passed、failed 或 unverified）。只接受与本次产物一致的独立观测。真机结果不改变静态成绩。

## Improve

```sh
node "$TK" improve
```

`design.train` 和 `design.holdout` 使用三位题号字符串。预先将 051–053 分为诊断组，054–055 留作改动后回归。已知旧结果，不能声称盲测。[固定探针](./improve.mjs) 直接导入同目录的 `evaluate.mjs`，仅改 `adapters.evaluate` 不会改变此调用。脚本在技能入口中按设备名寻找设计链接，与技能根相对路径 `design.guide` 一致时才请求该指南。Evaluate 按同一路径统计成功读取次数。`design.other` 是彩色指南路径，`design.aliases` 是设备名数组，**仅测试使用**，不会注册运行时别名。

分别检查四个问题。

| 问题 | 判据和处理 |
| --- | --- |
| 指南选择 | 检查入口能否按产品名找到目标链接，另测彩色设备和未知设备。 |
| 文档歧义 | 区分可读性范围和正常状态默认值，明确角色选择与安全区。 |
| 规范执行 | 对照实际节点、继承和覆盖，记录必需检查和行为回归。读取指南不保证落实。 |
| 判分偏差 | 固定 class 和有限的级联解析可能漏掉等效结构，未验证项单列，保留原有判据。 |

查看报告里各组的 `readGuide`、`requiredPassed` 和 `resolved`，分别判断是否读到指南、落实多少必需检查和通过多少整题。此命令依赖 AIUI 适配及固定基线，只运行有限的脚本化设计检查，不自动改写 Skill。模型表现和真机视觉质量需要另行验证。

此版本保持 `skills/aiui-dev` 与基线一致，`newSkillFiles` 为空。在干净检出中两组指纹相同，固定探针无法从入口按具体设备名选中单绿指南。运行 `node --test --test-name-pattern='a temporary Skill' .teachkit/tests.mjs` 可用独立的临时 Git 仓库验证新增指南、按需读取和回归对照。夹具只用于测试，结果不计为项目 Skill 的改进。

## Create

```sh
DEST=$(mktemp -d)
node "$TK" create --out "$DEST/cloud-integration-dev"
node --test --test-name-pattern='create denies' .teachkit/tests.mjs
```

`create.name` 是技能名称，须与仓库外新建输出目录的末级名称一致。`create.packageRoot` 相对仓库根目录。`create.files` 的 `manifest`、`source`、`docs` 分别指定包元数据、源码和 README，每项都是 `[包内相对路径, Git blob ID]`。`create.license` 使用相同结构，路径相对仓库根目录。更换基线或包时应复核分发权限和文件内容 ID。`create.api` 与 `create.example` 匹配 README 二级标题原文，当前为 `API` 和 `Usage`。

当前示例使用公开的 `@yodaos-pkg/cloud-integration` SDK 1.2.0。生成进程环境为空，通过标准输入接收技能名、标题和三份公开文本，父进程另附许可证。测试验证未授权读取失败、内容指纹变更被拒绝、现有输出不覆盖。将生成目录复制到另一个临时项目，仅安装已固定的源码和包描述，通过本地 fetch 替身运行通知示例，禁止真实网络和 WebSocket 使用。生成结果的示例测试与人工 Skill 的 80 题成绩分开。
