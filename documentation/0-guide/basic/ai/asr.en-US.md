# Speech recognition

Use `SpeechRecognition` to turn spoken words into text for voice input, commands, or Q&A.

## Start recognition from a page button

Add `RECORD_AUDIO` to `permissions` in `app.json`. In your page template, add a button with `bindtap="startListening"` and a text component that displays `{{transcript}}`. Put the following code in the page script.

```javascript
export default {
  data: { transcript: '' },

  onLoad() {
    const recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognition.onresult = (event) => {
      const result = event.results[event.resultIndex];
      this.setData({ transcript: result[0].transcript });
    };
    recognition.onerror = (event) => {
      if (event.error === 'aborted') return;
      console.error(event.error, event.message);
      const transcript = event.error === 'not-allowed'
        ? 'Allow microphone access and try again'
        : 'Recognition failed. Try speaking again.';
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

Tap the button, allow microphone access when prompted, and speak a short sentence. Check that the page shows the transcript. To add a Finish Recording button, call `stop()` and wait for the final transcript. Call `abort()` to cancel. When you enable `interimResults`, intermediate text can change. Use `result.isFinal` to decide when to submit the text to your application logic.

## Recognize audio you already have

To recognize recorded chunks or manage recording yourself, use `SpeechRecognitionSession` and write audio to its `audio` stream. Check available formats with `getCapabilities()`. If both recording and recognition support Ogg/Opus, use it to reduce the amount of data sent. Close the writer after the last chunk so recognition can finish.

See the [speech recognition API](/AIUI/api/ai/speech-recognition) for external-audio and wx examples. Send a transcript to a [language model](./llm.en-US.md) and read its reply with [speech synthesis](./tts.en-US.md).
