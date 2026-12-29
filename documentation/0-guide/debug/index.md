# 调试

先在浏览器中检查页面和交互，再到眼镜上验证设备输入、显示效果和性能。

如果手头有本地项目，准备 Node.js 20 或更高版本和 npm，安装 [AIX CLI](../../7-tools/cli.md)。在包含 `app.json` 的目录运行以下命令，无需眼镜或 Rokid 账号。

```bash
aix check .
aix preview .
```

如果检查提示缺少页面，核对 `app.json` 中的路径和实际文件。例如，`pages/index/index` 可以对应 `pages/index/index.ink`。打开预览命令打印的地址，试一次主要操作。按 `Ctrl+C` 停止预览。

| 想验证什么 | 需要准备什么 |
| --- | --- |
| [在 Studio 中预览项目](./web_debug.md) | Rokid 账号和浏览器。操作失败时查看控制台和网络日志。 |
| [在眼镜上测试 Studio 构建的版本](./real_device_debug.md) | 已连接 Rokid AI App 的眼镜。先在 Studio 保存版本，再更新眼镜资源包。 |
| [把本地项目安装到眼镜](./cli_device_debug.md) | ADB 和已授权调试的眼镜。确认 `adb devices` 中的设备状态为 `device`。 |
