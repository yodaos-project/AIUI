# 快速开始

用 Node.js 20 或更高版本、npm 和联网的电脑，在浏览器里预览并修改第一个页面。本地预览无需眼镜或 Rokid 账号。使用 [AIUI Studio](./quickstart.md) 则需要登录 Rokid 账号。

## 创建并预览第一个智能体

在存放项目的目录打开终端。如果 `my-agent` 已存在，请另取一个名称，并在后续步骤中使用新名称。脚手架可能会提示运行 `npm start`，但模板没有 `start` 脚本。按下面的命令用 AIX CLI 启动预览。

```bash
npm create @yodaos-pkg/aiui-agent@latest my-agent
cd my-agent
npm install -g @yodaos-pkg/aix-cli
aix preview .
```

保持终端运行，打开它打印的地址。等到出现 **Preview ready**，点击「点击我」。问候语会从 `Hello AIUI!` 变为 `你好，世界！`，一秒后恢复。

按 `Ctrl+C` 停止预览。在 `pages/index/index.ink` 里把两处 `Hello AIUI!` 都改为 `Hello Rokid!`。第一处设置初始文字，第二处在点击后恢复文字。保存后，在 `my-agent` 目录重新运行 `aix preview .`。打开新地址，点击按钮，确认文字会恢复为 `Hello Rokid!`。

如果打开了其他页面，先停止预览，再到包含 `app.json` 的目录运行 [`aix check .`](../../7-tools/cli.md#aix-check-input_dir)。新项目的 `pages` 第一项应为 `pages/index/index`，不带 `.ink` 扩展名。如果预览一直停在加载状态，检查浏览器能否访问 `cdn.jsdelivr.net` 下载运行时。

## 运行仓库中的设备信息示例

要试试一个完整项目，先按 `Ctrl+C` 停止预览。下载 [AIUI 仓库](https://github.com/yodaos-project/AIUI)后，在包含 `samples/` 的仓库根目录打开终端。脚手架创建的 `my-agent` 中没有这个目录。

```bash
aix check ./samples/navigator-info
aix preview ./samples/navigator-info
```

打开新地址，观察页面顶部的倒计时。读取时间应每隔 5 秒更新一次。预览中电池等字段可能显示为不可用，实际读数需[在眼镜上验证](../debug/index.md)。按 `Ctrl+C` 停止预览。

## 下一步

- 回到 `my-agent` 目录，[构建交互计数器](../../4-tutorials/interface/build-interactive-counter.md)，练习更新页面数据。
- [使用 AIUI Studio 在眼镜上调试](../debug/real_device_debug.md)，或[通过命令行安装 AIX 包](../../4-tutorials/delivery/install-an-aix-on-glasses.md)。
- [打包并发布智能体](../bundle/index.md)。
- 选择交互方式。从[对话中的卡片](./first-chat.md)或[沉浸式页面](./first-immersive.md)入手。
- 了解 [AIUI 能做什么](./intro.md)以及 [AIUI 项目的组织方式](../structure.md)。
