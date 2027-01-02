# AIUI Coding Benchmark

[English](README.md) · [TeachKit 指南](../skills/teachkit/README.zh-CN.md) · [离线复现 056](#teachkit)

`bench/` 用于衡量 AI 编码代理创建、修改、修复、迁移 AIUI 项目，以及对齐设计规范的能力，也用于回归测试 `aiui-dev` skill。只有 `required`、`regression` 检查全部通过，且 `constraints` 没有违规，任务才算 **resolved**。推理还要求代理以 `status: completed` 结束。批次得分为通过次数除以全部计划尝试次数。

评分器检查项目源码、manifest 和部分处理函数的行为，不比较固定补丁，也不验证设备渲染。交给模型的公开输入只有任务描述和准备好的工作区；`task.json` 中的评分规则应对模型隐藏。

`app.json.pages` 中的每个路由都必须解析出非空白的 AIX 工具描述。校验器读取页面的 `<script def>` 或对应的 `.json`，优先使用 `description`，仅在该字段缺省或为 `null` 时使用 `navigationBarTitleText`。

## 本地运行

需要 Node.js 20 或更新版本，不需要 `npm install` 或 Docker。以下命令都在 AIUI 仓库根目录执行。

### 检查测试框架

```sh
npm run bench:test
npm run --silent bench -- list
npm run --silent bench -- inspect 002-create-counter
```

`list` 和 `inspect` 只输出公开的任务信息。编写任务时，如需查看隐藏评分规则，直接打开对应的 `bench/tasks/<category>/<id>/task.json`。

### 手工或用外部 Agent 跑单个任务

```sh
npm run --silent bench -- prepare 002-create-counter --workspace /tmp/aiui-counter
# 修改 /tmp/aiui-counter，或只把该目录和打印出的任务描述交给 Agent。
npm run --silent bench -- grade 002-create-counter \
  --workspace /tmp/aiui-counter --output bench/results/counter.grade.json
npm run --silent bench -- summary bench/results/counter.grade.json
```

`prepare` 复制初始项目，目标目录已存在时会拒绝执行。每次尝试都使用新的目录。`grade ID` 不带 `--workspace` 时会给仓库内的初始 fixture 评分；初始状态通常应为未通过。

### 用 API 模型跑单个任务

可以在本地环境设置 `DEEPSEEK_API_KEY`，也可以把密钥存在仓库外的文本文件中。不要把密钥写进任务 fixture 或结果文件。

```sh
npm run --silent bench -- infer 002-create-counter \
  --workspace /tmp/aiui-counter-infer \
  --api-key-file /path/to/deepseek.key \
  --model deepseek-flash \
  --output bench/results/counter.infer.json
npm run --silent bench -- summary bench/results/counter.infer.json
```

运行 OpenAI 时，设置 `OPENAI_API_KEY`，也可以通过 `--api-key-file` 指定存有 OpenAI 密钥的文件。

```sh
npm run --silent bench -- infer 002-create-counter \
  --workspace /tmp/aiui-counter-openai \
  --provider openai --model gpt-6.2-sol \
  --output bench/results/counter.openai.infer.json
```

`--provider openai` 默认使用 `gpt-6.2-sol`。直接指定 `gpt-*` 或 `o` 系列模型 ID 时，CLI 也会自动选择 OpenAI。要运行其他支持 Responses 函数调用的 OpenAI 模型，通过 `--provider openai --model` 指定准确的 API 模型 ID。两个参数都省略时，默认使用 DeepSeek 的 `deepseek-flash`。OpenAI 使用 Responses API，关闭响应存储，沿用模型默认推理强度，每轮输出上限为 16,384 token。

使用兼容 OpenAI Chat Completions 的网关时，指定 `--provider custom --api-protocol chat-completions`，传入 API 基础地址和准确的模型 ID。评测程序会在基础地址后拼接 `/chat/completions`。在执行环境中设置 `AIUI_BENCHMARK_API_KEY`，或在运行 `infer` 时通过 `--api-key-file` 传入密钥。需要让地址留在环境配置中时，省略 `--base-url` 并设置 `AIUI_BENCHMARK_API_BASE_URL`。

```sh
npm run --silent bench -- infer 002-create-counter \
  --workspace /tmp/aiui-counter-gateway \
  --provider custom --api-protocol chat-completions \
  --base-url https://gateway.example.com/v1 --model your-model-id \
  --output bench/results/counter.gateway.infer.json
```

所选模型须支持 Chat Completions 函数调用。API 返回 token 用量时，评测结果会记录用量。网关运行的美元费用显示为不可用。

`infer` 会在工作区不存在时先准备项目，再调用模型并评分。每次从初始状态运行时，请选择 AIUI 仓库外的新工作区。`--skill` 可指定其他 `aiui-dev` 目录。`--max-steps` 默认 30，范围为 1–100。结果包含调用轨迹、token 用量、skill 指纹、状态和评分。API 密钥仅用于请求。

模型可使用工作区列举/读写工具、删除单个普通文件的 `delete_workspace`、只读 skill 工具，以及 `validate_workspace`。校验只检查公开 AIUI 源码规则和 JSON/JavaScript 语法，不执行提交的代码，也不透露任务隐藏评分；运行时、布局、设备及未支持的 TypeScript 检查会列为未验证。模型会话没有 shell、构建、测试运行器或预览工具。完成需求和可用检查后应结束；写入并重读校验脚本不等于执行。删除过时源码形式，不要用空文件代替删除。

### 跑完整任务集

使用外部 Agent 时，先准备所有工作区，再分别执行，最后统一评分：

```sh
npm run --silent bench -- prepare-all --workspaces /tmp/aiui-bench-manual
# 根据输出的描述和工作区逐个运行 Agent。
npm run --silent bench -- grade-all \
  --workspaces /tmp/aiui-bench-manual --output-dir bench/results/manual
```

批量脚本为每个任务创建独立工作区并调用 `infer`，生成 `summary.json`、`report.md`、每个任务的推理轨迹和工作区。它接受相同的 provider、协议、基础地址和模型参数。运行 DeepSeek 时设置 `DEEPSEEK_API_KEY`，运行 OpenAI 时设置 `OPENAI_API_KEY`，使用 `--provider custom` 时设置 `AIUI_BENCHMARK_API_KEY`。

```sh
node bench/scripts/run-all.js \
  --model deepseek-flash --max-steps 30 --concurrency 4 \
  --output-dir bench/results/local-run
```

`--concurrency` 默认 4，范围为 1–32；设为 1 时串行执行。报告保持任务目录顺序，每个任务的模型轮次仍依次执行。并发会增加同时发出的 API 请求数，遇到限流或资源不足时可降低并发数。

每轮使用新的输出目录。任务未通过或 CLI 出错时，批量脚本仍会继续，只要有任务未通过就以非零状态退出。完整轨迹的 `grading.resolved` 单独表示产物评分。完整轨迹、标准输出简报和批次记录的顶层 `resolved` 都要求推理已完成且产物通过。

用 `npm run --silent bench -- summary bench/results/local-run/summary.json` 汇总整批结果。汇总同一批次目录内的 `*.infer.json` 或 `*.stdout.json` 时也会读取同目录批次清单，遗漏的尝试计为缺失，已知的 CLI 错误保留在分母中。没有计划清单的散文件标记为 `coverage: observed-only`，不参与排名。单独的 `grade` 文件只衡量产物。批次报告须单独传入。同一任务可以多次尝试，重复文件或重复的 `attemptId` 会报错。

`statusCounts` 区分已完成、`max_steps`、`error`、`cli_error`、缺失和未知记录。已完成组用 `completedPassed` 和 `completedFailed` 分列通过和未通过。若没有已完成且评分明确的尝试，批次写入 `rankable: false`、`invalidReason` 和 `resolvedRate: null`。Actions 在 **Unranked** 中保留原因和诊断信息，历史报告缺少状态证据时也不排名。已完成但全部未通过的批次仍计零分。

有 AIX CLI 时，还可以对工作区执行 `aix check <workspace> --format json` 和 `aix pack <workspace> --output <file.aix>`，检查源码与打包。

退出码：`grade` 和 `infer` 在任务通过时返回 0，未通过或未完成时返回 1，命令或 Provider 出错时返回 2；`grade-all` 只要有任务未通过就返回 1。`infer` 状态为 `completed`、`max_steps` 或 `error`；评分器自身出错时，结果中的 grading 可能是 `null`。

### 在 GitHub Actions 跑完整任务集

按需添加仓库 Actions secret。DeepSeek 使用 `DEEPSEEK_API_KEY`，GPT-6.2 Sol 使用 `OPENAI_API_KEY`。进入 **Actions** → **AIUI Coding Benchmark** → **Run workflow**，勾选模型并设置最大步数和任务并发数（默认 4）。只跑 OpenAI 时，取消默认勾选的 DeepSeek。该 workflow 先测试框架，再依次运行选中的模型，每个模型内部并行执行任务。要在页面看到 **Run workflow** 按钮，workflow 文件须位于仓库默认分支。

对应 workflow 运行页面的 **Summary** 首先用表格汇总所选模型的 resolved 分数和预估平均美元费用（总费用除以全部任务数）。展开各模型的 **Details** 可查看每个任务的结果与费用。如果有任务缺少费用估算，该模型的平均费用显示为 `N/A`。下载 `aiui-bench-<run-id>-<attempt>` artifact，可获得各模型的 `summary.json`、`report.md`、infer 轨迹和生成的工作区。只要所有选中模型都生成了完整报告，即使有任务未通过或单个任务出错，Actions job 仍视为成功；缺少报告或批量运行未完成仍会失败。结果中不包含 API key。

OpenAI 运行记录 token 用量，费用显示为 `N/A`，因为 Benchmark 尚无 OpenAI 价格表。DeepSeek 费用按[官方美元价格](https://api-docs.deepseek.com/quick_start/pricing/)估算，依据每次请求的 UTC 峰时或非峰时、缓存命中和未命中数量，以及输出 token 数。`src/pricing.js` 中的单价快照日期为 2026-09-30。缺少用量或 API 请求失败时，估算费用显示为 `N/A`。报告和 `bench summary` 会保留已知费用的小计。

## 新增任务

### 1. 确定 ID 并创建初始项目

创建 `bench/tasks/<category>/<id>/task.json` 和 `bench/tasks/<category>/<id>/workspace/`。类别为 `create`、`modify`、`fix`、`migrate`、`constraint`、`design`；难度为 `easy`、`medium`、`hard`。ID 要在所有类别中唯一，编号放在前面，例如 `087-create-greeting`。目录名、JSON 中的 `id` 和上级类别目录必须一致。

`workspace/` 中放最小 AIUI 初始项目，例如 `app.json` 和 `app.js`，但不要提前完成目标任务。不要放符号链接、密钥、评分文件或模型输出。描述应准确写明要实现和保留的行为，只引用 fixture 中真实存在的文件，并避免在运行时没有要求的情况下限定唯一实现方式。

### 2. 编写隐藏评分规则

下面是 Page 创建任务的最小 `task.json`。对应的 `workspace/` 可包含声明了 `pages/index/index` 的 `app.json` 和 `app.js`；求解者负责创建 `.ink` 文件。

```json
{
  "schemaVersion": 1,
  "id": "087-create-greeting",
  "category": "create",
  "difficulty": "easy",
  "description": "Create a Page at pages/index/index that displays Hello AIUI from bound data. Use AIUI APIs, not browser DOM APIs.",
  "aiuiVersion": "current",
  "workspace": "./workspace",
  "grading": {
    "required": [
      { "id": "route", "type": "route", "value": "pages/index/index" },
      { "id": "page", "type": "file", "path": "pages/index/index.ink" },
      { "id": "message", "type": "template", "path": "pages/index/index.ink", "tag": "text", "binding": "message" },
      { "id": "initial-message", "type": "behavior", "path": "pages/index/index.ink", "expect": { "message": "Hello AIUI" } }
    ],
    "regression": [],
    "constraints": [{ "id": "no-dom", "type": "noDom" }]
  }
}
```

`required` 验证新增行为；`regression` 保护初始 fixture 已有的行为；`constraints` 表达任务特有约束。共享 validator 的问题也会计入每个任务的约束违规。每条检查都需要稳定的 `id` 和已支持的 `type`。文件路径必须相对工作区，不能向上穿越。

| 检查类别 | 类型 | 验证内容 |
| --- | --- | --- |
| 文件与 manifest | `file`、`route`、`widget`、`worker`、`permission`、`manifestField`、`routeOrder` | 文件、声明、权限、顺序 |
| 模板与布局 | `template`、`widgetLayout`、`style`、`noDom` | 标签、文字、绑定、按钮标签、布局及 DOM 限制 |
| 处理函数行为 | `scenario`、`behavior`、`workerBehavior`、`locationBehavior`、`watchBehavior`、`storageBehavior`、`overlayBehavior`、`voiceBehavior` | 在确定性 mock 中调用处理函数后的状态 |

`behavior` 可使用 `path`、可选 `calls`（`method` 或可见按钮文字 `button`，以及可选 `arg`）、`expect` 和可选 `minPatches`。渲染状态变化需要 patch，但重复幂等动作不应强制产生冗余 patch。逻辑入口 `pages/*.ink` 不存在时，检查也接受完整的同名 JSON/WXML/WXSS/JS Page；已存在的 `.ink` 即使为空，也不会免除双重源码形式错误。明确要求多文件的任务仍可指定 `.js` 和 `templatePath: '*.wxml'`。行为模拟器只支持部分 JavaScript/ESM 语法和显式 mock，不执行 TypeScript 或任意模块。`setData()` 支持点路径和回调内再次更新；数据同步不模拟首帧呈现，也不会触发 ready。

### 设计任务与样式检查

`design` 验证是否采用适合显示场景的设计与布局。首批 5 个任务落实 [monochrome-green 设计规范](../design/monochrome/design-system-green.md)，新增任务覆盖 Widget 自适应尺寸及既有 full-RGB 主题的保留。任务描述只说明目标硬件、产品目标和需保留的行为，不点名 skill 参考文件、不指定设计 token，也不透露评分语法；agent 须自行从提供的 `aiui-dev` skill 发现并应用合适的设计规范。推理运行器已通过 skill 工具开放这些文件。人工或外部 agent 执行时，须同时提供任务工作区、描述和 `skills/aiui-dev/` 目录（或通过 `--skill` 选择的等效 skill），包含其关联的参考文件。比较结果时记录 skill 版本，任务工作区无需复制指南。首批 5 个任务覆盖画布与安全边距、文字层级、描边按钮、开放列表行及错误状态的冗余语义。required 检查设计属性，regression 保护数据绑定与按钮行为。

`style` 检查需要 `path`（`.ink` 文件）、`className` 和非空 `declarations` 对象（CSS 属性名到字面量字符串的映射）；可选的正整数 `minCount` 要求匹配节点的最少数量；`tag`、`text`、`binding` 限定承载该 class 的内容节点。例如：

```json
{ "id": "body-copy", "type": "style", "path": "pages/index/index.ink", "className": "title", "tag": "text", "binding": "title", "declarations": { "font-size": "14px", "color": "rgba(64,255,94,0.72)" } }
```

检查器读取 Page/Widget 样式，要求 class 应用在真实模板节点上，且所有同 class 节点都通过。支持标签、class、ID、复合及后代选择器、`:root`、逗号列表、优先级和源码顺序、内联声明、`!important`、静态自定义属性与 `var()`、文字属性继承，以及常见 padding/margin/border/radius/font/纯色 background 简写。忽略注释和脚本，规范化 token 格式，并检查选中节点上的文字/绑定。检查默认状态，不应用 `:active`/`:hover`/`:focus` 覆盖；keyframes 和 font-face 定义不参与此级联。没有渲染视口时，各媒体条件分支必须对待查属性达成一致；条件有分歧或语法超出支持范围时，返回 `passed: null` 和未验证原因，不能算作任务通过。`required.unverified`、`regression.unverified`、`constraints.unverified` 区分证据缺失和已确认的不符。validator 接受 AIUI 已记录的动画、visibility 和省略号属性，同时保留明确不支持的规则。实际动画、焦点状态、布局、设备渲染及感知质量仍需独立执行证据；评分仍限定在 fixture 内容 class 上，无法识别任意结构重写。

### 多阶段场景检查

任务 `056`–`079` 新增 24 个不同场景：实时筛选与表单校验、列表/详情导航、持久化、输入/开关/dataset/组件契约、定位/存储/网络失败恢复、响应乱序、防抖、Page/Widget 定时器、定位 watch 所有权、Worker 持久化更新、Page/Widget 共享模块、多文件及路由迁移、Widget 自适应、full-RGB 主题保留、Overlay 关闭和按键默认动作。描述只包含产品需求与可观察行为，不指引 agent 查阅指定 skill 文件，也不限定实现语法。

`scenario` 检查需要 `path` 和非空 `steps` 数组，至少包含一个 `expect`。可选的 `templatePath` 支持多文件 Page；`instances` 将名称映射到独立逻辑/模板文件，共享模拟服务。动作包括：

- `call`：选择可见标签 `button`、模板 `event`（`tag`、`name`，可选 attribute/value 选择）或生命周期 `method`，可传 `arg`。`instance` 选择其他声明实例；`preventDefault` 注入并记录宿主事件；`waitUntil` 要求 Worker 同步注册生命周期 Promise。
- `seed`：注入变化的数据；`reload`：重建实例，保留模拟存储。
- `expect`：比较选定的 `data` 或 `effects`，包括导航、存储、请求 URL、活动定时器/watch、Overlay 打开、关闭次数和默认动作阻止次数。可选非空 `dataAlternatives` 列出明确允许的部分状态，例如隐藏时保留或清空坐标。请求 URL 按解码后的查询语义比较，接受 `%20`/`+` 的等价空格编码，并保留重复参数值的顺序。
- `advance`：将虚拟时钟推进 `ms`；`respond`：给编号请求返回 `body`、可选 HTTP `status` 或网络 `error`；`location`：给编号定位请求或 `latest`/`previous` 定位请求返回 `coords` 或 `error`，`late: true` 检验释放后回调；`storageFailure`：以 `enabled` 切换读写故障。

实例初始化时会调用一次可选的 Page `onLoad({})` 或 Widget `onCreate({})`；如果场景显式调用该回调，则保留场景传参和顺序。其他可见性切换仍显式驱动。缺少可选生命周期回调视为空操作，缺少交互处理函数仍失败。公开需求没有要求时，不固定 watch ID、冗余更新次数或隐藏后的状态保留策略；watch 测试验证活动数量、恢复、最终释放和过期回调隔离。

模拟服务提供 `fetch`、回调式 `wx.request`、导航、同步/回调存储、定位、Window Overlay/关闭、定时器、URL 工具和 AbortController。调用启动异步工作，不等待真实 I/O；由可控响应和有界微任务排空推进。每条检查使用独立服务与实例，处理函数/定时器回调有执行上限，未完成请求不会阻塞评分。模拟验证已记录的契约，不代表完整宿主或硬件行为。模板 `attributes` 检查要求属性位于同一真实元素上，忽略脚本和注释中的伪节点。

```json
{
  "id": "timer-cleanup", "type": "scenario", "path": "pages/index/index.ink",
  "steps": [
    { "action": "call", "method": "onShow" },
    { "action": "advance", "ms": 1000 },
    { "action": "expect", "data": { "ticks": 1 }, "effects": { "activeTimers": 1 } },
    { "action": "call", "method": "onUnload" },
    { "action": "advance", "ms": 1000 },
    { "action": "expect", "data": { "ticks": 1 }, "effects": { "activeTimers": 0 } }
  ]
}
```

### 3. 补充正反向测试

在 `bench/tests/` 中添加测试：准备初始 fixture，确认它未通过；写入有效解法，确认通过；再用错误变体证明关键约束或回归检查确实会失败。新增下一个编号时，更新 `bench/tests/expanded.test.js` 中固定的任务数量和连续编号断言。

```sh
npm run bench:test
npm run --silent bench -- inspect 087-create-greeting
npm run --silent bench -- grade 087-create-greeting
npm run --silent bench -- prepare 087-create-greeting --workspace /tmp/aiui-greeting
# 在 /tmp/aiui-greeting 写入解法后：
npm run --silent bench -- grade 087-create-greeting --workspace /tmp/aiui-greeting
```

第一次 `grade` 应未通过，写入解法后的第二次应通过。确认 `inspect` 和 `prepare` 不泄露评分规则。任务检查应可重复执行，不依赖网络、真实设备、密钥或固定补丁。如果需要新增检查类型，先在 `src/schema.js` 加入校验，在 `src/grader.js` 加入执行逻辑，并补测试。

## 当前任务

| 类别 | 任务 |
| --- | --- |
| create | `001-create-page`、`002-create-counter`、`003-create-widget`、`004-create-worker`、`012-create-multifile`、`016-create-storage`、`017-create-overlay`、`020-counter-step`、`021-decrement`、`022-reset-score`、`023-toggle-light`、`024-advance-level`、`025-double-total`、`026-cycle-page`、`027-append-dot`、`057-validate-form`、`059-persist-preference`、`072-worker-storage`、`078-overlay-dismiss` |
| modify | `005-modify-toggle`、`006-modify-second-page`、`013-modify-watch`、`018-modify-voice-wakeup`、`028-increment-badge`、`029-dismiss-alert`、`030-resume-timer`、`031-increase-volume`、`032-cap-progress`、`033-cycle-mode`、`034-mark-read`、`035-add-item`、`036-subtract-credit`、`037-flip-muted`、`056-filter-results`、`058-detail-navigation`、`062-textarea-draft`、`068-debounce-search`、`073-shared-formatting`、`079-key-navigation`、`080-media-library`、`081-shared-trip` |
| fix | `007-fix-state`、`008-fix-event`、`014-fix-worker-open`、`015-fix-widget-lifecycle`、`038-broken-like`、`039-broken-pause`、`040-broken-retry`、`041-broken-clear`、`042-broken-zoom`、`043-broken-select`、`044-broken-skip`、`045-broken-unlock`、`060-switch-setting`、`061-dataset-selection`、`063-swiper-controls`、`064-location-retry`、`065-storage-recovery`、`066-network-retry`、`067-latest-search`、`069-page-timer-cleanup`、`070-widget-timer-lifecycle`、`071-watch-resume`、`083-portable-sources`、`085-page-input` |
| migrate | `009-migrate-worker`、`019-migrate-page`、`046-legacy-heart`、`047-legacy-next`、`048-legacy-finish`、`074-multifile-migration`、`075-browser-routing`、`084-typed-sources` |
| constraint | `010-constraint-location`、`011-constraint-no-dom`、`049-no-dom-activate`、`050-no-dom-refresh`、`086-now-playing` |
| design | `051-design-canvas`、`052-design-typography`、`053-design-button`、`054-design-list`、`055-design-error-state`、`076-widget-relative-layout`、`077-fullcolor-theme`、`082-fluid-card` |

评分版本 7 在 [056-filter-results](./tasks/modify/056-filter-results/task.json) 中核对空状态提示里的结果数。提示可以不写数量。列表为空时，`找到 3 条结果` 会判失败，`没找到结果，3 秒后重试` 可以通过。[场景测试](./tests/scenarios.test.js)按题目 `countFormats` 中的中英文格式匹配完整短句，将结果数与筛选后的列表长度对比。支持直接读取数据字段和数组长度，数量位置有无法解析的表达式时记为未验证。其他表述和跨元素的计数仍需人工复核。86 道公开题面和公共校验规则均未改动。

评分版本 6 新增 081–086。历史 001–080 的题面和项目不变。[公共校验](./tests/compatibility.test.js)接受命名模板、弹窗和三维标签、动画暂停、`INTERNET` 与 `MEDIA_CONTENT_CONTROL`。跨版本比较请在相同判分器上重跑，单列新增题。

专项测试覆盖[命名模板与数据绑定](./tests/template.test.js)、[按 px 和 vw 系数计算的宽度](./tests/style.test.js)、[媒体导入与导出值](./tests/media-exports.test.js)、[页面输入定义](./tests/page-input.test.js)和[系统播放会话生命周期](./tests/playback-session.test.js)。[任务结构和工作区测试](./tests/schema-workspace.test.js)还会检查可编辑文件范围。

媒体题使用 Node 的实验性 VM 模块与合成资源验证导入属性和导出值，不含实际媒体文件。建议用 Node.js 26，至少使用支持 `with` 导入属性的 Node.js 20.10。评测代码仅适用于可信的本地环境，不能验证真机播放、布局或授权。

现有 86 个任务覆盖 Page 状态和事件处理、Widget、Worker、定位、媒体库、存储、Overlay、语音事件、迁移、平台边界、设计选择、多阶段流程、异步竞态、生命周期清理、失败恢复及多文件回归。validator 只检查已确认的 manifest/源码关系和 AIUI 规则，不会拒绝所有未知 API、事件或 WXSS 属性。设备权限、渲染、焦点、媒体、传感器和视觉质量需要额外运行时验证。比较多轮结果时，应固定模型、skill 版本和测试框架版本。

评分版本 5 强化了 `056-filter-results` 的空结果场景，结合状态变化检查条件分支中的提示文字，无法判断的条件记为未验证。源码检查无法确认真机可见性或文案质量。公开题面、公开校验规则与 80 题分母不变。

用 [TeachKit 离线回放](#teachkit)对比 v4 和 v5 对相同输入的判分。

新反馈可以直接运行 `python3 skills/teachkit/scripts/teachkit.py learn --problem "056 missing empty message" --omit "No results"`。它在临时工作区检查正确页面、删掉提示文字的反例和破坏已有行为的对照。将长期修复放到题目、判分器和[场景回归](./tests/scenarios.test.js)中。案例 056 的历史回放由[项目复现代码](./teachkit/regressions.mjs)固定版本。两种方式都不保存反馈清单。

从评分版本 4 起，若项目根目录存在 `app.js`，`validate_workspace` 和评分器都会用 `node --check` 按 ES 模块检查语法，不执行代码，也不解析导入的模块。入口语法有误或无法完成检查时，任务不能通过。版本 3 对页面描述的要求仍然生效。

评分记录及批量摘要包含 `gradingVersion`。跨版本比较前，先用同一版本的框架重评两轮保留工作区。重评分衡量已保留的产物，历史 `max_steps` 即使代码通过仍算未完成。评估模型工具或提示变更的效果时，需要重新运行多轮推理。

DeepSeek 请求格式和模型 ID 参见 [Chat Completions API](https://api-docs.deepseek.com/api/create-chat-completion/) 与 [Tool Calls 指南](https://api-docs.deepseek.com/guides/tool_calls/)。
OpenAI 请求格式参见 [Responses API](https://developers.openai.com/api/reference/resources/responses/methods/create) 和[函数调用指南](https://developers.openai.com/api/docs/guides/function-calling)。

## TeachKit

### 复现空结果提示漏判

筛选后没有匹配项，页面一片空白，旧判分器却认为合格。准备 **Python 3.9+**、**Node.js 26** 和通过 Git 完整克隆的 AIUI 仓库。在仓库根目录运行以下离线示例，无需安装依赖包、配置模型密钥或获取上游 SDK 仓库。

```sh
python3 skills/teachkit/scripts/teachkit.py learn --case 056
```

预期退出码为 **0**，输出包含 `"passed": true`，且 `results[0]` 里的 `reproduced` 和 `fixed` 都为 `true`。展开 `results[0].results` 查看这次内部复现的对照结果。

| 输入 | 公开校验 | 判分器 v4 | 判分器 v5 |
| --- | --- | --- | --- |
| `control` · 原页面 | 通过 | 通过 | 通过 |
| `removed` · 移除空结果提示 | 通过 | 通过 | **失败** |
| `regression` · 破坏 About 操作 | 通过 | 失败 | 失败 |

第二行的失败正是预期变化。源码检查不产生模型排名，也不能证明眼镜上的实际显示效果。

### 项目脚本调用关系

[TeachKit](../skills/teachkit/README.zh-CN.md) 提供可移植的命令行工具。[项目配置](../.teachkit/config.json)指定 [aiui-dev](../skills/aiui-dev/SKILL.md) 和一个[基准入口](./teachkit.mjs)。运行 `python3 skills/teachkit/scripts/teachkit.py info` 可查看入口及其直接导入的模块，不执行项目代码。

| 工作流 | 项目脚本 |
| --- | --- |
| Learn | [schema.js](./src/schema.js) 负责列出题目。[regressions.mjs](./teachkit/regressions.mjs) 验证新问题并固定历史案例版本。[问题 166](https://github.com/yodaos-project/AIUI/issues/166) 的文档示例已通过，现有技能在启动失败时仍有清理缺口，`relatedSkill.fixed` 和 `issueFixed` 均为 `false`。 |
| Evaluate | 按相同任务计划执行[工作区准备](./src/workspace.js)、[推理](./src/infer.js)、[公开校验](./src/agent-tools.js)、[判分](./src/grader.js)和[结果汇总](./src/outcomes.js)。默认离线脚本不改代码。 |
| Improve | [design.mjs](./teachkit/design.mjs) 提供离线策略和分组。051–053 用于诊断，054–055 用于保留题回归，历史结果已知。当前技能仍不能按设备名定位单绿指南。 |
| Sync 和 Create | 都不调用本项目基准。Create 示例预览[云端集成包](../packages/cloud-integration/README.md)。 |

在 AIUI 根目录运行以下示例。Create 需要另行审核并确认才会写入生成物。[可移植性测试](../skills/teachkit/tests/test_portable.py)和 [AIUI 集成测试](./tests/teachkit-integration.mjs)可以独立执行。

```sh
TK=skills/teachkit/scripts/teachkit.py
python3 "$TK" learn --case 166
python3 "$TK" evaluate --tasks 056 --mode on-demand
python3 "$TK" improve
python3 "$TK" create --package packages/cloud-integration
python3 -B skills/teachkit/tests/test_portable.py
node --test bench/tests/teachkit-integration.mjs
```
