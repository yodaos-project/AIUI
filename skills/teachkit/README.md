# TeachKit

[简体中文](./README.zh-CN.md)

A filter returns no matches and the page goes blank, yet the benchmark passes. TeachKit helps developers who maintain coding Skills reproduce gaps like this, turn feedback into regression checks and compare Skill revisions on the same tasks.

## Replay a missed error

Use **Node.js 26** and a full Git clone of [AIUI](../../README.md). From the **repository root**, run this offline command. It needs no package installation, model key or upstream SDK checkout.

```sh
node skills/teachkit/scripts/teachkit.mjs learn --case 056
```

Expect exit code **0**, `"passed": true` and both `reproduced` and `fixed` set to `true` in `results[0]`. Look at `results[0].results` to see why.

| Input | Public validation (`publicValid`) | Grader v4 (`before`) | Grader v5 (`after`) |
| --- | --- | --- | --- |
| `control` · original page | Pass | Pass | Pass |
| `removed` · empty message deleted | Pass | Pass | **Fail** |

The old grader checked the filter state and missed the absent message. Version 5 checks the conditional text as the data changes. **The failure in the last cell is the expected result.** Both pages pass public validation. This offline replay gives no model ranking and cannot verify what users see on glasses.

For a fresh checkout, run `git clone https://github.com/yodaos-project/AIUI.git`, then `cd AIUI`. A ZIP or shallow clone may lack the historical grader. If you opened this guide at a specific commit, check out that revision first.

## Ask a coding agent or use the CLI

Give a coding agent the [TeachKit instructions](./SKILL.md) and a concrete task like this one.

> Reproduce case 056. Explain which check missed the problem and propose a regression test. Leave the developer Skill unchanged.

The [CLI](./scripts/teachkit.mjs) runs configured checks and prints JSON. A maintainer or agent still needs to verify new feedback, design a check and review proposed edits. The commands below leave the developer Skill untouched.

## Choose a workflow

Set `TK=skills/teachkit/scripts/teachkit.mjs` in a POSIX shell at the repository root. All five examples run offline.

| Workflow | Try it | What to inspect |
| --- | --- | --- |
| [Sync](./references/configuration.md#sync) | `node --test --test-name-pattern='sync binds' .teachkit/tests.mjs` | Compare temporary Git revisions. See how a changed review target invalidates confirmation without advancing your own project state. |
| [Learn](./references/configuration.md#learn) | `node "$TK" learn --case 166` | Replay microphone startup failure. The documentation passes, but `relatedSkill.fixed` and `issueFixed` remain false for the unchanged Skill. |
| [Evaluate](./references/configuration.md#evaluate) | `node "$TK" evaluate --tasks 056 --mode on-demand` | Compare the pinned and working Skills in separate workspaces. The default script makes no edits. `passed` means both runs completed. Check `resolved` for task outcomes. |
| [Improve](./references/configuration.md#improve) | `node "$TK" improve` | Compare guide reads and required checks for diagnostic and held-out tasks. A fixed script edits temporary pages only. |
| [Create](./references/configuration.md#create) | `node "$TK" create --out "$(mktemp -d)/cloud-integration-dev"` | Inspect a new standalone SDK Skill built from reviewed public files. Generation does not measure model performance. |

The unchanged AIUI Skill produces matching fingerprints in both arms. These examples do not reproduce a four-way model comparison or automatically improve your Skill.

## What belongs in each directory?

- [`skills/teachkit/`](./SKILL.md) contains the portable agent instructions, CLI, Sync and Create.
- [`.teachkit/`](../../.teachkit/README.md) connects TeachKit to AIUI. It holds the [shared configuration](../../.teachkit/config.json), project adapters, tests and maintainer notes in Chinese. Sync confirmation and local reports stay out of Git.
- [`skills/aiui-dev/`](../aiui-dev/SKILL.md) is the existing developer Skill that AIUI evaluates.

To use TeachKit in another repository, start with the [file map, configuration fields and adapter contracts](./references/configuration.md). For task authoring and grading, see the [AIUI Coding Benchmark](../../bench/README.md).
