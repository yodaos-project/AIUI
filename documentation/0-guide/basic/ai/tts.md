# 语音播报

用语音播报读出欢迎语、提示或问答结果。直接播报用 `speechSynthesis.speak()`，需要字幕或暂停、跳转时，用 `synthesize()` 生成音频，再用 `SpeechAudioPlayer` 播放。

## 读出一条提示

把代码放进页面按钮的方法中，点击后应听到一句提示。多条普通提示可以用 `'enqueue'` 依次播报。需要让当前提示立即播放时，传入 `'immediate'`。

```javascript
const utterance = new SpeechSynthesisUtterance('任务已完成');
speechSynthesis.speak(utterance, 'enqueue');
```

## 在播放时显示字幕

在异步页面方法中运行下面的代码。把 `console.log()` 换成页面数据更新，即可显示正在播报的字幕。加入错误处理后，可以在生成失败时保留原文供用户阅读。

```javascript
const utterance = new SpeechSynthesisUtterance('任务已完成');
const task = await speechSynthesis.synthesize(utterance, { subtitles: 'word' });
const player = new SpeechAudioPlayer(task);

task.addEventListener('error', (event) => console.error(event));
player.textTrack.addEventListener('cuechange', () => {
  const cue = player.textTrack.activeCues.item(0);
  console.log(cue?.text ?? '');
});
player.play();
```

保留播放器和任务，在结束时调用 `player.destroy()`。如果需要取消仍在运行的生成任务，另行调用 `task.abort()`。音色通过 `utterance.voice` 选择，可用音色和播放控制见[语音播报 API](/AIUI/api/ai/speech-synthesis)。
