# TeachKit

[简体中文](./README.zh-CN.md)

A filter returns no matches and the page goes blank, yet the benchmark passes. TeachKit helps maintainers reproduce gaps like this and compare Skill revisions on the same tasks. Keep developer Skills and benchmarks in sync with your codebase using source, docs, tests, examples and developer feedback across languages.

## Replay a missed error

Use **Python 3.9+** for TeachKit, **Node.js 26** for the AIUI grader and a full Git clone of [AIUI](../../README.md). From the **repository root**, run this offline command. It needs no package installation, model key or upstream SDK checkout.

```sh
python3 skills/teachkit/scripts/teachkit.py learn --case 056
```

Expect exit code **0**, `"passed": true` and both `reproduced` and `fixed` set to `true` in `results[0]`. Look at `results[0].results` to see why.

| Input | Public validation (`publicValid`) | Grader v4 (`before`) | Grader v5 (`after`) |
| --- | --- | --- | --- |
| `control` · original page | Pass | Pass | Pass |
| `removed` · empty message deleted | Pass | Pass | **Fail** |

The old grader checked the filter state and missed the absent message. Version 5 checks the conditional text as the data changes. **The failure in the last cell is the expected result.** Both pages pass public validation. A separate `regression` input breaks the existing About action. Both graders must reject it.

This offline replay gives no model ranking and cannot verify what users see on glasses.

For a fresh checkout, run `git clone https://github.com/yodaos-project/AIUI.git`, then `cd AIUI`. A ZIP or shallow clone may lack the historical grader. If you opened this guide at a specific commit, check out that revision first.

## Ask a coding agent or use the CLI

Give a coding agent the [TeachKit instructions](./SKILL.md) and a concrete task like this one.

> Reproduce case 056. Explain which check missed the problem and propose a regression test. Leave the developer Skill unchanged.

The [CLI](./scripts/teachkit.py) checks local evidence and prints JSON. A maintainer or agent verifies new feedback and edits tasks, grading rules, documentation or tests. The commands leave the developer Skill untouched.

For a new report, try `python3 skills/teachkit/scripts/teachkit.py learn --problem "056 missing empty message"`. That searches the current catalog and checks related coverage. A related test alone cannot confirm the report. [Try a one-time counterexample](../../bench/README.md#current-tasks) or add a regression to the benchmark. No feedback entry is needed to replay the original case.

## Choose a workflow

Set `TK=skills/teachkit/scripts/teachkit.py` in a POSIX shell at the repository root. All five examples run offline.

| Workflow | Try it | What to inspect |
| --- | --- | --- |
| [Sync](./references/configuration.md#sync) | `python3 -B skills/teachkit/tests/test_portable.py -k sync` | Find a public term in C++, Rust and other changes. The test confirms only temporary revisions. |
| [Learn](./references/configuration.md#learn) | `python3 "$TK" learn --case 166` | Replay microphone startup failure. The documentation passes, but `relatedSkill.fixed` and `issueFixed` remain false for the unchanged Skill. |
| [Evaluate](./references/configuration.md#evaluate) | `python3 "$TK" evaluate --tasks 056 --mode on-demand` | Compare the pinned and working Skills in separate workspaces. The default script makes no edits. `passed` means both runs completed. Check `resolved` for task outcomes. |
| [Improve](./references/configuration.md#improve) | `python3 "$TK" improve` | Compare guide reads and required checks for diagnostic and held-out tasks. A fixed script edits temporary pages only. |
| [Create](./references/configuration.md#create) | `python3 "$TK" create --package packages/cloud-integration` | Review the selected files and hashes before generating a standalone Skill. For other languages, supply a public file selection. |

By default the baseline is Git HEAD. An unchanged developer Skill produces matching fingerprints in both arms. These examples do not reproduce a four-way model comparison or automatically improve your Skill.

## What belongs in each directory?

- [`skills/teachkit/`](./SKILL.md) contains the agent instructions and all five commands.
- [`.teachkit/config.json`](../../.teachkit/config.json) lists the developer Skill directories in `skills` and names the [project entry](../../bench/teachkit.mjs) in `benchmark`. Sync reviews them together and keeps one confirmed revision locally. With multiple Skills, use `--skill <directory>` for each Evaluate or Improve comparison.
- [`skills/aiui-dev/`](../aiui-dev/SKILL.md) is the existing developer Skill that AIUI evaluates.

Run `python3 "$TK" info` to see the runtime, entry and imports without running project code. See [which files each workflow calls](./references/configuration.md#project-entry).

## Use TeachKit in another repository

Copy `skills/teachkit/` as a unit. Python benchmarks, Sync and Create work without Node. See [Create isolation requirements](./references/configuration.md#create). To connect Learn, Evaluate or Improve, run this from the new repository root.

```sh
python3 skills/teachkit/scripts/teachkit.py init
```

This defaults to `bench/teachkit.py` and selects `bench/teachkit.mjs` for compatible Node modules. It runs no project code and preserves existing files. Review `bindings` and `missing` before using it. For a custom runner, ask your coding agent to “Use TeachKit to connect this project's tests and grader, then verify the adapter offline.” See [what init detects](./references/configuration.md#use-another-benchmark). Leave the AIUI-specific cases in [AIUI's benchmark](../../bench/README.md).
