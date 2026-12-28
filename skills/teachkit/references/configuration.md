# Using TeachKit in a repository

[Walkthrough](../README.md) · [简体中文](./configuration.zh-CN.md) · [Agent instructions](../SKILL.md)

Use Node.js 26, Git and a trusted full checkout. Run from the project root. For the shell examples set `TK=skills/teachkit/scripts/teachkit.mjs`. The scripts need no npm install.

## What to keep

TeachKit discovers tracked `skills/*/SKILL.md` entries except its own. To select a subset or use other directories, list one or more distinct, non-overlapping project-relative directories in `skills`. AIUI's [shared configuration](../../../.teachkit/config.json) limits the existing 80-task comparison to its developer Skill.

```json
{
  "skills": ["skills/aiui-dev"]
}
```

For example, a project maintaining two Skills could use `{"skills":["skills/device","skills/view"]}`. The legacy `skill` string still works on its own.

- Sync reviews all listed directories by default. They share one upstream revision. An explicit `--targets` replaces the review list for that invocation.
- Evaluate and Improve compare one Skill at a time. With multiple choices, run e.g. `node "$TK" evaluate --skill skills/view` or `node "$TK" improve --skill skills/device`. The report identifies the selected directory. Run each comparison separately to keep inputs and scores isolated.
- Learn checks project tasks and regressions. Create excludes every configured Skill from its input selection.

| Lifetime | Location or input |
| --- | --- |
| Project preference | Only `.teachkit/config.json` is tracked here. Omit it to use all discoverable developer Skills. |
| One invocation | Supply a report, terms, review targets, task split or public file selection on the command line or via the documented JSON inputs. |
| Last confirmed upstream | Sync alone writes `.teachkit/state.json`. Ignore it, its temporary `.lock` and optional `.teachkit/local/`. Existing state remains usable. |
| Regression evidence | Commit the relevant task, grader, test or corrected example. Keep raw reports and traces private. |

The default project baseline is `HEAD`. If an older configuration contains `baseline`, that value is still honored. Use `--baseline <ref>` to override either with a trusted local commit. Reports resolve refs to full IDs. Historical Learn cases pin their own versions. The commands print JSON and clean up temporary workspaces. Redirect stdout explicitly if you need a report. Only an approved Create invocation writes a new external Skill.

## Sync

For the first comparison of two commits in this repository, run `node "$TK" sync --from HEAD~1`. For a separate checkout, verify its origin independently. Set `SOURCE` to the checkout and `ORIGIN` to its normalized `host/owner/project`. Choose local revisions `START` and `TARGET`.

```sh
node "$TK" sync --repo "$SOURCE" --identity "$ORIGIN" --from "$START" --to "$TARGET"
```

- All changed text lines are eligible. Filename heuristics group source, API, docs, examples, tests and other files. Inspect binary changes and unmatched files manually.
- By default the script looks for public identifiers in backticks in tracked Skill Markdown. Use `--terms render,attach` for explicit case-sensitive substrings, `--evidence docs/api.md` for a public reference or `--targets guide.md,examples/view.rs` for a project-relative review list. Use only approved public labels and paths.
- An upstream C++ change may affect a JavaScript API, a Python example or a test. Counts and matched targets guide review. They cannot establish semantic impact or prove that files were edited. Check the contract, implementation and tests together.

After editing affected files, rerun the preview. Only after explicit adoption, repeat with `--confirm "$REVIEW"` using the exact returned digest. The state contains the source identity hash, last confirmed commit and review digest. Omit `--from` on subsequent comparisons. Repeating the confirmed target returns `unchanged`. Try [the mixed-language regression](../tests/portable.test.mjs) without touching project state.

## Learn

```sh
node "$TK" learn --case 056
node "$TK" learn --case 166
node "$TK" learn --problem "056 missing empty message"
```

The first two commands replay [historical regressions](../../../bench/teachkit/regressions.mjs). Case 056 is an internal reproduction. [Issue 166](https://github.com/yodaos-project/AIUI/issues/166) covers microphone cleanup. The documentation passes, but startup rejection still leaks resources in the existing Skill. Check `relatedSkill.fixed` and `issueFixed` as well as the scoped documentation result.

For a new report, verify its source before running a probe. The CLI searches public task IDs and description words. Include a task ID to disambiguate. A `related-regression` result describes the existing check only. Supply `--omit "$TEXT"` to remove a unique literal from a reviewed AIUI scenario fixture. See [the concrete counterexample](../../../bench/README.md#current-tasks). Use `--input -` for stdin or `--input "$FILE"` for a JSON object or array with `problem` and optional `task` and `omit` strings. Equal omissions on the same task run once. The CLI omits submitted text from its report.

Inspect the control, required failure and independent regression failure. A `gap`, ambiguous match, missing task or missing fixture calls for human review. Add or strengthen a task and test, then repeat the probe and run the benchmark suite. For documentation problems test the example directly. Never run arbitrary issue text. AIUI supports one-time omissions on its scenario fixtures. More complex problems need a project test.

## Evaluate

```sh
node "$TK" evaluate --tasks 056 --mode on-demand
node "$TK" evaluate
```

The default runs the current 80-task AIUI catalog with a no-edit offline script. The baseline Skill comes from Git. The candidate uses working copies of tracked Skill files, including staged additions. Review tracked changes before any live run. Untracked notes are excluded. Both arms share the current grader and task plan. Choose `inline` (default) or `on-demand` and keep the same model and grading version for comparisons.

`passed` means the pair completed. Compare `resolved`, planned totals, public checks, hidden failures, unknowns and missing attempts separately. Incomplete pairs have no delta. Offline and subset runs cannot rank models. Only with authorization and approved inputs should you add `--provider`, `--model` and provider credentials. Never send hidden checks, private source or traces. Use `--max-steps` to limit turns. `--device` reads separate observations with `arm`, task ID, artifact hash and status. It cannot change the grade.

## Improve

Run `node "$TK" improve` to check guide selection and execution. AIUI's [design probe](../../../bench/teachkit/design.mjs) uses the single-green design series. The current split is 051–053 for diagnosis and 054–055 for regression. Prior outcomes are known. To freeze a different split, pass both `--train` and `--holdout` with disjoint comma-separated IDs.

Inspect `readGuide`, `requiredPassed` and `resolved` separately. An unchanged checkout still misses the guide by device name. Distinguish routing from ambiguous instructions, implementation errors and grader limits. The fixed probe edits temporary pages only. The successful routing fixture is a separate test. No command establishes device quality or reproduces a four-way model study.

## Create

For any language, choose a public source file, API document, runnable example and license from one reviewed commit. Check behavior against project tests. A one-time JSON selection for a Rust library might look like this.

```json
{
  "name": "display-dev",
  "symbol": "render",
  "source": "src/lib.rs",
  "api": "public.md",
  "example": "examples/view.rs"
}
```

Use `node "$TK" create --input "$FILE"` or pipe the JSON to `--input -`. Paths are project-relative. The optional `license` defaults to `LICENSE`. The symbol must occur literally in all three public texts. This is a consistency check. Review semantics, example dependencies, links and redistribution rights yourself. The [portable tests](../tests/portable.test.mjs) exercise this path.

The separate JavaScript package extractor expects `package.json`, `index.js` with named exports, a README with `API` and `Usage` headings, documented methods and a fenced JavaScript example. In AIUI, preview the public cloud package.

```sh
node "$TK" create --package packages/cloud-integration
```

Check the reported commit, paths, Git blob IDs and license. Only after approval, set `REVIEW` to that digest and repeat the same selection with `--confirm` and a fresh external directory named after the reported Skill.

```sh
node "$TK" create --package packages/cloud-integration --confirm "$REVIEW" --out "$(mktemp -d)/cloud-integration-dev"
```

A changed selection or revision invalidates the digest. The isolated child receives approved texts on stdin in an empty directory and environment, with filesystem, subprocess, worker and network permissions denied. It never executes the SDK. The parent adds the license. Check the generated Skill in a separate project with mock transport. Generation alone gives no model score.

## Use another benchmark

Copy `skills/teachkit/` as a unit. Sync and Create need no benchmark. The [AIUI integration](../../../bench/teachkit.mjs), [regression cases](../../../bench/teachkit/regressions.mjs) and [design probe](../../../bench/teachkit/design.mjs) are specific to this repository.

```sh
node "$TK" init --dry-run
node "$TK" init
```

The preview shows the proposed source. The second command creates only `bench/teachkit.mjs` or returns `preserved` if it exists. Neither command runs project code. Review the generated imports before running any benchmark command in a trusted checkout.

- `bindings` lists candidate direct `export function` and `export const` declarations in conventional JS or TS modules such as `bench/index.mjs`, `bench/src/runner.mjs` and `bench/src/grader.ts`. [Detection](../scripts/init.mjs) uses names. It cannot verify function signatures. Ambiguous exports stop generation.
- `catalog` prefers a project's `tasks()`, then tracked `bench/tasks/**/task.json` files. Only public IDs and descriptions plus the task directory reach the runner through the built-in catalog. Without a catalog, common test filenames under `test/`, `tests/` and `bench/tests/` can help Learn locate feedback. A filename match returns `needs-fixture` and earns no credit.
- `missing` lists unresolved hooks for offline use. Ask a coding agent using [TeachKit](../SKILL.md) to bind your actual runner and verify positive and negative cases. The CLI generates the wiring it recognizes. It cannot infer a sound grading rule from arbitrary tests. Try the [independent examples](../tests/portable.test.mjs) with `node --test --test-name-pattern=init skills/teachkit/tests/portable.test.mjs`.

### Benchmark contract

- Learn uses `tasks()` with public `id` and `description` fields and `verify({task, baseline, omit})` returning a checked result with `fixed` or null for a missing fixture. Optional `replay(key)` returns historical cases with `revision`, `reproduced` and `fixed`.
- Evaluate uses task directories with a public `workspace/`, `GRADING_VERSION` and `benchmark(args, policy)`. Return `{ enabled, meta, attempt }`. Each attempt prepares an isolated workspace and calls `checkInputs()` before inference. Return only sanitized outcomes. The project owns provider access and grading. TeachKit can fingerprint files and count outcomes offline. Live runs also require the project's `skillFingerprint` and `summarizeOutcomes`.
- Improve adds `designTasks(catalog)` returning `train` and `holdout` and a repeatable `designPolicy` for the offline runner.

Run `npm run bench:test` in AIUI. For the portable checks and AIUI integrations run `node --test skills/teachkit/tests/portable.test.mjs bench/tests/teachkit-integration.mjs`.
