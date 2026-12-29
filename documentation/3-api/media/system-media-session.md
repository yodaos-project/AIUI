# 系统播放信息（MediaSessionAccess）
<!-- aiui-stability: module=1.2 -->

用 `MediaSessionAccess` 在页面显示当前蓝牙音频的曲目标题、艺人、专辑和播放状态。访问权限仅在当前 Agent 会话内有效。

## 显示正在播放的曲目

本例在 `app.json` 中声明 `MEDIA_CONTENT_CONTROL`。如果已有项目，请将它加入 `permissions` 数组并保留其他配置。声明权限并不保证能读取播放信息。

```json
{
  "pages": ["pages/index/index"],
  "permissions": ["MEDIA_CONTENT_CONTROL"]
}
```

将「查看当前曲目」按钮绑定到 `connectNowPlaying`。用户在前台点击按钮时，页面发起访问请求。用 `nowPlaying` 显示曲目。请求或读取失败时，`mediaError` 保存错误名称。

```javascript
export default {
  data: { nowPlaying: null, mediaError: null },

  async connectNowPlaying() {
    if (this.playback) return;
    const playback = {};
    this.playback = playback;
    const clear = (mediaError = null) => {
      if (this.playback !== playback) return;
      this.disconnectNowPlaying();
      this.setData({ nowPlaying: null, mediaError });
    };

    try {
      const access = await navigator.requestMediaSessionAccess();
      if (this.playback !== playback) {
        access.close();
        return;
      }
      playback.access = access;

      const status = await navigator.permissions.query({ name: 'system-media-session' });
      if (this.playback !== playback) return;
      playback.status = status;
      status.onchange = () => {
        if (status.state !== 'granted') clear();
      };

      const refresh = async () => {
        try {
          const snapshot = await access.getActiveSession();
          if (this.playback === playback) {
            this.setData({ nowPlaying: snapshot, mediaError: null });
          }
        } catch (error) {
          clear(error.name);
        }
      };
      access.addEventListener('change', refresh);
      await refresh();
    } catch (error) {
      clear(error.name);
    }
  },

  disconnectNowPlaying() {
    const playback = this.playback;
    this.playback = null;
    if (playback?.status) playback.status.onchange = null;
    playback?.access?.close();
  },

  onUnload() {
    this.disconnectNowPlaying();
  },
};
```

没有可读取的会话时，`nowPlaying` 和 `mediaError` 均为 `null`。每次访问句柄触发 `change` 事件，页面都会重新读取播放信息。

## 监听权限变化

调用 `navigator.permissions.query({ name: 'system-media-session' })` 查询[权限状态](/AIUI/api/permissions)。查询不会发起访问请求。即使状态为 `granted`，也要处理功能不可用的情况。

示例通过返回的 `PermissionStatus` 对象监听 `change` 事件。当 `state` 不再是 `granted` 时，页面会关闭句柄并清除曲目信息。

## API Reference

### `navigator.requestMediaSessionAccess()`

请在前台响应用户操作时调用。返回 `Promise<MediaSessionAccess>`。如果 Promise 被拒绝，可根据错误名称更新界面。

- `NotSupportedError` 表示当前环境不支持读取系统播放信息。可以隐藏或禁用查看曲目的按钮。
- `NotAllowedError` 表示访问被拒绝或授权已撤销。清除页面上的曲目信息。用户再次请求访问时，获取新句柄。

### `MediaSessionAccess`

#### `getActiveSession()`

返回 `Promise<SystemMediaSessionSnapshot | null>`。没有符合条件的会话时返回 `null`。授权撤销后以 `NotAllowedError` 拒绝，句柄已关闭时以 `InvalidStateError` 拒绝。

#### `close()`

释放订阅，可以重复调用。再次取得授权后应使用新的句柄。

#### `change` 事件

当前会话、可读取的曲目信息或播放状态变化时触发。事件只表示发生了变化，调用 `getActiveSession()` 可读取最新值。

### `SystemMediaSessionSnapshot`

#### `metadata`

曲目元数据。不可读取时为 `null`。其中的 `title`、`artist` 和 `album` 分别为 `string | null`。

#### `playbackState`

`'playing'`、`'paused'` 或 `'none'`。暂停的会话仍可能是当前会话。
