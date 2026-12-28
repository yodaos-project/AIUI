# Repository configuration

Keep this Skill separate from the developer Skill it maintains. Copy the directory as a unit. Run from a trusted project root with a complete local Git history. The project supplies `.teachkit/config.json`.

| Key | Contract |
| --- | --- |
| `baseline` | Full reviewed local Git commit used for public inputs and comparisons. |
| `sync.rules[]` | Public `terms` to count on changed lines, a public `evidence` file, an `impact` note, and project-relative `targets`. |
| `feedback[]` | Stable behavior `key`, `source` with provenance, `revision` (commit or `baseline`), `probe` and `gap`. Multiple reports can share a probe. |
| `adapters` | Trusted project-relative ES modules for `learn`, `evaluate` and `improve`. Only the selected adapter is imported. |
| `create` | Skill `name`, public `packageRoot`, `files` mapping `manifest`, `source`, `docs` to relative path and Git blob ID pairs, a root-relative `license` pair, and `api` and `example` level-two heading names. |

The Learn adapter exports `reproduce(item, revision)` returning `{ reproduced, fixed, results }`. The Evaluate and Improve adapters export `evaluate(config, args)` and `improve(config, args)`. Return JSON-safe reports and set `passed: false` for an incomplete run. The CLI accepts `--tasks`, `--mode`, `--provider`, `--model`, `--max-steps` and `--device` for evaluation.

Sync compares Git objects and classifies changed files by name. Supply the normalized origin as `host/owner/project`. Counts reflect changed lines, including tests and examples. Review them locally before making a behavioral claim. The proposal binds the revision pair and reviewed files. Ignore `.teachkit/state.json` and its temporary `.lock` in version control. Only confirmed revisions belong there.

Create supports an ES module with named exports, documented methods and a fenced JavaScript example importing the package. Verify redistribution rights before pinning the exact blobs with `git rev-parse "$BASELINE:$FILE"`. The child reads a JSON message on stdin with an empty environment and working directory. Node permissions deny filesystem, worker, child-process and network access. It reads source as text and never loads the package. Use a separate adapter or reviewed input extraction for other SDK layouts.
