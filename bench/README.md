# AIUI Coding Benchmark

[简体中文](README.zh-CN.md) · [TeachKit guide](../skills/teachkit/README.md) · [Replay 056 offline](#teachkit)

`bench/` measures whether an AI coding agent can create, modify, fix, migrate, and align AIUI projects with design specifications. It also serves as a regression suite for the `aiui-dev` skill. A task is **resolved** only when every `required` and `regression` check passes and there are no `constraints` violations. For inference, the agent must also finish with `status: completed`. The batch score divides resolved attempts by all planned attempts.

The grader checks source, manifest facts, and selected handler behavior. It does not compare a golden patch or verify device rendering. Keep task checks hidden from the agent: only the description and a prepared workspace are public inputs.

Every route in `app.json.pages` must resolve to a non-blank AIX tool description. The validator reads the page's `<script def>` or its companion `.json` and uses `description`, falling back to `navigationBarTitleText` only when `description` is missing or null.

## Run locally

Use Node.js 20 or later. The benchmark needs no npm install or Docker. All commands below run from the AIUI repository root.

### Check the harness

```sh
npm run bench:test
npm run --silent bench -- list
npm run --silent bench -- inspect 002-create-counter
```

`list` and `inspect` return public task information. To inspect a task's private grading rules while authoring it, open its `bench/tasks/<category>/<id>/task.json` directly.

### Run one task with a human or external agent

```sh
npm run --silent bench -- prepare 002-create-counter --workspace /tmp/aiui-counter
# Edit /tmp/aiui-counter, or give only that directory and the printed description to an agent.
npm run --silent bench -- grade 002-create-counter \
  --workspace /tmp/aiui-counter --output bench/results/counter.grade.json
npm run --silent bench -- summary bench/results/counter.grade.json
```

`prepare` copies the starting fixture and refuses an existing destination. Use a fresh directory for each attempt. `grade ID` without `--workspace` grades the checked-in starting fixture, which is normally expected to be unresolved.

### Run one task with an API model

Set `DEEPSEEK_API_KEY` in your local environment or store the key in a local text file outside this repository. Never put a key in a task fixture or result file.

```sh
npm run --silent bench -- infer 002-create-counter \
  --workspace /tmp/aiui-counter-infer \
  --api-key-file /path/to/deepseek.key \
  --model deepseek-flash \
  --output bench/results/counter.infer.json
npm run --silent bench -- summary bench/results/counter.infer.json
```

To run OpenAI, set `OPENAI_API_KEY` or pass `--api-key-file` with an OpenAI key.

```sh
npm run --silent bench -- infer 002-create-counter \
  --workspace /tmp/aiui-counter-openai \
  --provider openai --model gpt-6.2-sol \
  --output bench/results/counter.openai.infer.json
```

`--provider openai` defaults to `gpt-6.2-sol`. The CLI also selects OpenAI for `gpt-*` and `o`-series model IDs. To use another OpenAI model that supports function calls through Responses, pass its exact API model ID with `--provider openai --model`. With neither flag, the default is DeepSeek's `deepseek-flash`. OpenAI uses the Responses API with storage disabled, the model's default reasoning effort, and a 16,384-output-token cap per turn.

For an OpenAI-compatible Chat Completions gateway, use `--provider custom --api-protocol chat-completions` and pass its API base and exact model ID. The benchmark appends `/chat/completions` to the base. Set `AIUI_BENCHMARK_API_KEY` in the execution environment or use `--api-key-file` with `infer`. To keep the URL out of the command line, omit `--base-url` and set `AIUI_BENCHMARK_API_BASE_URL` in the environment.

```sh
npm run --silent bench -- infer 002-create-counter \
  --workspace /tmp/aiui-counter-gateway \
  --provider custom --api-protocol chat-completions \
  --base-url https://gateway.example.com/v1 --model your-model-id \
  --output bench/results/counter.gateway.infer.json
```

The selected model must support Chat Completions function calling. Gateway results include token usage when the API supplies it. USD estimates are unavailable for gateway runs.

`infer` prepares the workspace if it does not exist, then runs the model and grades its files. Choose a new workspace outside the AIUI repository for each clean run. `--skill` selects an alternative `aiui-dev` directory. `--max-steps` defaults to 30 (range 1–100). The output contains the trace, token usage, skill fingerprint, status, and grading. The key is used only for the API request.

The model has workspace listing/read/write tools, `delete_workspace` for one regular file, read-only skill tools, and `validate_workspace`. Validation checks public AIUI source rules and JSON/JavaScript syntax without executing submitted code or revealing hidden task checks. It reports runtime, layout, device, and unsupported TypeScript checks as unverified. There is no shell, build, test runner, or preview tool in the model session. Finish after the requested edits and available checks; writing and rereading a helper script does not execute it. Delete obsolete source forms rather than replacing them with empty files.

### Run every task

For an external agent, prepare every fixture, run the agent once per returned description/workspace, and then grade the collection:

```sh
npm run --silent bench -- prepare-all --workspaces /tmp/aiui-bench-manual
# Run your agent in each prepared directory.
npm run --silent bench -- grade-all \
  --workspaces /tmp/aiui-bench-manual --output-dir bench/results/manual
```

The batch runner invokes `infer` once per task in a fresh workspace, then writes `summary.json`, `report.md`, individual infer traces, and the generated workspaces. It accepts the same provider, protocol, base URL, and model flags. Export `DEEPSEEK_API_KEY` for DeepSeek, `OPENAI_API_KEY` for OpenAI, or `AIUI_BENCHMARK_API_KEY` for `--provider custom`.

```sh
node bench/scripts/run-all.js \
  --model deepseek-flash --max-steps 30 --concurrency 4 \
  --output-dir bench/results/local-run
```

`--concurrency` defaults to 4 and accepts 1–32; set it to 1 for serial execution. Reports retain catalog order, and model turns within each task remain sequential. Concurrency increases simultaneous API requests; lower it if you encounter rate limits or resource pressure.

Choose a new output directory for each run. The batch runner continues after an unresolved task or CLI error and exits nonzero if any task is unresolved. The full trace keeps the artifact result in `grading.resolved`. The top-level `resolved` in the trace, compact stdout and batch row requires both completion and a passing grade.

Use `npm run --silent bench -- summary bench/results/local-run/summary.json` for the whole batch. A set of `*.infer.json` or `*.stdout.json` files from one run directory also uses the adjacent batch plan. Omitted attempts count as missing, and recorded CLI failures stay in the denominator. Loose files without a plan have `coverage: observed-only` and cannot be ranked. Standalone `grade` files measure artifacts. Supply a batch report by itself. Repeated tasks are allowed, but duplicate files or the same `attemptId` twice are rejected.

`statusCounts` separates completed attempts, `max_steps`, `error`, `cli_error`, missing and unknown results. `completedPassed` and `completedFailed` split the completed group. With no completed attempts with a known grade, a batch has `rankable: false`, an `invalidReason` and `resolvedRate: null`. The Actions summary lists it under **Unranked** with diagnostics, as it does for old reports without status evidence. Completed attempts with no passes still score zero.

For stronger local package checks, run `aix check <workspace> --format json` and `aix pack <workspace> --output <file.aix>` when the AIX CLI is available.

Exit codes: `grade` and `infer` return 0 for a resolved result, 1 for an unresolved or unfinished result, and 2 for a command/provider error. `grade-all` returns 1 if any task is unresolved. An `infer` result uses `status: completed`, `max_steps`, or `error`; grading can be `null` if the grader itself failed.

### Run the complete suite in GitHub Actions

Add the repository Actions secret for each provider you plan to run. Use `DEEPSEEK_API_KEY` for DeepSeek and `OPENAI_API_KEY` for GPT-6.2 Sol. In **Actions** → **AIUI Coding Benchmark** → **Run workflow**, select the model checkboxes and set the maximum steps and task concurrency (default 4). For an OpenAI-only run, clear the default DeepSeek checkbox. The workflow tests the harness, then runs the selected models sequentially with parallel tasks within each model. The workflow file must be on the repository's default branch for the **Run workflow** button to appear.

The workflow run's **Summary** page starts with a table comparing the selected models' resolved scores and estimated average USD cost per task (total cost divided by all tasks). Expand **Details** to see each model's per-task results and costs. If any task lacks a cost estimate, that model's average is `N/A`. Download the `aiui-bench-<run-id>-<attempt>` artifact for each model's `summary.json`, `report.md`, infer traces, and generated workspaces. The Actions job succeeds once every selected model has produced complete reports, even when some tasks are unresolved or have per-task errors. A missing report or a batch setup failure still fails the job. Results do not include the API key.

OpenAI runs record token usage and show `N/A` for cost because the benchmark has no OpenAI pricing table. DeepSeek estimates use the [published USD prices](https://api-docs.deepseek.com/quick_start/pricing/), the request's UTC peak/off-peak period, and its cache-hit, cache-miss, and output tokens. The rate table in `src/pricing.js` is dated 2026-09-30. Missing usage or a failed API request makes the estimate `N/A`. The report and `bench summary` retain any known subtotal.

## Add a new task

### 1. Choose an ID and starting project

Create `bench/tasks/<category>/<id>/task.json` and `bench/tasks/<category>/<id>/workspace/`. Supported categories are `create`, `modify`, `fix`, `migrate`, `constraint`, and `design`; difficulties are `easy`, `medium`, and `hard`. Use a globally unique, leading three-digit ID such as `087-create-greeting`. The directory name, JSON `id`, and parent category must agree. Put a minimal runnable AIUI project in `workspace/` (for example `app.json` and `app.js`), with the requested work still undone. Do not include symlinks, credentials, grading files, or model outputs.

Keep the description specific enough to tell the solver what to build and preserve. Refer only to files actually present in the fixture. Describe observable behavior and platform constraints; avoid prescribing one exact implementation unless the runtime requires it.

### 2. Define hidden checks

Here is a small `task.json` for a Page creation task. Its `workspace/` would start with an `app.json` declaring `pages/index/index` and an `app.js`; the solver must create the `.ink` file.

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

`required` checks the requested new behavior; `regression` protects behavior already present in the starting fixture; `constraints` covers task-specific restrictions. The shared validator also contributes constraint violations for every task. Each check needs a stable `id` and a known `type`. Path fields must be workspace-relative and cannot traverse upward.

| Check family | Types | What they observe |
| --- | --- | --- |
| Files and manifest | `file`, `route`, `widget`, `worker`, `permission`, `manifestField`, `routeOrder` | Files, app declarations, permissions, ordering |
| Template and layout | `template`, `widgetLayout`, `style`, `noDom` | Tags, text, bindings, tap labels, simple layout or DOM restrictions |
| Handler behavior | `scenario`, `behavior`, `workerBehavior`, `locationBehavior`, `watchBehavior`, `storageBehavior`, `overlayBehavior`, `voiceBehavior` | State after invoking handlers with deterministic mocks |

For `behavior`, supply `path`, optional `calls` (`method` or visible `button`, plus optional `arg`), `expect`, and optionally `minPatches`. Require a patch for a rendered state change, but do not require redundant patches for repeated idempotent actions. Logical `pages/*.ink` checks also accept a complete same-basename JSON/WXML/WXSS/JS Page when the `.ink` file is absent. Existing `.ink` files, even empty ones, do not suppress dual-form errors. Explicit `.js` plus `templatePath: '*.wxml'` remains available for tasks that require that source form. The behavior runner supports a limited JavaScript/ESM subset and explicit runtime mocks; it does not execute TypeScript or arbitrary modules. `setData()` supports dot paths and callback re-entry; this synchronization does not simulate a presented frame or trigger ready callbacks.

### Design tasks and style checks

`design` measures display-appropriate design and layout. Its initial five tasks implement the [monochrome-green specification](../design/monochrome/design-system-green.md); additional tasks cover adaptive Widget sizing and preservation of a supplied full-RGB theme. Task descriptions state the target hardware, product goals, and behavior to preserve; they do not name skill references, prescribe design tokens, or reveal grading syntax. The agent must discover and apply the appropriate design guidance through the provided `aiui-dev` skill. The inference runner already exposes these through its skill tools. When using a human or external agent, provide the task workspace, description, and `skills/aiui-dev/` directory (or an equivalent skill selected with `--skill`), including its linked references. Record the skill revision when comparing runs; task workspaces do not duplicate the guide. The first five tasks cover canvas/safe insets, typography, outlined buttons, open list rows, and redundant error semantics. Required checks verify design properties; regression checks preserve bound data and button behavior.

A `style` check supplies `path` (an `.ink` file), `className`, and a nonempty `declarations` object mapping CSS property names to literal strings. Optional positive integer `minCount` requires a minimum number of matching nodes; `tag`, `text`, and `binding` constrain the content node carrying the class. For example:

```json
{ "id": "body-copy", "type": "style", "path": "pages/index/index.ink", "className": "title", "tag": "text", "binding": "title", "declarations": { "font-size": "14px", "color": "rgba(64,255,94,0.72)" } }
```

The bounded checker reads Page/Widget styles and requires the class on real template nodes. All nodes with that class must meet the check. It supports tag/class/ID, compound and descendant selectors, `:root`, comma lists, specificity and source order, inline declarations, `!important`, static custom properties and `var()`, inherited text properties, and common padding/margin/border/radius/font/solid-background shorthands. It ignores comments/scripts, normalizes token formatting, and checks text/binding on the selected node. Checks describe the default state, so `:active`/`:hover`/`:focus` overrides are not applied. Keyframe and font-face definitions do not contribute to this cascade. Without a rendered viewport, media branches must agree on the checked properties; disagreement or unsupported syntax produces `passed: null` with an unverified diagnostic. Such checks never resolve a task. `required.unverified`, `regression.unverified`, and `constraints.unverified` distinguish missing evidence from a demonstrated mismatch. The validator accepts documented AIUI animation, visibility, and ellipsis properties while retaining known exclusions. Actual animation, focus states, layout, device rendering, and perceptual quality need separate execution evidence. Grading still targets fixture content classes and does not recognize arbitrary structural rewrites.

### Multi-stage scenario checks

Tasks `056`–`079` add 24 distinct scenarios: live filtering and form validation, list/detail navigation, persistence, input/switch/dataset/component contracts, location/storage/network recovery, out-of-order responses, debouncing, Page/Widget timers, location watch ownership, durable Worker updates, shared Page/Widget helpers, multi-file and routing migration, adaptive Widget sizing, full-RGB theme preservation, overlay dismissal, and key/default-action handling. Descriptions state product requirements and observable behavior, without directing the agent to skill references or prescribing implementation syntax.

`scenario` checks require `path` and a nonempty `steps` array containing at least one `expect`. Optional `templatePath` supports multi-file Pages. `instances` maps names to separate logic/template paths sharing mocked services. Actions are:

- `call`: choose one of `button` (visible label), `event` (`tag`, `name`, optional attribute/value selector), or `method` (lifecycle); pass optional `arg`. `instance` selects another declared instance. `preventDefault` supplies a tracked host event, and `waitUntil` requires synchronous Worker registration.
- `seed`: update data for varied inputs; `reload`: recreate an instance while preserving mock storage.
- `expect`: compare selected `data` keys and/or `effects` (navigation, storage, request URLs, active timers/watches, opened overlays, closes, prevented defaults). Optional nonempty `dataAlternatives` accepts explicitly allowed partial states, for example retaining or clearing coordinates while hidden. Request URLs compare decoded query semantics, accepting equivalent `%20`/`+` space encoding while retaining duplicate-value ordering.
- `advance`: move the virtual clock by `ms`; `respond`: settle numbered requests with `body`, optional HTTP `status` or network `error`; `location`: deliver `coords` or `error` to a numbered request or the `latest`/`previous` location request. `late: true` tests callbacks after release. `storageFailure`: toggle simulated write/read failures with `enabled`.

Instances receive optional `onLoad({})` (Page) or `onCreate({})` (Widget) once unless the scenario explicitly drives that callback with its own arguments. Other visibility transitions stay explicit. Missing optional lifecycle callbacks are no-ops; missing interaction handlers fail. Do not prescribe watch IDs, redundant updates, or hidden state-retention policies unless the public task requires them. Watch tests verify active-watch counts, resumption, final cleanup, and rejection of released callbacks.

Mocks provide `fetch`, callback-based `wx.request`, navigation, synchronous and callback storage, geolocation, Window overlay/close, timers, URL helpers, and AbortController. Calls start asynchronous work without waiting for real I/O; controlled responses and bounded microtask draining advance it. Each check gets fresh services and instances. Timer and handler execution are bounded, and unsettled requests cannot block grading. These mocks test documented contracts, not hardware or complete host behavior. Template `attributes` checks require the requested attributes on the same real element and ignore script/comment decoys.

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

### 3. Add positive and negative tests

Add a focused test under `bench/tests/` that prepares the fixture, confirms the starting state is unresolved, writes a valid solution, and confirms it resolves. Add a negative variant for the important constraint or regression so the check cannot pass accidentally. Update the catalog count and numbered-ID expectation in `bench/tests/expanded.test.js` when adding the next ID.

```sh
npm run bench:test
npm run --silent bench -- inspect 087-create-greeting
npm run --silent bench -- grade 087-create-greeting
npm run --silent bench -- prepare 087-create-greeting --workspace /tmp/aiui-greeting
# Write a solution into /tmp/aiui-greeting, then:
npm run --silent bench -- grade 087-create-greeting --workspace /tmp/aiui-greeting
```

The first `grade` should report unresolved; the second should report resolved. Verify that `inspect` and `prepare` expose only the description and workspace, not checks. Keep the task deterministic: no network calls, real device state, credentials, or checks that require one golden patch. If the new task needs a new check type, add its schema validation in `src/schema.js`, evaluator in `src/grader.js`, and focused tests before using it in `task.json`.

## Current tasks

| Category | Tasks |
| --- | --- |
| create | `001-create-page`, `002-create-counter`, `003-create-widget`, `004-create-worker`, `012-create-multifile`, `016-create-storage`, `017-create-overlay`, `020-counter-step`, `021-decrement`, `022-reset-score`, `023-toggle-light`, `024-advance-level`, `025-double-total`, `026-cycle-page`, `027-append-dot`, `057-validate-form`, `059-persist-preference`, `072-worker-storage`, `078-overlay-dismiss` |
| modify | `005-modify-toggle`, `006-modify-second-page`, `013-modify-watch`, `018-modify-voice-wakeup`, `028-increment-badge`, `029-dismiss-alert`, `030-resume-timer`, `031-increase-volume`, `032-cap-progress`, `033-cycle-mode`, `034-mark-read`, `035-add-item`, `036-subtract-credit`, `037-flip-muted`, `056-filter-results`, `058-detail-navigation`, `062-textarea-draft`, `068-debounce-search`, `073-shared-formatting`, `079-key-navigation`, `080-media-library`, `081-shared-trip` |
| fix | `007-fix-state`, `008-fix-event`, `014-fix-worker-open`, `015-fix-widget-lifecycle`, `038-broken-like`, `039-broken-pause`, `040-broken-retry`, `041-broken-clear`, `042-broken-zoom`, `043-broken-select`, `044-broken-skip`, `045-broken-unlock`, `060-switch-setting`, `061-dataset-selection`, `063-swiper-controls`, `064-location-retry`, `065-storage-recovery`, `066-network-retry`, `067-latest-search`, `069-page-timer-cleanup`, `070-widget-timer-lifecycle`, `071-watch-resume`, `083-portable-sources`, `085-page-input` |
| migrate | `009-migrate-worker`, `019-migrate-page`, `046-legacy-heart`, `047-legacy-next`, `048-legacy-finish`, `074-multifile-migration`, `075-browser-routing`, `084-typed-sources` |
| constraint | `010-constraint-location`, `011-constraint-no-dom`, `049-no-dom-activate`, `050-no-dom-refresh`, `086-now-playing` |
| design | `051-design-canvas`, `052-design-typography`, `053-design-button`, `054-design-list`, `055-design-error-state`, `076-widget-relative-layout`, `077-fullcolor-theme`, `082-fluid-card` |

Grading version 7 checks explicit counts in the empty state of [056-filter-results](./tasks/modify/056-filter-results/task.json). A count is optional. With no matches, `3 results found` fails and `No results, try again in 3 seconds` passes. The [scenario](./tests/scenarios.test.js) compares whole clauses in the task's English and Chinese `countFormats` against the filtered list. It reads simple data fields and array lengths. An unsupported expression in a recognized count slot is unverified. Other wording and counts split across elements still need human review. All 86 public prompts and the public validator are unchanged.

Grading version 6 adds 081–086. The original 001–080 descriptions and projects are unchanged. [Public validation](./tests/compatibility.test.js) accepts named templates, dialogs, 3D tags, paused animations, `INTERNET` and `MEDIA_CONTENT_CONTROL`. Compare runs on the same grader and report additions separately.

Focused tests cover [named templates and data binding](./tests/template.test.js), [widths expressed in px and vw](./tests/style.test.js), [media imports and exports](./tests/media-exports.test.js), [Page inputs](./tests/page-input.test.js) and [playback session lifecycles](./tests/playback-session.test.js). [Schema and workspace tests](./tests/schema-workspace.test.js) also check which files a task allows the solver to edit.

Media tasks use experimental Node VM modules and synthetic assets to check import attributes and value flow. Use Node.js 26 or a release supporting `with` attributes (20.10+). Use only in a trusted local evaluation environment. These checks do not establish device playback, layout or authorization.

These 86 tasks cover Page state and event handling, Widgets, Workers, geolocation, media library, storage, overlays, voice events, migration, platform boundaries, design selection, multi-stage user flows, asynchronous races, lifecycle cleanup, recovery paths, and multi-file regressions. The validator checks known manifest/source relationships and supported AIUI rules; it intentionally does not reject every unknown API, event, or WXSS property. Device permissions, rendering, focus, media, sensors, and visual quality require separate runtime checks. Pin the model, skill revision, and harness version when comparing benchmark runs.

Grading version 5 strengthens the empty-state scenario in `056-filter-results`. It checks conditional message text against changing data. Unsupported conditions are unverified. This source check cannot establish rendered visibility or copy quality. The public prompt, validator and 80-task denominator are unchanged.

Use the [offline TeachKit replay](#teachkit) to compare v4 and v5 on the same inputs.

For new feedback, try `python3 skills/teachkit/scripts/teachkit.py learn --problem "056 missing empty message" --omit "No results"`. It checks a control, an omitted message and an independent regression in temporary workspaces. Keep permanent fixes in tasks, grading and [scenario tests](./tests/scenarios.test.js). The [project regression code](./teachkit/regressions.mjs) pins the historical replay separately. Neither workflow writes a feedback log.

Grading version 4 adds a syntax check for the root `app.js` when present. Both `validate_workspace` and the grader use `node --check` in ES module mode without running the code or resolving imports. An invalid entry or a failed check blocks resolution. The page description requirement from version 3 still applies.

Grade records and batch summaries include `gradingVersion`. Regrade both saved workspace sets with the same harness before comparing results across rule versions. Regrading measures saved artifacts. A historical `max_steps` run remains incomplete even when its code passes. Use fresh repeated inference runs to measure the effect of model tools or prompt changes.

The DeepSeek request format and model IDs follow the [Chat Completions API](https://api-docs.deepseek.com/api/create-chat-completion/) and [Tool Calls guide](https://api-docs.deepseek.com/guides/tool_calls/).
OpenAI uses the [Responses API](https://developers.openai.com/api/reference/resources/responses/methods/create) and its [function calling](https://developers.openai.com/api/docs/guides/function-calling) protocol.

## TeachKit

### Replay a missed empty state

A filter returns no matches and the page goes blank, yet the old grader accepts the change. Use **Python 3.9+**, **Node.js 26** and a full Git clone of AIUI. From the repository root, run this offline example without installing packages, providing model credentials or checking out an upstream SDK.

```sh
python3 skills/teachkit/scripts/teachkit.py learn --case 056
```

Expect exit code **0**, `"passed": true` and `reproduced` and `fixed` set to `true` in `results[0]`. Compare `results[0].results` for this internal reproduction.

| Input | Public validation | Grader v4 | Grader v5 |
| --- | --- | --- | --- |
| `control` · original page | Pass | Pass | Pass |
| `removed` · empty message deleted | Pass | Pass | **Fail** |
| `regression` · About action broken | Pass | Fail | Fail |

The rejection in the second row is the expected change. This checks source behavior. It gives no model ranking or evidence of visibility on glasses.

### How the benchmark connects

[TeachKit](../skills/teachkit/README.md) provides the portable CLI. The [project configuration](../.teachkit/config.json) selects [aiui-dev](../skills/aiui-dev/SKILL.md) and one [benchmark entry](./teachkit.mjs). Run `python3 skills/teachkit/scripts/teachkit.py info` to inspect the entry and direct imports without loading project code.

| Workflow | Project code |
| --- | --- |
| Learn | [schema.js](./src/schema.js) lists tasks. [regressions.mjs](./teachkit/regressions.mjs) verifies new reports and pins historical cases. [Issue 166](https://github.com/yodaos-project/AIUI/issues/166) passes for the documentation. The existing Skill still misses cleanup on rejection, so `relatedSkill.fixed` and `issueFixed` remain false. |
| Evaluate | [Workspace preparation](./src/workspace.js), [inference](./src/infer.js), [public checks](./src/agent-tools.js), [grading](./src/grader.js) and [outcomes](./src/outcomes.js) run against the same task plan. The default offline provider makes no edits. |
| Improve | [design.mjs](./teachkit/design.mjs) supplies the offline policy and split. Tasks 051–053 drive diagnosis and 054–055 are held out. Their prior results are known. The unchanged Skill still misses the monochrome guide by device name. |
| Sync and Create | Both bypass this benchmark. The Create example previews the [cloud integration package](../packages/cloud-integration/README.md). |

Run these examples at the AIUI root. Create requires a separate review and confirmation before writing output. Run the [portable tests](../skills/teachkit/tests/test_portable.py) and [AIUI integration tests](./tests/teachkit-integration.mjs) independently.

```sh
TK=skills/teachkit/scripts/teachkit.py
python3 "$TK" learn --case 166
python3 "$TK" evaluate --tasks 056 --mode on-demand
python3 "$TK" improve
python3 "$TK" create --package packages/cloud-integration
python3 -B skills/teachkit/tests/test_portable.py
node --test bench/tests/teachkit-integration.mjs
```
