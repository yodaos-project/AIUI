# TeachKit

![Pass rates across 80 tasks and 3 models. No Skill 47.92%, Create 87.92%, Improve 87.92%, handwritten Skill 88.75%.](./assets/benchmark.svg)

[简体中文](./README.zh-CN.md) · [Benchmark results](#benchmark-results) · [Try it offline](#try-it-offline) · [Connect your project](#connect-your-project) · [Agent instructions](./SKILL.md)

TeachKit helps SDK and framework maintainers turn reviewed code, API docs and examples into a **developer Skill**. When an agent needs to know which APIs your runtime supports or how to clean up a resource, it can look up a working example. As your code changes, TeachKit helps you find stale guidance and measure the effect of your edits.

## Benchmark results

On a wearable UI framework benchmark, the pass rate rose from **47.92% without a Skill to 87.92% with a generated Skill**. The same three models tackled the same 80 tasks in each group, including building features, fixing bugs and migrating projects. To pass, a solution had to meet the requirements, preserve existing behavior and respect platform constraints.

<details>
<summary>View pass counts, rates and changes in percentage points</summary>

| Guidance available to the agent | Passed | Pass rate | Change vs. no Skill |
| --- | ---: | ---: | ---: |
| No Skill | 115 / 240 | 47.92% | — |
| Generated Skill (Create) | 211 / 240 | **87.92%** | **+40.00 percentage points** |
| Revised generated Skill (Improve) | 211 / 240 | 87.92% | +40.00 percentage points |
| Handwritten Skill | 213 / 240 | 88.75% | +40.83 percentage points |

</details>

The generated Skill finished two passes behind the handwritten one. Revising it yielded **no net gain**. Before writing another page of instructions, look at what the remaining failures have in common.

Generation and revision used project-specific adapters and frozen snapshots. One study can't establish equivalence or predict gains on other frameworks. Rendering and interaction on a device need separate tests.

## Why test the Skill and the benchmark together?

An agent may know how to filter a list but miss your framework's convention for showing an empty state. A Skill can give it a working example. Can your tests tell whether it followed that example?

In one benchmark task, we deleted the empty-state message. **The broken solution still passed** public validation and the original grader. After we strengthened the check, the grader rejected the deletion, accepted the original and continued to catch an unrelated regression.

Use [Learn](./references/configuration.md#learn) to verify that a check catches the mistake. Then use [Evaluate](./references/configuration.md#evaluate) to compare both Skill revisions in separate workspaces with the same grader. That keeps a change in scoring from looking like an improvement in guidance.

## Try it offline

Run this from **the TeachKit directory** with **Python 3.9+** and **Git**. No other checkout, packages, Node.js or model credentials are needed.

```sh
python3 -B tests/test_portable.py -v -k test_init_python_all_workflows
```

Expect one test ending in `OK`. The [example](./tests/test_portable.py) creates a temporary project, generates its benchmark entry and checks three outcomes before cleaning up.

| Experiment | What the test verifies |
| --- | --- |
| Remove `refreshed` from `diagram refreshed` | Learn reports `protected`. The check catches the omission. |
| Remove `diagram` instead | Learn reports `gap`. The check misses the omission. |
| Compare two Skill revisions on the same two tasks | Evaluate counts 0/2 passes before and 2/2 after. |

This scripted example checks the comparison process offline. The four benchmark results above required the original project setup and live models.

## Connect your project

Copy this directory to `skills/teachkit/` or point `TK` at the [CLI](./scripts/teachkit.py) wherever you keep it. From your **project's Git root**, inspect the detected Skills and preview the benchmark entry.

```sh
TK=skills/teachkit/scripts/teachkit.py
python3 "$TK" info
python3 "$TK" init --dry-run
```

`info` shows the entry, runtime and direct imports. To override discovery, set `skills` and `benchmark` in [`.teachkit/config.json`](./references/configuration.md#what-to-keep). You can select multiple Skills and declare one [benchmark entry](./references/configuration.md#project-entry).

Review the preview, then run `python3 "$TK" init` to generate a missing entry. Existing entries are preserved. Check `bindings` and `missing` against your runner before executing project code.

Give a coding agent the [TeachKit instructions](./SKILL.md) and a specific bug report.

> Reproduce this bug. Strengthen the check so the broken version fails and the correct one passes. Then try one change to our developer Skill and compare both versions on the same tasks. Start offline.

With one tracked Skill and a working runner, run `python3 "$TK" evaluate` to compare your edits with `HEAD` offline. Check `arms.before.resolved` and `arms.after.resolved`. A top-level `passed: true` means both runs completed. To measure model performance, use an [authorized model run](./references/configuration.md#evaluate).

## Choose a workflow

| Your question | Where to start |
| --- | --- |
| How do I give agents a first working example? | [Create](./references/configuration.md#create) builds a standalone Skill from reviewed public sources, API docs and an example. |
| Which guidance might be stale after a release? | [Sync](./references/configuration.md#sync) compares Git revisions across languages and identifies files to review. |
| Would our checks catch this bug again? | [Learn](./references/configuration.md#learn) locates related tasks and tests a counterexample. |
| Did my edit help? | [Evaluate](./references/configuration.md#evaluate) compares a Git baseline and tracked working files using one task plan and grader. |
| Why are agents still missing a requirement? | [Improve](./references/configuration.md#improve) uses project probes to check guide selection and execution on diagnostic and held-out tasks. |

Create and Sync work without a benchmark. Learn, Evaluate and Improve use your [project's checks and runner](./references/configuration.md#use-another-benchmark). Maintainers or coding agents edit the Skill and tests. The CLI reports the evidence for deciding which changes to keep.
