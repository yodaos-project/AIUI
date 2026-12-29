# AIUI

**Build interactive agents for Rokid Glasses with JavaScript.**

[简体中文](./README.zh-CN.md) · [Quick start](#start-building) · [Examples](#examples) · [Benchmark results](#aiui-coding-benchmark) · [TeachKit](#teachkit) · [Documentation](./documentation/) · [Samples](./samples/) · [Awesome AIUI](https://github.com/yodaos-project/awesome-aiui)

| Single-green | Full color |
| --- | --- |
| ![Single-green concept image of the pixel monkey 豆豆 with glasses, a butterfly, and a banana](./documentation/image/readme/single-green.png) | ![Full-color concept image of sunset mountain navigation with a right turn to 观景台](./documentation/image/readme/full-color.png) |

These first-screen images are interface concept drafts for the two glasses display modes.

## Start building

With Node.js 20 or later and npm, run these commands in the directory where you keep your projects.

```bash
npm create @yodaos-pkg/aiui-agent@latest my-agent
cd my-agent
npm install -g @yodaos-pkg/aix-cli
aix preview .
```

Open the URL printed in the terminal. Click **点击我** to see `Hello AIUI!` briefly change to `你好，世界！`. Press `Ctrl+C` to stop the preview. To customize the greeting, edit `pages/index/index.ink` and run `aix preview .` again.

[Quick start guide](./documentation/0-guide/quickstart/index.en-US.md) · [Build in AIUI Studio](./documentation/0-guide/quickstart/quickstart.en-US.md) · [Build an interactive counter](./documentation/4-tutorials/interface/build-interactive-counter.en-US.md)

## Examples

- **Weather card in a conversation.** After a weather question, AIUI can [show a weather card in the conversation](./documentation/0-guide/quickstart/first-chat.en-US.md). The user reads the card and taps it without leaving the chat.
- **Realtime voice.** The [realtime voice sample](./samples/realtime-voice-intelligence/) keeps listening while you talk, transcribes each utterance, and shows explanations, references, and suggestions.
- **NES emulator.** The [WebAssembly NES emulator](./samples/nes/) starts from a game library, then runs a built-in cartridge on the glasses or in preview.

You can also open an [immersive page](./documentation/0-guide/quickstart/first-immersive.en-US.md) for a multi-step task.

## Develop with an AI coding assistant

From your project directory, install the skills you need for [development](./skills/aiui-dev/SKILL.md), [debugging](./skills/aiui-debug/SKILL.md), or [package size optimization](./skills/aiui-optimize/SKILL.md).

```bash
npx skills add https://github.com/yodaos-project/AIUI/tree/main/skills/aiui-dev
npx skills add https://github.com/yodaos-project/AIUI/tree/main/skills/aiui-debug
npx skills add https://github.com/yodaos-project/AIUI/tree/main/skills/aiui-optimize
```

Try the [counter task](./bench/tasks/create/002-create-counter/) in your starter project with this prompt.

> Turn the home page into a counter. Start at zero. Add an Increment button and a Reset button. Show the current count after each tap.

For cloud features, use [`aiui-cloud-apis`](./skills/aiui-cloud-apis/SKILL.md) to call APIs from your agent and [`aiui-cloud-integration`](./skills/aiui-cloud-integration/SKILL.md) for server-side messaging and notifications.

## AIUI Coding Benchmark

The benchmark tests how well coding agents create, modify, fix, and migrate AIUI projects while following platform and design guidelines.

**Results for December 7, 2026** · Five models each attempted the same 80 tasks with access to the [`aiui-dev` skill](./skills/aiui-dev/SKILL.md).

<picture>
  <source media="(max-width: 680px) and (prefers-color-scheme: dark)" srcset="./documentation/image/readme/coding-benchmark-mobile.en-US.svg#dark">
  <source media="(max-width: 680px)" srcset="./documentation/image/readme/coding-benchmark-mobile.en-US.svg">
  <source media="(prefers-color-scheme: dark)" srcset="./documentation/image/readme/coding-benchmark.en-US.svg#dark">
  <img src="./documentation/image/readme/coding-benchmark.en-US.svg" width="100%" alt="Overall and per-category pass rates for five models. GPT-6.1 Sol led with 73/80 (91.25%). Full results are in the expandable tables below.">
</picture>

<details>
<summary>View results as tables</summary>

| Model | Tasks resolved | Pass rate |
| --- | ---: | ---: |
| **GPT-6.1 Sol** | **73/80** | **91.25%** |
| GPT-6.1 Terra | 72/80 | 90.00% |
| GPT-6 Luna | 71/80 | 88.75% |
| DeepSeek Flash | 69/80 | 86.25% |
| DeepSeek V4 Flash | 65/80 | 81.25% |

| Task category | GPT-6.1 Sol | GPT-6.1 Terra | GPT-6 Luna | DeepSeek Flash | DeepSeek V4 Flash |
| --- | ---: | ---: | ---: | ---: | ---: |
| Feature creation | 94.74% (18/19) | **100.00% (19/19)** | **100.00% (19/19)** | 89.47% (17/19) | 89.47% (17/19) |
| Feature modification | **100.00% (21/21)** | 95.24% (20/21) | 90.48% (19/21) | 90.48% (19/21) | 85.71% (18/21) |
| Bug fixes | **100.00% (22/22)** | 95.45% (21/22) | 95.45% (21/22) | 95.45% (21/22) | 86.36% (19/22) |
| Project migration | 85.71% (6/7) | **100.00% (7/7)** | **100.00% (7/7)** | **100.00% (7/7)** | **100.00% (7/7)** |
| Platform constraints | **100.00% (4/4)** | **100.00% (4/4)** | 75.00% (3/4) | **100.00% (4/4)** | 75.00% (3/4) |
| Design guidelines | **28.57% (2/7)** | 14.29% (1/7) | **28.57% (2/7)** | 14.29% (1/7) | 14.29% (1/7) |

</details>

GPT-6.1 Sol passed all 21 feature modification tasks and all 22 bug-fix tasks. [Design tasks](./bench/tasks/design/) had the lowest pass rate, with 7 passes in 35 attempts across the five models.

The grader checks source files, configuration, and selected interactions. A solution must pass every required and regression check without violating any constraints. Rendering and interaction on glasses still need device testing.

[Live leaderboard](https://open.rokid.com/aiui/dashboard/coding/?lang=en-US) · [Per-task results](https://open.rokid.com/aiui/dashboard/coding/runs/52dd8eb0-d5af-4d1d-9707-c6e52aa5cd91?lang=en-US) · [Run the benchmark locally](./bench/README.md#run-locally)

### TeachKit

Keep developer Skills and benchmarks in sync with your codebase. [Try TeachKit on its own](./skills/teachkit/README.md) with Python and Git, or [replay AIUI task 056 offline](./bench/README.md#teachkit) to see why a filter passed even after its empty-result message disappeared.

## Explore

| Resource | Where to start |
| --- | --- |
| [Documentation](./documentation/) | [Project structure](./documentation/0-guide/structure.en-US.md), [components](./documentation/2-components/), [APIs](./documentation/3-api/), and [tutorials](./documentation/4-tutorials/). |
| [API stability index](./documentation/3-api/stability.en-US.md) | Learn how members inherit a module’s stability level and when an exception applies. |
| [Samples](./samples/) | [Capabilities showcase](./samples/capabilities/), [gyroscope](./samples/gyroscope-test/), [device info](./samples/navigator-info/), [scanner](./samples/scanner/), [text-to-speech](./samples/tts/), [realtime voice](./samples/realtime-voice-intelligence/), and [WebAssembly NES emulator](./samples/nes/). |
| [Design system](./design/) | Compare the [monochrome](./design/monochrome/preview-green.html) and [full-color](./design/fullcolor/preview-color.html) previews. |
| [Project scaffolding](./packages/create-aiui-agent/) | Explore the [starter template](./packages/create-aiui-agent/template/) used by `npm create`. |
| [Cloud integration](./packages/cloud-integration/) | [Send and receive real-time messages](./documentation/5-cloud/messaging.en-US.md#real-time-messaging), [store temporary messages](./documentation/5-cloud/messaging.en-US.md#temporary-message-storage), and notify Glasses users from Node.js. |
| [Coding skills](./skills/) | Find instructions and references for your AI coding assistant. |
| [Benchmark](./bench/README.md) | Browse the [task catalog](./bench/README.md#current-tasks), grade a solution, or compare models. |

## Help and feedback

[Report a bug](https://github.com/yodaos-project/AIUI/issues/new?template=bug_report.yml) · [Request a feature](https://github.com/yodaos-project/AIUI/issues/new?template=feature_request.yml) · [Explore the ecosystem](https://github.com/yodaos-project/awesome-aiui)

Licensed under Apache 2.0.
