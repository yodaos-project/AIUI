# 语音识别

用 `SpeechRecognition` 把用户说的话转成文字。适合语音输入、语音指令和问答。

## 从页面按钮开始识别

在 `app.json` 的 `permissions` 中加入 `RECORD_AUDIO`。在页面模板中放一个绑定 `bindtap="startListening"` 的按钮，以及一个显示 `{{transcript}}` 的文本组件。把下面的代码放入页面脚本。

```javascript
export default {
  data: { transcript: '' },

  onLoad() {
    const recognition = new SpeechRecognition();
    recognition.lang = 'zh-CN';
    recognition.onresult = (event) => {
      const result = event.results[event.resultIndex];
      this.setData({ transcript: result[0].transcript });
    };
    recognition.onerror = (event) => {
      if (event.error === 'aborted') return;
      console.error(event.error, event.message);
      const transcript = event.error === 'not-allowed'
        ? '请允许麦克风访问后重试'
        : '识别失败，请重新说一遍';
      this.setData({ transcript });
    };
    this.recognition = recognition;
  },

  startListening() {
    try {
      this.recognition.start();
    } catch (error) {
      console.error(error);
    }
  },

  onHide() {
    this.recognition?.abort();
  },

  onUnload() {
    this.recognition?.abort();
  },
};
```

点击按钮，按提示允许麦克风访问，说一句短句，然后确认页面显示识别文本。页面需要「结束录音」按钮时，调用 `stop()` 以等待最终结果。用户取消时调用 `abort()`。如果启用 `interimResults`，中间文本可能更新，可以用 `result.isFinal` 判断何时把文本提交给业务逻辑。

## 使用已有音频输入

需要识别录音片段或自行控制录音时，使用 `SpeechRecognitionSession`，把音频写入它的 `audio` 流。通过 `getCapabilities()` 检查可用格式。录音和识别都支持时，可用 Ogg/Opus 减少上传数据量。写完音频后关闭 writer，识别服务随后生成最终结果。

完整的外部音频和 wx 示例见[语音识别 API](/AIUI/api/ai/speech-recognition)。可以把识别结果交给[大语言模型](./llm.md)，再用[语音播报](./tts.md)读出回答。
