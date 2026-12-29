# Quick Start

Build and test a page in your browser with Node.js 20 or later, npm, and an internet connection. You can preview it locally without glasses or a Rokid account. [AIUI Studio](./quickstart.en-US.md) requires a Rokid account.

## Build and Preview Your First Agent

Open a terminal where you keep your projects. If `my-agent` already exists, choose a new name and use it throughout this guide. The scaffold may suggest `npm start`, but the template has no `start` script. Use the AIX CLI to preview it.

```bash
npm create @yodaos-pkg/aiui-agent@latest my-agent
cd my-agent
npm install -g @yodaos-pkg/aix-cli
aix preview .
```

Leave the terminal running. Open the URL it prints and wait for **Preview ready**. Click **点击我** (“Click me”). The greeting changes from `Hello AIUI!` to `你好，世界！` for one second, then changes back.

Press `Ctrl+C` to stop the preview. In `pages/index/index.ink`, replace both occurrences of `Hello AIUI!` with `Hello Rokid!`. The first sets the initial greeting and the second restores it after a click. Save the file and run `aix preview .` again from `my-agent`. Open the new URL, click the button, and check that `Hello Rokid!` returns.

If you see a different page, stop the preview and run [`aix check .`](../../7-tools/cli.en-US.md#aix-check-input_dir) in the folder containing `app.json`. In a new project, the first entry in `pages` should be `pages/index/index`, without the `.ink` extension. If the preview stalls while loading, check that your browser can reach `cdn.jsdelivr.net` to download the runtime.

## Run the device information sample

To try a complete project, stop the preview with `Ctrl+C` and download the [AIUI repository](https://github.com/yodaos-project/AIUI). Open a terminal at the repository root, where you can see the `samples/` directory. The scaffold does not include these samples in `my-agent`.

```bash
aix check ./samples/navigator-info
aix preview ./samples/navigator-info
```

Open the new URL and watch the countdown at the top. The timestamp should update every five seconds. Some values, such as battery level, may be unavailable in the preview. [Test on glasses](../debug/index.en-US.md) to check actual readings. Press `Ctrl+C` to stop the preview.

## Next Steps

- Return to `my-agent` and [build an interactive counter](../../4-tutorials/interface/build-interactive-counter.en-US.md) to practice updating page state.
- [Test on glasses with AIUI Studio](../debug/real_device_debug.en-US.md) or [install an AIX package with the CLI](../../4-tutorials/delivery/install-an-aix-on-glasses.en-US.md).
- [Package and publish your agent](../bundle/index.en-US.md).
- Choose an interaction model. Start with [a card in a conversation](./first-chat.en-US.md) or [an immersive page](./first-immersive.en-US.md).
- Learn [what AIUI provides](./intro.en-US.md) and [how an AIUI project is organized](../structure.en-US.md).
