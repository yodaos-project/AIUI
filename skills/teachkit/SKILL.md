---
name: teachkit
description: Maintain a developer Skill from reviewed JS or TS SDK changes and reproducible feedback. Use for version sync, regression design, paired benchmark runs, guide improvements, or isolated Skill creation in a configured repository.
---

# TeachKit

Work at the target repository root. Read its `.teachkit/config.json` and local operating notes. Use Node.js 26 or later and Git. Run `node <skill-directory>/scripts/teachkit.mjs <command>`. The project owns its adapters, source allowlist and baseline. [Configuration](./references/configuration.md) describes the integration points.

Keep the source checkout read-only. Keep private code, traces, local paths, credentials and grading material out of model inputs and distributable artifacts. Only send approved public inputs to an explicitly authorized provider. Keep output local.

## Choose a workflow

- **Sync** — Run `sync --repo "$SOURCE" --identity "$ORIGIN" --from "$START" --to "$TARGET"` for a first comparison. Omit `--from` once a revision is confirmed. Verify changed behavior against release documentation and tests. Edit the affected Skill, links, examples and regressions. Repeat the comparison and present the exact proposal. Only after explicit adoption, repeat with `--confirm "$REVIEW"` using that proposal's digest.
- **Learn** — Check the original report, pin a public reproduction and group duplicates by behavior. Distinguish an internal reproduction from an external issue. Register the probe in the project, strengthen the task or add a regression, then run `learn --case "$KEY"`. Require a failing counterexample and a passing control after the fix.
- **Evaluate** — Start with `evaluate` offline. Hold the task plan, model, scoring version and Skill loading mode constant. Review the denominator, public validation, hidden outcomes, unknowns and device evidence separately. Exclude incomplete pairs from comparisons.
- **Improve** — Freeze the diagnostic and holdout sets before editing. Use `improve` to compare retrieval and execution separately. Inspect guide ambiguity, implementation deviations and grader limitations. Never transcribe answers into the Skill. Disclose prior knowledge and distinguish scripted probes from model results.
- **Create** — Review and pin only distributable package metadata, SDK source, API reference, usage example and license. Use `create --out "$DESTINATION"` with a new external directory. Inspect its links, then copy the Skill to a clean consumer project and run the example with local substitutes. Record generation checks apart from inference scores.

Report the revisions, changed files, commands, observed effects and remaining uncertainty. Never advance a version on a dry run.
