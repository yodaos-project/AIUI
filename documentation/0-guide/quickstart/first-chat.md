# 对话式 AIUI

做一张天气卡片，让用户在对话中查看和刷新天气。示例用两组固定数据演示界面更新，不会定位或查询实时天气。

## 1. 先理解目标形态

用户问“杭州天气怎么样？”时，模型可以根据页面的 `description` 选择卡片，按 `schema.data` 传入城市名。浏览器预览可以验证卡片布局和按钮响应。要确认模型是否选中这张卡片，还需在实际对话中提问。

## 2. 创建一个基础项目

如果沿用[快速开始](./index.md)的项目，按 `Ctrl+C` 停止预览，留在 `my-agent` 目录，直接跳到第 3 步。想保留原来的首页，可以另建一个项目。

准备 Node.js 20 或更高版本、npm 和网络连接。本地预览无需眼镜或 Rokid 账号。在存放项目的目录中运行以下命令。已安装 AIX CLI 时可以跳过最后一行。

```bash
npm create @yodaos-pkg/aiui-agent@latest my-aiui-chat-agent
cd my-aiui-chat-agent
npm install -g @yodaos-pkg/aix-cli
```

## 3. 用 `.ink` 定义一个对话中的天气卡片

将 `pages/index/index.ink` 的全部内容替换为以下代码。脚手架已在 `app.json` 的 `pages` 中注册了 `pages/index/index`，无需新建目录。

```html
<script def>
{
  "navigationBarTitleText": "天气卡片",
  "description": "展示指定城市的示例天气，可在卡片中刷新示例数据。",
  "schema": {
    "data": {
      "type": "object",
      "properties": {
        "location": {
          "type": "string",
          "description": "城市名，例如杭州。"
        }
      }
    }
  }
}
</script>

<script setup>
export default {
  data: {
    city: '杭州',
    condition: '多云',
    temperature: 26
  },

  onLoad(query) {
    if (query.location) {
      this.setData({ city: query.location });
    }
  },

  refreshWeather() {
    this.setData({ condition: '小雨', temperature: 25 });
  }
};
</script>

<page>
  <view class="weather-card">
    <text class="title">{{ city }} · {{ condition }} · {{ temperature }}°C</text>
    <button class="action" bindtap="refreshWeather">刷新天气</button>
  </view>
</page>

<style>
.weather-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 20px;
}

.title {
  font-size: 20px;
  font-weight: 600;
}

.action {
  width: 120px;
}
</style>
```

## 4. 这个天气卡片是如何工作的？

在包含 `app.json` 的项目目录中检查并预览页面。

```bash
aix check .
aix preview .
```

打开终端打印的地址，选择 **Current** 查看卡片尺寸的预览。直接预览时没有传入 `location`，应显示 `杭州 · 多云 · 26°C`。点击「刷新天气」，`refreshWeather()` 调用 `setData()` 后，文字应变为 `杭州 · 小雨 · 25°C`。

按 `Ctrl+C` 停止预览。如果仍看到 `Hello AIUI!`，确认修改的是当前项目的首页，保存后重新运行 `aix preview .`，打开新地址。

## 5. 它和普通聊天有什么区别？

文字回复给出一次查询结果。卡片可以保留对话中提到的城市，方便用户刷新天气。页面打开时，`onLoad(query)` 读取可选参数 `query.location` 并更新 `city`。刷新按钮只更新天气和温度。

要单独验证传参，先按[命令行真机调试](../debug/cli_device_debug.md)在已授权 ADB 调试的眼镜上安装当前项目，再回到项目根目录运行以下命令。卡片应显示 `北京 · 多云 · 26°C`。这条命令直接打开页面，跳过了模型选择页面的过程。

```bash
aix launch-page . pages/index/index --card --params '{"location":"北京"}'
```

## 6. 适合从哪些场景开始？

行程确认、待办勾选和搜索结果筛选也适合放在卡片里。接入[远程数据](../../4-tutorials/data/load-remote-data.md)后，记得按实际能力更新[页面描述和参数](../../1-framework/open-agent-format/page-definition.md)。要让用户在独立页面里连续操作，可以试试[沉浸式 AIUI](./first-immersive.md)。
