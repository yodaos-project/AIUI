# AIX-CLI Tool

Use `aix` to package a project and check which files the package contains.

See the [CLI reference](../../7-tools/cli.en-US.md) for installation requirements and the full list of commands and options.

## Installation

To install the published CLI, use npm with Node.js 20 or later.

```bash
npm install -g @yodaos-pkg/aix-cli
```

## Core Commands

### 1. Pack

Use `my-agent` from [Quick Start](../quickstart/index.en-US.md). Run the commands from its **parent directory**. If you’re still in the project, stop the preview with `Ctrl+C` and run `cd ..`.

```bash
aix check ./my-agent && aix pack ./my-agent -o my-agent.aix
```

If the check reports errors, fix the source before packaging. `-o` writes `my-agent.aix` alongside the source directory. To optimize images and JSON, append `--optimize` to the pack command or use `-O --opt-level 3` to specify a level from 1 to 3.

### 2. List Contents

From the same directory, list the files and their sizes, then preview the package you just created.

```bash
aix list ./my-agent.aix
aix preview ./my-agent.aix
```

Look for `app.json`, `pages/index/index.ink`, and `VERSION` in the list. You can abbreviate `aix list` as `aix ls`. Open the URL printed in the terminal and check that the home page and button work as they did in the source preview. Press `Ctrl+C` to stop the preview.

## Ignore Files (.aixignore)

To [exclude local files](../../4-tutorials/delivery/exclude-files-from-an-aix.en-US.md), add rules similar to `.gitignore` patterns in `my-agent/.aixignore`. Repack and run `aix list ./my-agent.aix` to check that the files are absent.
