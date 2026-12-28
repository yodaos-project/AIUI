---
name: teachkit
description: Keep developer Skills and benchmarks in sync with your codebase. Use repository changes, public API contracts, tests, examples and verified developer feedback to maintain guidance, reproduce regressions, compare revisions or create a Skill across languages.
---

# TeachKit

Start at the target project's Git root. Read the public contract, implementation, tests and examples together. The language behind an API can differ from the one developers use. Track a behavior from its implementation through its public interface to the example and test that demonstrate it.

Use Node.js 26 and a full checkout. Run `node <skill-directory>/scripts/teachkit.mjs <command>`. See [configuration and examples](./references/configuration.md). A single developer Skill under `skills/` is discovered automatically. For multiple Skills set only `skill` in `.teachkit/config.json`. The benchmark owns its task and grading logic.

## Choose a workflow

- **Sync** — Compare local Git revisions. Start with `sync --from "$START"` or resume with `sync`. File groups and literal term matches are leads. Review all relevant languages, including unclassified files. Inspect behavior before editing guidance, examples or tests. Regenerate the proposal after edits. Only after explicit adoption repeat with `--confirm "$REVIEW"`. Keep the source checkout read-only.
- **Learn** — Verify a report and run `learn --problem "$PROBLEM"` to find related coverage. Check for duplicates before adding a task. Reproduce the gap with a failing counterexample, a passing control and an independent regression check. Implement the lasting fix in the task, grader, tests or documentation. Rerun those checks. Keep feedback out of project configuration.
- **Evaluate** — Run `evaluate` offline first. Compare the same tasks with the same model, loading mode and grader. Separate public validation, hidden evaluation and device observations. Report denominators and incomplete attempts.
- **Improve** — Freeze diagnostic and holdout sets before changing guidance. Use `improve` to inspect routing, ambiguous instructions, implementation errors and grading limits. Disclose known outcomes. Never put benchmark answers in a Skill.
- **Create** — Identify the public API, reviewed source, runnable example and license at one revision. Use `create --input "$SELECTION"` to review the files and hashes. Verify redistribution rights and behavior against tests before approving generation. Check the generated links and exercise the example in a separate project. Report generation checks separately from model results.

Keep private implementation details, paths, credentials, hidden checks and traces out of model inputs and distributable files. Only send approved public inputs to an explicitly authorized provider. Report the exact revisions, evidence, changed files and unresolved limitations. The CLI does not edit developer Skills or benchmark tasks.
