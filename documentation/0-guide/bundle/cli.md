# AIX-CLI 工具

用 `aix` 打包项目，并检查包内有哪些文件。

有关安装要求及完整的命令和选项，请参阅[命令行参考](../../7-tools/cli.md)。

## 安装

使用 Node.js 20 或更高版本，通过 npm 安装已发布的命令行工具。

```bash
npm install -g @yodaos-pkg/aix-cli
```

## 核心命令

### 1. 打包 (Pack)

以[快速开始](../quickstart/index.md)中的 `my-agent` 为例，在它的**上一级目录**运行以下命令。如果仍在项目中，先按 `Ctrl+C` 停止预览，再运行 `cd ..`。

```bash
aix check ./my-agent && aix pack ./my-agent -o my-agent.aix
```

如果检查报错，按提示修正源码后再打包。`-o` 把 `my-agent.aix` 写入当前目录，和源码目录并列。要额外压缩图片和 JSON，可在打包命令后加 `--optimize`，或用 `-O --opt-level 3` 指定优化等级（1 至 3）。

### 2. 查看内容 (List)

在同一目录查看包内文件和大小，再预览刚生成的包。

```bash
aix list ./my-agent.aix
aix preview ./my-agent.aix
```

确认列表中有 `app.json`、`pages/index/index.ink` 和 `VERSION`。`aix ls` 是 `aix list` 的简写。打开终端打印的地址，确认首页和按钮与源码预览一致。按 `Ctrl+C` 停止预览。

## 忽略文件 (.aixignore)

要[排除本地文件](../../4-tutorials/delivery/exclude-files-from-an-aix.md)，在 `my-agent/.aixignore` 中添加类似 `.gitignore` 的规则，再次打包并运行 `aix list ./my-agent.aix` 确认文件已排除。
