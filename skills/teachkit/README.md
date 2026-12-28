# TeachKit

[简体中文](./README.zh-CN.md) · [Agent instructions](./SKILL.md) · [Configuration](./references/configuration.md)

A developer reports that a view stays blank after a refresh, yet the tests still pass. TeachKit helps maintainers reproduce missed errors and compare developer Skill revisions on the same tasks. Use code, public API contracts, tests, examples and verified feedback to keep guidance and benchmarks current across languages.

## Try it offline

From **this Skill directory**, run the included example with **Python 3.9+** and **Git**. It needs no project checkout, Node.js, package installation or model credentials.

```sh
python3 -B tests/test_portable.py -v -k test_init_python_all_workflows
```

Expect one test and `OK`. The [example](./tests/test_portable.py) creates a temporary Git project, generates its Python benchmark entry, checks two reports about refreshing a diagram, and compares two Skill revisions. The temporary project is removed afterwards.

| What Learn removes | Expected result | Meaning |
| --- | --- | --- |
| `refreshed` | `protected` | The project check catches this omission. |
| `diagram` | `gap` | The check still passes. This is the missed error. |

The test asserts both results. Its scripted comparisons provide no model ranking or device evidence.

## Connect your project

Copy the entire Skill directory into your project or keep it separately. From the **target Git root**, set `TK` to the [CLI](./scripts/teachkit.py). The example assumes you copied the directory to `skills/teachkit/`.

```sh
TK=skills/teachkit/scripts/teachkit.py
python3 "$TK" info
python3 "$TK" init --dry-run
```

`info` shows the selected Skills, benchmark entry, runtime and direct imports. For Learn, Evaluate or Improve, review the preview and run `python3 "$TK" init` to generate a missing entry. Existing entries are preserved. Check `bindings` and `missing` before running trusted project code. See [how detection works](./references/configuration.md#use-another-benchmark).

For a custom runner, give a coding agent the [TeachKit instructions](./SKILL.md) and ask it to connect the project's tests and grader, then verify a passing control and a failing counterexample offline.

## Choose a workflow

| Workflow | Purpose | Project benchmark |
| --- | --- | --- |
| [Sync](./references/configuration.md#sync) | Review upstream changes and affected guidance before confirming a revision. | Not needed |
| [Learn](./references/configuration.md#learn) | Locate related tasks and test a verified report. | Catalog and checks |
| [Evaluate](./references/configuration.md#evaluate) | Compare a baseline and working Skill on one task plan. | Runner and grader |
| [Improve](./references/configuration.md#improve) | Diagnose failures and check progress on separate held-out tasks. | Evaluation plus a project policy |
| [Create](./references/configuration.md#create) | Generate a standalone Skill from reviewed public evidence. | Not needed |

Use [project configuration](./references/configuration.md#what-to-keep) to select multiple Skill directories or declare a custom [benchmark entry](./references/configuration.md#project-entry). The CLI reports evidence. Maintainers or coding agents make the lasting changes to Skills, tasks, tests or documentation.
