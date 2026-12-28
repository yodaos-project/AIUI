# Using TeachKit in a repository

[Walkthrough](../README.md) · [中文入门](../README.zh-CN.md) · [Agent instructions](../SKILL.md)

Use Python 3.9+ and Git. Run the CLI from a trusted target repository. Set `TK` to the [CLI](../scripts/teachkit.py), for example `TK=skills/teachkit/scripts/teachkit.py` if you installed the directory under `skills/`. The portable tools use the Python standard library. The project may require its own runtime.

## What to keep

TeachKit discovers tracked `skills/*/SKILL.md` entries except its own. To select a subset or use other directories, list one or more distinct, non-overlapping project-relative directories in `skills`. For example, a project maintaining two Skills could use this `.teachkit/config.json`.

```json
{
  "skills": ["skills/device", "skills/view"],
  "benchmark": "bench/teachkit.py"
}
```

Replace the example directories with your own. The legacy `skill` string still works on its own.

- Sync reviews all listed directories by default. They share one upstream revision. An explicit `--targets` replaces the review list for that invocation.
- Evaluate and Improve compare one Skill at a time. With multiple choices, run e.g. `python3 "$TK" evaluate --skill skills/view` or `python3 "$TK" improve --skill skills/device`. The report identifies the selected directory. Run each comparison separately to keep inputs and scores isolated.
- Learn checks project tasks and regressions. Create excludes every configured Skill from its input selection.

| Lifetime | Location or input |
| --- | --- |
| Project preference | Track only `.teachkit/config.json` in that directory. Omit it to use automatic discovery. |
| One invocation | Supply a report, terms, review targets, task split or public file selection on the command line or via the documented JSON inputs. |
| Last confirmed upstream | Sync alone writes `.teachkit/state.json`. Ignore it, its temporary `.lock` and optional `.teachkit/local/`. Existing state remains usable. |
| Regression evidence | Commit the relevant task, grader, test or corrected example. Keep raw reports and traces private. |

The default project baseline is `HEAD`. If an older configuration contains `baseline`, that value is still honored. Use `--baseline <ref>` to override either with a trusted local commit. Reports resolve refs to full IDs. Historical Learn cases pin their own versions. The commands print JSON and clean up temporary workspaces. Redirect stdout explicitly if you need a report. Only an approved Create invocation writes a new external Skill.

## Project entry

`benchmark` is one repository-relative module path. For a Python project use `"benchmark": "bench/teachkit.py"`. If omitted, TeachKit looks for that file or `bench/teachkit.mjs`. Set it explicitly when both exist. Shell commands, absolute paths and symlinks are rejected. The entry imports the project's helpers, so you only maintain one path in the configuration.

Run `python3 "$TK" info` to inspect the selected Skill directories, entry, runtime, direct imports and hooks without executing project code. The [Python CLI](../scripts/teachkit.py) calls the [benchmark loader](../scripts/benchmark.py) only for Learn, Evaluate and Improve. A Python module runs directly. An `.mjs` entry uses the [optional Node adapter](../adapters/node.mjs).

| Command | Calls made by the CLI |
| --- | --- |
| [Learn](../scripts/learn.py) | Search the catalog from `tasks()` and call `verify()` for a new report. Historical cases call `replay()` directly. |
| [Evaluate](../scripts/evaluate.py) | Ask `benchmark()` for a runner and execute each attempt in a separate workspace. The project owns validation and grading. |
| [Improve](../scripts/evaluate.py) | Use the project's diagnostic split and offline policy with the same evaluation loop. |
| [Sync](../scripts/sync.py) and [Create](../scripts/create.py) | Read local Git history or selected Git blobs. Neither loads the project benchmark. |

## Sync

In a project with a tracked developer Skill and at least two commits, run `python3 "$TK" sync --from HEAD~1`. For a separate checkout, verify its origin independently. Set `SOURCE` to the checkout and `ORIGIN` to its normalized `host/owner/project`. Choose local revisions `START` and `TARGET`.

```sh
python3 "$TK" sync --repo "$SOURCE" --identity "$ORIGIN" --from "$START" --to "$TARGET"
```

- All changed text lines are eligible. Filename heuristics group source, API, docs, examples, tests and other files. Inspect binary changes and unmatched files manually.
- By default the script looks for public identifiers in backticks in tracked Skill Markdown. Use `--terms render,attach` for explicit case-sensitive substrings, `--evidence docs/api.md` for a public reference or `--targets guide.md,examples/view.rs` for a project-relative review list. Use only approved public labels and paths.
- An upstream C++ change may affect a JavaScript API, a Python example or a test. Counts and matched targets guide review. They cannot establish semantic impact or prove that files were edited. Check the contract, implementation and tests together.

After editing affected files, rerun the preview. Only after explicit adoption, repeat with `--confirm "$REVIEW"` using the exact returned digest. The state contains the source identity hash, last confirmed commit and review digest. Omit `--from` on subsequent comparisons. Repeating the confirmed target returns `unchanged`. Try [the mixed-language regression](../tests/test_portable.py) without touching project state.

## Learn

Verify a report's source first. Supply the problem and, if the project's check supports it, a short literal to omit from a reviewed fixture. For example, the [included test](../tests/test_portable.py) checks a diagram refresh.

```sh
python3 "$TK" learn --problem "$PROBLEM"
python3 "$TK" learn --problem "$PROBLEM" --omit "$TEXT"
```

The CLI searches public task IDs and description words. Include a task ID to disambiguate. Use `--input -` for stdin or `--input "$FILE"` for a JSON object or array with `problem` and optional `task` and `omit` strings. Equal omissions on the same task run once. The CLI omits submitted text from its report. If the project implements historical replay, use `learn --case "$CASE"` with a supported key.

A `related-regression` result describes the existing check only. Inspect the passing control, required failure and independent regression failure. A `gap`, ambiguous match, missing task or missing fixture calls for human review. Add or strengthen a task and test, then repeat the probe and run the project suite. For documentation problems test the example directly. Never execute issue text.

## Evaluate

```sh
python3 "$TK" evaluate --tasks "$TASK_ID" --mode on-demand
python3 "$TK" evaluate
```

Without `--tasks`, the plan uses the full project catalog. Start with an offline runner you have reviewed. The baseline Skill comes from Git. The candidate uses working copies of tracked Skill files, including staged additions. Review tracked changes before any live run. Untracked notes are excluded. Both arms share the current grader and task plan. If the runner supports both, choose `inline` or `on-demand` and keep the same model and grading version for comparisons.

`passed` means the pair completed. Compare `resolved`, planned totals, public checks, hidden failures, unknowns and missing attempts separately. Incomplete pairs have no delta. Offline and subset runs cannot rank models. Only with authorization and approved inputs should you add `--provider`, `--model` and provider credentials. Never send hidden checks, private source or traces. Use `--max-steps` to limit turns. `--device` reads separate observations with `arm`, task ID, artifact hash and status. It cannot change the grade.

## Improve

Run `python3 "$TK" improve` to check guide selection and execution with the project's offline policy. To freeze a different split, pass both `--train` and `--holdout` with disjoint comma-separated IDs. Disclose prior knowledge of holdout outcomes.

Inspect `readGuide`, `requiredPassed` and `resolved` separately when the runner reports these observations. Distinguish routing from ambiguous instructions, implementation errors and grader limits. A scripted probe alone cannot demonstrate model performance or device quality.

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

Use `python3 "$TK" create --input "$FILE"` or pipe the JSON to `--input -`. Paths are project-relative. The optional `license` defaults to `LICENSE`. The symbol must occur literally in all three public texts. This is a consistency check. Review semantics, example dependencies, links and redistribution rights yourself. The [portable tests](../tests/test_portable.py) exercise this path.

The separate JavaScript package extractor expects `package.json`, `index.js` with named exports, a README with `API` and `Usage` headings, documented methods and a fenced JavaScript example. Set `PACKAGE_DIR` to a public package directory relative to the project root, or `.` for a package at the root.

```sh
python3 "$TK" create --package "$PACKAGE_DIR"
```

Check the reported commit, paths, Git blob IDs and license. Only after approval, set `REVIEW` to that digest and `SKILL_NAME` to the returned name. Repeat the same selection with `--confirm` and a fresh external directory.

```sh
python3 "$TK" create --package "$PACKAGE_DIR" --confirm "$REVIEW" --out "$(mktemp -d)/$SKILL_NAME"
```

A changed selection or revision invalidates the digest. Confirmed output requires the macOS sandbox or Linux with the system libseccomp library. If isolation is unavailable, generation stops. The [Python worker](../scripts/generate.py) starts with an empty working directory and environment, blocks file, process and network access, checks three denied reads and only then receives reviewed text on stdin. It never executes the SDK. The parent adds the license. Check the generated Skill in a separate project with mock transport. Generation alone gives no model score.

## Use another benchmark

Keep this Skill directory intact. Use the following commands at the root of the project whose benchmark you want to connect.

```sh
python3 "$TK" init --dry-run
python3 "$TK" init
```

The preview shows the proposed source. The second creates the configured entry or returns `preserved` if it exists. Without a setting, it chooses `bench/teachkit.py` by default and `bench/teachkit.mjs` for compatible Node modules. It leaves configuration untouched. Neither command runs project code. Review the generated imports before running any benchmark command in a trusted checkout.

- `bindings` lists Python functions and assignments (e.g. `bench/src/runner.py`) or candidate direct `export function` and `export const` declarations in conventional JS or TS modules such as `bench/index.mjs`, `bench/src/runner.mjs` and `bench/src/grader.ts`. [Detection](../scripts/setup_bench.py) uses names. It cannot verify function signatures. Ambiguous exports stop generation.
- `catalog` prefers a project's `tasks()`, then tracked `bench/tasks/**/task.json` files. Only public IDs and descriptions plus the task directory reach the runner through the built-in catalog. Without a catalog, common test filenames under `test/`, `tests/` and `bench/tests/` can help Learn locate feedback. A filename match returns `needs-fixture` and earns no credit.
- `missing` lists unresolved hooks for offline use. Ask a coding agent using [TeachKit](../SKILL.md) to bind your actual runner and verify positive and negative cases. The CLI generates the wiring it recognizes. It cannot infer a sound grading rule from arbitrary tests. From this Skill directory, try the [independent examples](../tests/test_portable.py) with `python3 -B tests/test_portable.py -k init`.

### Benchmark contract

Python hooks receive dictionaries. Use `verify(request)` and `attempt(request)` with `request["checkInputs"]()` inside the attempt. Snake-case names such as `design_policy` also work. See [a working Python runner](../tests/test_portable.py).

- Learn uses `tasks()` with public `id` and `description` fields and `verify({task, baseline, omit})` returning a checked result with `fixed` or null for a missing fixture. Optional `replay(key)` returns historical cases with `revision`, `reproduced` and `fixed`.
- Evaluate uses task directories with a public `workspace/`, `GRADING_VERSION` and `benchmark(args, policy)`. Return `{ enabled, meta, attempt }`. Each attempt prepares an isolated workspace and calls `checkInputs()` before inference. Return only sanitized outcomes. The project owns provider access and grading. TeachKit can fingerprint files and count outcomes offline. Live runs also require the project's `skillFingerprint` and `summarizeOutcomes`.
- Improve adds `designTasks(catalog)` returning `train` and `holdout` and a repeatable `designPolicy` for the offline runner.

Run `python3 -B tests/test_portable.py` from this Skill directory to exercise the portable examples. Run your project's own integration tests separately.
