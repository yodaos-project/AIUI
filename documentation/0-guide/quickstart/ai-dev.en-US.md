# Developing with AI

Use `aiui-dev` to give your coding assistant the project structure, components, and APIs it needs to build AIUI pages. Try it by turning the home page from [Quick Start](./index.en-US.md) into a counter.

## Install the Skill

You need Git and a coding assistant that supports skills. Skills CLI 1.13.0 requires Node.js 22.20.0 or later. Check your version with `node -v`. In the folder containing `app.json`, run the following commands and select your assistant when prompted.

```bash
npx skills add https://github.com/yodaos-project/AIUI/tree/main/skills/aiui-dev --project
npx skills list --project
```

Check that `aiui-dev` appears in the project’s skill list. If it’s missing, check that you ran both commands in the same project directory. In [AIUI Studio](./quickstart.en-US.md), sign in with a Rokid account and enable the built-in skill in AIUI CODING.

## Features and Usage

Open your assistant in the project and specify the file, interaction, and expected result. Try this prompt.

> Use `aiui-dev` to turn `pages/index/index.ink` into a counter starting at 0. Keep the page title. Add two buttons. Increase adds 1 and Decrease subtracts 1. Update the displayed count after each click.

Review the changes and run `aix check .`, then `aix preview .` in the project root. Open the printed URL. Click **Increase** and **Decrease** to verify that the count goes from 0 to 1 and back to 0. If it stays at 0, compare the `bindtap` bindings and `setData()` calls with the [interactive counter](../../4-tutorials/interface/build-interactive-counter.en-US.md). Stop the preview with `Ctrl+C`.

### Core Capabilities

- Find a Page, Widget, or Agent Worker using the paths in `app.json`.
- Write page configuration, data bindings, event handlers, and layout in an `.ink` file.
- Look up components, Web APIs, compatible `wx.*` APIs, and design guidelines for monochrome and full-color glasses.

### Install into a Coding Agent

The `--project` flag installs the skill in the current project. See the [Skills CLI](https://github.com/vercel-labs/skills) for other installation options and supported assistants. For device debugging, package optimization, or cloud integration, [choose a skill by task](../../7-tools/skills.en-US.md).
