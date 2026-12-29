# AIUI in Chat

Build a weather card that users can refresh in a conversation. The example uses two fixed readings to show how the interface updates. It does not detect the user’s location or fetch live weather.

## 1. First Understand the Target Form

When someone asks “What’s the weather in Hangzhou?”, the model can use the page’s `description` to select the card and `schema.data` to pass a city name. Use the browser preview to test the card and button. To check whether the model selects this page, try the request in a conversation.

## 2. Create a Basic Project

If you’re using the [Quick Start](./index.en-US.md) project, stop the preview with `Ctrl+C`, stay in `my-agent`, and skip to step 3. To keep the original home page, create a separate project.

You need Node.js 20 or later, npm, and an internet connection. Local preview requires no glasses or Rokid account. Run these commands from the directory where you keep your projects. Skip the last line if you already have the AIX CLI.

```bash
npm create @yodaos-pkg/aiui-agent@latest my-aiui-chat-agent
cd my-aiui-chat-agent
npm install -g @yodaos-pkg/aix-cli
```

## 3. Define a Weather Card in the Conversation with `.ink`

Replace the entire contents of `pages/index/index.ink` with the code below. The scaffold already registers `pages/index/index` in the `pages` array in `app.json`.

```html
<script def>
{
  "navigationBarTitleText": "Weather Card",
  "description": "Show sample weather for a city and let the user refresh the sample reading.",
  "schema": {
    "data": {
      "type": "object",
      "properties": {
        "location": {
          "type": "string",
          "description": "City name, such as Hangzhou."
        }
      }
    }
  }
}
</script>

<script setup>
export default {
  data: {
    city: 'Hangzhou',
    condition: 'Cloudy',
    temperature: 26
  },

  onLoad(query) {
    if (query.location) {
      this.setData({ city: query.location });
    }
  },

  refreshWeather() {
    this.setData({ condition: 'Light rain', temperature: 25 });
  }
};
</script>

<page>
  <view class="weather-card">
    <text class="title">{{ city }} · {{ condition }} · {{ temperature }}°C</text>
    <button class="action" bindtap="refreshWeather">Refresh</button>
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

## 4. How Does This Weather Card Work?

Check and preview the page from the project directory containing `app.json`.

```bash
aix check .
aix preview .
```

Open the URL printed in the terminal and choose **Current** to preview the card at its intended size. With no `location` passed in, you should see `Hangzhou · Cloudy · 26°C`. Click **Refresh**. The `refreshWeather()` handler calls `setData()` and the text changes to `Hangzhou · Light rain · 25°C`.

Press `Ctrl+C` to stop the preview. If you still see `Hello AIUI!`, check that you edited the home page in the current project, save it, then run `aix preview .` again and open the new URL.

## 5. How Is It Different from Normal Chat?

A text reply gives a single reading. A card can keep the city from the conversation while you refresh the reading. When the page opens, `onLoad(query)` reads the optional `query.location` value and updates `city`. The button updates only the conditions and temperature.

To test the parameter separately, follow [device debugging with the CLI](../debug/cli_device_debug.en-US.md) to install this project on glasses with ADB debugging authorized. Back in the project root, run the command below. The card should show `Beijing · Cloudy · 26°C`. This command opens the page directly, without a model choosing it.

```bash
aix launch-page . pages/index/index --card --params '{"location":"Beijing"}'
```

## 6. Which Scenarios Should You Start With?

Cards also work well for confirming an itinerary, checking off tasks, or filtering search results. Once you [load remote data](../../4-tutorials/data/load-remote-data.en-US.md), update the [page description and parameters](../../1-framework/open-agent-format/page-definition.en-US.md) to match what the card can do. For a multi-step task on a standalone page, try [Immersive AIUI](./first-immersive.en-US.md).
