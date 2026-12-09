# Speech synthesis

Read a greeting, notification, or answer aloud. Use `speechSynthesis.speak()` for direct playback. For captions, pause, or seek, generate audio with `synthesize()` and play it with `SpeechAudioPlayer`.

## Read a notification aloud

Put this code in a page button handler. Tap the button to hear the message. Use `'enqueue'` to read ordinary notifications in order. Pass `'immediate'` when the message needs to play right away.

```javascript
const utterance = new SpeechSynthesisUtterance('The task is complete');
speechSynthesis.speak(utterance, 'enqueue');
```

## Display captions during playback

Run this code in an async page method. Replace `console.log()` with an update to the page data to display the current caption. If generation fails, keep the original text visible so the user can still read it.

```javascript
const utterance = new SpeechSynthesisUtterance('The task is complete');
const task = await speechSynthesis.synthesize(utterance, { subtitles: 'word' });
const player = new SpeechAudioPlayer(task);

task.addEventListener('error', (event) => console.error(event));
player.textTrack.addEventListener('cuechange', () => {
  const cue = player.textTrack.activeCues.item(0);
  console.log(cue?.text ?? '');
});
player.play();
```

Keep the task and player, and call `player.destroy()` when finished. To cancel a synthesis task that is still running, also call `task.abort()`. Set `utterance.voice` to select a voice. See the [speech synthesis API](/AIUI/api/ai/speech-synthesis) for voice IDs and playback controls.
