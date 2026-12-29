# 沉浸式 AIUI

做一个独立的斗地主牌桌，试试在同一页查看手牌、请求提示和出牌。示例只更新状态文字，手牌和提示都是预设的，无需连接游戏服务器或调用模型。

沉浸式 AIUI 指智能体打开独立界面的方式。要把模型、文字和面板固定在空间里，参阅[空间模式（WebXR）](../../3-api/webxr.md)。

## 1. 先理解它和对话式 AIUI 的区别

[天气卡片](./first-chat.md)在当前对话中展示一次查询的结果。牌桌需要持续显示手牌和操作按钮，适合用独立页面。

### 区别 1：它不是页面 tool，而是直接调起整个 agent

打开智能体时，`app.json` 的 `entryPagePath` 指定默认页面。省略它时，默认打开 `pages` 中的第一项。可以在 [AGENTS.md](../../1-framework/open-agent-format/agents.md) 中描述智能体的用途，页面入口仍在 [app.json](../../1-framework/open-agent-format/app-json.md) 中配置。

### 区别 2：它是独立上下文，语音交互需要开发者自己实现

本例用按钮处理操作。如果希望用户说出“提示”后听到建议，可以在页面中接入[语音识别、语言模型和语音播报](../basic/ai/index.md)。

## 2. 创建一个基础项目

准备 Node.js 20 或更高版本、npm 和网络连接。本地预览无需眼镜或 Rokid 账号。新建项目可以保留之前的天气卡片。在存放项目的目录运行以下命令，已安装 AIX CLI 时跳过最后一行。

```bash
npm create @yodaos-pkg/aiui-agent@latest my-aiui-immersive-agent
cd my-aiui-immersive-agent
npm install -g @yodaos-pkg/aix-cli
```

确认 `app.json` 的 `pages` 第一项为 `pages/index/index`。沿用这个入口即可。

## 3. 用 `.ink` 先搭一个最小界面

将 `pages/index/index.ink` 的全部内容替换为以下代码。两张 7 的点数相同，因此用每张牌的 `id` 作为 `ink:key`。

```html
<script def>
{
  "navigationBarTitleText": "斗地主"
}
</script>

<script setup>
export default {
  data: {
    statusText: '等待用户操作',
    handCards: ['3', '4', '5', '7', '7', '9', '10', 'J', 'Q']
      .map((rank, id) => ({ id, rank }))
  },

  playCards() {
    this.setData({
      statusText: '已出一对 7'
    });
  },

  passTurn() {
    this.setData({
      statusText: '本轮不要'
    });
  },

  askAgentTip() {
    this.setData({
      statusText: '建议出一对 7'
    });
  }
};
</script>

<page>
  <view class="table">
    <view class="desk-area">
      <text class="section-title">牌桌区域</text>
      <text class="desk-cards">上家出牌：6 6</text>
    </view>

    <view class="status-area">
      <text class="status-text">{{ statusText }}</text>
    </view>

    <view class="hand-area">
      <text class="section-title">你的手牌</text>
      <view class="cards">
        <text
          class="card"
          ink:for="{{ handCards }}"
          ink:key="id"
        >
          {{ item.rank }}
        </text>
      </view>
    </view>

    <view class="action-area">
      <button bindtap="playCards">出牌</button>
      <button bindtap="passTurn">不要</button>
      <button bindtap="askAgentTip">提示</button>
    </view>
  </view>
</page>

<style>
.table {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
}

.desk-area,
.status-area,
.hand-area,
.action-area {
  padding: 8px;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.05);
}

.section-title {
  font-size: 16px;
  font-weight: 600;
}

.desk-cards,
.status-text {
  display: block;
  margin-top: 4px;
  font-size: 14px;
}

.cards {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 8px;
}

.card {
  width: 36px;
  height: 48px;
  text-align: center;
  line-height: 48px;
  border-radius: 8px;
  border: 1px solid currentColor;
}

.action-area {
  display: flex;
  flex-direction: row;
  gap: 12px;
  justify-content: center;
}

button {
  width: 112px;
}
</style>
```

## 4. 这个界面是如何工作的？

在包含 `app.json` 的项目目录中运行以下命令。

```bash
aix check .
aix preview .
```

打开终端打印的地址，使用 **Blank** 全屏预览。确认能看到九张手牌和三个按钮。依次点击「提示」「出牌」「不要」，检查 `statusText` 是否依次变为「建议出一对 7」「已出一对 7」「本轮不要」。

如果能看到牌桌但按钮没有反应，检查每个 `bindtap` 的值是否与 `<script setup>` 中的方法名一致。按 `Ctrl+C` 停止预览，保存修改后重新运行 `aix preview .`。

## 5. 适合从哪些场景开始？

任务面板、设备控制和分步操作也适合用独立页面。下一步可以[在页面间导航](../../4-tutorials/interface/navigate-between-pages.md)，或[在眼镜上测试](../debug/cli_device_debug.md)实际显示和操作。
