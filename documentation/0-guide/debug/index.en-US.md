# Debugging

Start with the page in your browser. Use glasses to verify device input, display quality, and performance.

If you have a local project, install the [AIX CLI](../../7-tools/cli.en-US.md) with Node.js 20 or later and npm. Run these commands in the folder containing `app.json`. You can do this without glasses or a Rokid account.

```bash
aix check .
aix preview .
```

If the check reports a missing page, compare the path in `app.json` with the actual file. For example, `pages/index/index` can point to `pages/index/index.ink`. Open the URL printed by the preview and try the main interaction. Stop the preview with `Ctrl+C`.

| What you want to test | What you need |
| --- | --- |
| [Preview a project in Studio](./web_debug.en-US.md) | A Rokid account and a browser. Check the console and network log if an action fails. |
| [Test a Studio build on glasses](./real_device_debug.en-US.md) | Glasses connected to the Hi Rokid app. Save the build in Studio before updating the resources. |
| [Install a local build on glasses](./cli_device_debug.en-US.md) | ADB and glasses authorized for debugging. Check that `adb devices` lists the glasses as `device`. |
