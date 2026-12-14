# AIUI

**Build interactive agents for display-equipped AI glasses.**

AIUI brings together documentation, a starter project, design guidance, examples, and developer skills for building agents on Rokid Glasses.

[简体中文](./README.zh-CN.md) · [Quick start](./documentation/0-guide/quickstart/index.en-US.md) · [Benchmark](./bench/README.md) · [Documentation](./documentation/) · [Examples](./samples/) · [Awesome AIUI](https://github.com/yodaos-project/awesome-aiui)

## Start building

With Node.js 20 or later and npm, run this in the directory where you want to create the project.

```bash
npm create @yodaos-pkg/aiui-agent@latest my-agent
```

The command creates the `my-agent` directory with a home page at `pages/index/index.ink`. Follow the [quick start](./documentation/0-guide/quickstart/index.en-US.md) to preview your first page and add an interaction.

## AIUI Coding Benchmark

The [AIUI Coding Benchmark](./bench/README.md) measures how well an AI coding agent can **create, modify, fix, and migrate AIUI projects and align them with design specifications**. Its 80 tasks cover page state and events, Widgets, Workers, geolocation, media library, storage, overlays, voice events, migration, platform boundaries, design selection, multi-stage user flows, asynchronous races, lifecycle cleanup, recovery paths, and multi-file regressions. It also works as a regression suite for the [`aiui-dev` skill](./skills/aiui-dev/SKILL.md).

Each task provides a description and a starting workspace. The grader checks the resulting source, manifest, and selected handler behavior: a task counts as **resolved** only when all required and regression checks pass with no constraint violations. The headline score is resolved tasks divided by graded tasks. The benchmark does not verify rendering or behavior on real glasses.

With Node.js 20 or later, explore the task catalog from the repository root without installing dependencies:

```bash
npm run bench:test
npm run --silent bench -- list
npm run --silent bench -- inspect 002-create-counter
```

See the [benchmark guide](./bench/README.md) to prepare a workspace, grade an agent's output, run the full suite, and compare model results.

## Explore

| Resource | What it offers |
| --- | --- |
| [Documentation](./documentation/) | Guides, components, APIs, tutorials, tools, and release notes in English and Chinese. |
| [Samples](./samples/) | Runnable UI, device API, games, audio, scanner, and Bluetooth projects. |
| [Design system](./design/) | Monochrome display guidance and a [green display preview](./design/monochrome/preview-green.html). |
| [Developer skill](./skills/aiui-dev/SKILL.md) | AI coding guidance for Ink, components, APIs, and project structure. |
| [Cloud integration](./packages/cloud-integration/) | A Node.js package for third-party agents and Rokid Glasses notifications. |
| [Coding benchmark](./bench/README.md) | 80 tasks, grading tools, and workflows for evaluating AIUI coding agents. |

Start with the [capabilities showcase](./samples/capabilities/), or explore focused [gyroscope](./samples/gyroscope-test/), [device info](./samples/navigator-info/), [scanner](./samples/scanner/), [text-to-speech](./samples/tts/), [realtime voice intelligence](./samples/realtime-voice-intelligence/), and [WebAssembly NES emulator](./samples/nes/) examples.

## Develop with an AI coding assistant

```bash
npx skills add https://github.com/yodaos-project/AIUI/tree/main/skills/aiui-dev
npx skills add https://github.com/yodaos-project/AIUI/tree/main/skills/aiui-debug
npx skills add https://github.com/yodaos-project/AIUI/tree/main/skills/aiui-optimize
```

The [debugging skill](./skills/aiui-debug/SKILL.md) checks AIX packages, investigates voice launch failures, and diagnoses runtime issues from logs, source, and device evidence. The [optimization skill](./skills/aiui-optimize/SKILL.md) audits and reduces AIUI package size; the [cloud integration skill](./skills/aiui-cloud-integration/SKILL.md) covers notification workflows; the [cloud APIs skill](./skills/aiui-cloud-apis/SKILL.md) covers cloud API usage.

## Repository map

| Directory | Purpose |
| --- | --- |
| [`documentation/`](./documentation/) | Product and developer documentation |
| [`samples/`](./samples/) | Runnable example agents |
| [`design/`](./design/) | Display design guidance |
| [`packages/create-aiui-agent/`](./packages/create-aiui-agent/) | Project scaffolding CLI |
| [`packages/cloud-integration/`](./packages/cloud-integration/) | Server-side cloud integration |
| [`skills/`](./skills/) | AI coding instructions and references |
| [`bench/`](./bench/) | AIUI coding benchmark |

## Help and feedback

[Report a bug](https://github.com/yodaos-project/AIUI/issues/new?template=bug_report.yml) · [Request a feature](https://github.com/yodaos-project/AIUI/issues/new?template=feature_request.yml) · [Explore the ecosystem](https://github.com/yodaos-project/awesome-aiui)

Licensed under Apache 2.0.
