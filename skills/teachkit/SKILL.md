---
name: teachkit
description: Keep developer Skills and benchmarks in sync with your codebase. Use repository changes, public API contracts, tests, examples and verified developer feedback to maintain guidance, reproduce regressions, compare revisions or create a Skill across languages.
---

# TeachKit

Start at the target project's Git root. Read the public contract, implementation, tests and examples together. The language behind an API can differ from the one developers use. Track a behavior from its implementation through its public interface to the example and test that demonstrate it.

Use Python 3.9+ and a full Git checkout. Only projects using Node benchmarks need Node.js (26 for AIUI). Run `python3 <skill-directory>/scripts/teachkit.py <command>`. TeachKit discovers tracked developer Skills under `skills/`. To set the scope, list project-relative directories in the `skills` array in `.teachkit/config.json`. Sync reviews them together. With multiple Skills, select one for Evaluate or Improve using `--skill <directory>`. Learn, Evaluate and Improve use the project's own [benchmark interface](./references/configuration.md#use-another-benchmark).

## Connect a project

Sync and Create need no benchmark. For Learn, Evaluate or Improve, inspect the existing benchmark and test entry points first. Run `info` to inspect the `benchmark` entry in `.teachkit/config.json`, the runtime and direct imports. If no adapter exists, preview `init --dry-run`, then run `init` to generate it. Prefer a Python adapter (`bench/teachkit.py`) unless the project uses Node (`bench/teachkit.mjs`). Set `benchmark` to the reviewed project-relative entry when configuring a project. Preserve existing adapters. Review all imports and confirm the signatures against the [benchmark contract](./references/configuration.md#use-another-benchmark) before running project code.

Handle missing or incompatible bindings yourself. Trace the repository's public task inputs, workspace preparation, tests, grader and version. Adapt those entry points in the project bridge, including native tools where needed. Do not ask the developer to write glue code. Check a passing control, a failing counterexample and an independent regression in isolation. Verify offline comparisons before enabling any provider. If the project lacks a real check, report what is missing and leave it unscored.

## Choose a workflow

- **Sync** — Compare local Git revisions. Start with `sync --from "$START"` or resume with `sync`. File groups and literal term matches are leads. Review all relevant languages, including unclassified files. Inspect behavior before editing guidance, examples or tests. Regenerate the proposal after edits. Only after explicit adoption repeat with `--confirm "$REVIEW"`. Keep the source checkout read-only.
- **Learn** — Verify a report and run `learn --problem "$PROBLEM"` to find related coverage. Check for duplicates before adding a task. Reproduce the gap with a failing counterexample, a passing control and an independent regression check. Implement the lasting fix in the task, grader, tests or documentation. Rerun those checks. Keep feedback out of project configuration.
- **Evaluate** — Run `evaluate` offline first. Compare the same tasks with the same model, loading mode and grader. Separate public validation, hidden evaluation and device observations. Report denominators and incomplete attempts.
- **Improve** — Freeze diagnostic and holdout sets before changing guidance. Use `improve` to inspect routing, ambiguous instructions, implementation errors and grading limits. Disclose known outcomes. Never put benchmark answers in a Skill.
- **Create** — Identify the public API, reviewed source, runnable example and license at one revision. Use `create --input "$SELECTION"` to review the files and hashes. Verify redistribution rights and behavior against tests before approving generation. Check the generated links and exercise the example in a separate project. Report generation checks separately from model results.

Keep private implementation details, paths, credentials, hidden checks and traces out of model inputs and distributable files. Only send approved public inputs to an explicitly authorized provider. Report the exact revisions, evidence, changed files and unresolved limitations. The CLI does not edit developer Skills or benchmark tasks.
