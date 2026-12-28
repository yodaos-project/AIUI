# Repository configuration

[TeachKit walkthrough](../README.md) · [简体中文](../../../.teachkit/README.md#项目配置) · [AIUI configuration](../../../.teachkit/config.json)

Run TeachKit from a trusted project root with Node.js 26 and full Git history. The [CLI](../scripts/teachkit.mjs) reads `.teachkit/config.json` relative to the working directory. The project decides what to compare, which code to run and which public files to include.

## Files in .teachkit

| Shared file | Purpose in AIUI |
| --- | --- |
| [README.md](../../../.teachkit/README.md) | Maintainer instructions, commands and evidence limits in Chinese. |
| [config.json](../../../.teachkit/config.json) | Shared inputs for the five commands. |
| [learn.mjs](../../../.teachkit/learn.mjs) | Replays feedback against historical and current behavior. |
| [evaluate.mjs](../../../.teachkit/evaluate.mjs) | Runs the benchmark in separate workspaces and summarizes results. |
| [improve.mjs](../../../.teachkit/improve.mjs) | Tests guide selection and application with a fixed policy. |
| [tests.mjs](../../../.teachkit/tests.mjs) | Offline integration tests. Run `node --test .teachkit/tests.mjs`. |

Keep `.teachkit/state.json`, `.teachkit/state.json.lock` and `.teachkit/local/` out of version control. Only Sync records confirmed upstream progress. The lock is a temporary file used during confirmation. The CLI prints JSON to stdout. You can redirect reports to a local directory you create. TeachKit never scans `local/` for inputs.

## Configuration keys

| Key | What changing it affects |
| --- | --- |
| `baseline` | Full local project commit for the old Skill, project file comparisons and approved Create inputs. Learn can also reference it. Sync tracks the upstream revision separately. |
| `skill` | Project-relative directory of the developer Skill evaluated here, `skills/aiui-dev`. Changing it does not retarget explicit review paths or the audio probe. |
| `newSkillFiles` | Extra candidate paths relative to `skill`. Currently `[]`. The candidate uses working copies of the baseline files plus these entries. Unlisted additions are excluded. |
| `adapters` | Project-relative paths to trusted ES modules for `learn`, `evaluate` and `improve`. Sync and Create ship with TeachKit. |
| `sync` | Rules that map upstream changes to files for human review. |
| `feedback` | Reproduction cases, sources and historical revisions. |
| `design` | Task groups, target guide and test inputs for the AIUI design probe. |
| `create` | The generated Skill name, public input paths, Git blob IDs and README headings. |

## Sync

[Sync](../scripts/sync.mjs) reads a local upstream repository. Set `SOURCE` to that checkout, `ORIGIN` to its verified origin in `host/owner/project` form, and `START` and `TARGET` to local tags or commits. Run the first preview from the project root.

```sh
node skills/teachkit/scripts/teachkit.mjs sync --repo "$SOURCE" --identity "$ORIGIN" --from "$START" --to "$TARGET"
```

Each `sync.rules[]` entry has four fields. A case-sensitive substring match for any `terms[]` item on an added or removed line brings the rule into the proposal. `evidence` points to a public reference, `impact` explains what to review and `targets[]` lists files to inspect. All file paths here are relative to the project root. For example, a change mentioning `requestPageLayer` points reviewers to the WebXR reference, developer Skill, guide and tests. A hit can come from an example or test. The list does not imply that a file changed or that its behavior was verified.

Review the diff and any proposed edits, then regenerate the preview. Only after explicit approval, repeat with `--confirm "$REVIEW"` using the exact `review` digest. Sync records the source identity hash, confirmed commit and review digest in local state. Omit `--from` thereafter. Confirmation never changes `baseline` or edits a Skill.

## Learn

For each `feedback[]` entry, `key` is a stable string such as `"056"`. The CLI groups duplicate keys and collects distinct sources. Conflicting `probe` or `revision` values for one key fail. `revision` is either `"baseline"` or a full local commit ID. `gap` describes the missing check.

`source.kind` records provenance. The `empty` probe looks up `source.task`, while the `audio` probe runs local examples. `source.url` is a citation. Learn never downloads issue text. The adapter exports `reproduce(item, revision)` returning `{ reproduced, fixed, results }`. Check the scope of a fix, especially for [case 166](../../../.teachkit/README.md#learn), which reports the Skill separately.

## Evaluate

The adapter exports `evaluate(config, args)`. Both arms use the current task catalog and grader. Keep the task plan, model, grading version and loading mode fixed. Without `--tasks`, AIUI runs all 80 tasks. Choose `--mode inline` (default) or `--mode on-demand`. An incomplete pair has no comparison rate. Offline or subset runs cannot rank models.

The default provider is a local script that leaves tasks unedited. A live run requires explicit authorization, reviewed public inputs, `--provider`, a configured model and credentials. Keep private materials and hidden checks out of requests. Use `--model` and `--max-steps` to control a run. `--device` accepts separate observations bound to exact artifacts and never changes the hidden grade.

## Improve

The AIUI adapter exports `improve(config)` and directly imports its sibling `evaluate.mjs`. Replacing `adapters.evaluate` alone will not redirect Improve. `design.train` and `design.holdout` contain three-digit task prefixes for diagnosis (051–053) and regression checks (054–055). Prior outcomes are known. Set the split before making edits.

The script looks for a matching device name and guide link in the developer Skill entry. `design.guide` is the Skill-relative path it tries to read. Evaluate counts successful reads of that exact path. **Only tests use** `design.other` (the alternate guide path) and `design.aliases` (device names). They do not configure runtime routing. Run `node --test --test-name-pattern='a temporary Skill' .teachkit/tests.mjs` to see a successful selection in an isolated fixture.

## Create

[Create](../scripts/create.mjs) accepts a reviewed ES module with named exports. `create.name` must match the new output directory name outside the repository. `create.packageRoot` is project-relative. Each `create.files` role (`manifest`, `source`, `docs`) is a pair `[package-relative path, Git blob ID]`. The separate `create.license` pair uses a project-relative path. Check redistribution rights and verify each pin with `git rev-parse "$BASELINE:$FILE"` using the full project-relative file path.

`create.api` and `create.example` match exact level-two headings without the `## ` prefix, currently `API` and `Usage`. The generator checks documented method names against source text and extracts a fenced JavaScript example. A permission-restricted child receives the name, headings and three public texts on stdin in an empty environment and working directory. The parent adds the license. Run `node --test --test-name-pattern='create denies' .teachkit/tests.mjs` to check the generated example in a separate project with mock transport.

## Adapt TeachKit to another project

1. Copy `skills/teachkit/` as a unit. Create your own `.teachkit/config.json` at the target root, pin a reviewed project commit and choose the developer Skill.
2. For Sync or Create, replace AIUI's rules or package inputs with your own public evidence. A different SDK layout may need a separate extractor.
3. For Learn, Evaluate or Improve, point `adapters` at modules that implement your own probes and task runner. Return JSON-safe reports and set `passed: false` for incomplete runs. The AIUI modules depend on this repository's benchmark.
4. Test one positive and one negative example offline. Verify ignored local paths before collecting reports or confirming an upstream revision.
