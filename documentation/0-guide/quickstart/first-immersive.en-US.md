# Immersive AIUI

Build a standalone card table for Dou Dizhu. You can inspect your hand, request a hint, and play a pair on the same page. This example updates the status text using a fixed hand and hint. It requires no game server or model.

Immersive AIUI describes how an agent opens a standalone interface. To anchor models, text, or panels in space, see [spatial mode (WebXR)](../../3-api/webxr.en-US.md).

## 1. First Understand How It Differs from Conversational AIUI

The [weather card](./first-chat.en-US.md) shows a result within a conversation. A card table works well on a standalone page because the hand and controls stay visible across turns.

### Difference 1: It Is Not a Page Tool, but the Entire Agent Is Invoked Directly

When the agent opens, `entryPagePath` in `app.json` selects the default page. If omitted, the first entry in `pages` is the default. Describe the agent’s purpose in [AGENTS.md](../../1-framework/open-agent-format/agents.en-US.md) and configure its entry page in [app.json](../../1-framework/open-agent-format/app-json.en-US.md).

### Difference 2: It Has an Independent Context, and Voice Interaction Must Be Implemented by the Developer

This example uses buttons. To let players ask for a hint aloud and hear a suggestion, add [speech recognition, a language model, and speech synthesis](../basic/ai/index.en-US.md) to the page.

## 2. Create a Basic Project

You need Node.js 20 or later, npm, and an internet connection. Local preview requires no glasses or Rokid account. Use a new project to keep your weather card intact. Run these commands from the directory where you keep your projects. Skip the last line if you already have the AIX CLI.

```bash
npm create @yodaos-pkg/aiui-agent@latest my-aiui-immersive-agent
cd my-aiui-immersive-agent
npm install -g @yodaos-pkg/aix-cli
```

Check that the first entry in the scaffold’s `app.json` under `pages` is `pages/index/index`. Keep this entry for the table.

## 3. Build a Minimal Interface with `.ink`

Replace the entire contents of `pages/index/index.ink` with the code below. Both sevens have the same rank, so the list uses each card’s `id` as its `ink:key`.

```html
<script def>
{
  "navigationBarTitleText": "Dou Dizhu"
}
</script>

<script setup>
export default {
  data: {
    statusText: 'Your turn',
    handCards: ['3', '4', '5', '7', '7', '9', '10', 'J', 'Q']
      .map((rank, id) => ({ id, rank }))
  },

  playCards() {
    this.setData({
      statusText: 'Played a pair of 7s'
    });
  },

  passTurn() {
    this.setData({
      statusText: 'Passed'
    });
  },

  askAgentTip() {
    this.setData({
      statusText: 'Try a pair of 7s'
    });
  }
};
</script>

<page>
  <view class="table">
    <view class="desk-area">
      <text class="section-title">Table</text>
      <text class="desk-cards">Last play: 6 6</text>
    </view>

    <view class="status-area">
      <text class="status-text">{{ statusText }}</text>
    </view>

    <view class="hand-area">
      <text class="section-title">Your hand</text>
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
      <button bindtap="playCards">Play</button>
      <button bindtap="passTurn">Pass</button>
      <button bindtap="askAgentTip">Hint</button>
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

## 4. How Does This Interface Work?

Run these commands from the project directory containing `app.json`.

```bash
aix check .
aix preview .
```

Open the URL printed in the terminal and use **Blank** for the full-screen preview. Look for nine cards and three buttons. Click **Hint**, **Play**, and **Pass** in order. The `statusText` value should change to “Try a pair of 7s”, “Played a pair of 7s”, and “Passed”.

If the table appears but a button does nothing, check that its `bindtap` value matches the method name in `<script setup>`. Stop the preview with `Ctrl+C`, save your changes, and run `aix preview .` again.

## 5. Which Scenarios Should You Start With?

Task dashboards, device controls, and multi-step workflows also suit a standalone page. Next, try [navigating between pages](../../4-tutorials/interface/navigate-between-pages.en-US.md) or [test the layout and controls on glasses](../debug/cli_device_debug.en-US.md).
