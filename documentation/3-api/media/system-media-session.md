# 曲目与播放状态（MediaSessionAccess）

用 `MediaSessionAccess` 在页面显示当前蓝牙音频的曲目标题、艺人、专辑和播放状态。访问权限按本次智能体会话管理。

## 显示正在播放的曲目

在 `app.json` 的 `permissions` 中加入 `MEDIA_CONTENT_CONTROL`。将页面按钮绑定到 `connectNowPlaying`，从用户点击中发起授权，再把页面数据 `nowPlaying` 绑定到界面。没有曲目时，`nowPlaying` 为 `null`。

```javascript
export default {
  data: { nowPlaying: null },

  async connectNowPlaying() {
    if (this.mediaAccess || this.mediaRequest) return;
    const request = {};
    this.mediaRequest = request;
    let access;
    try {
      access = await navigator.requestMediaSessionAccess();
      if (this.mediaRequest !== request) {
        access.close();
        return;
      }
      this.mediaAccess = access;
      const refresh = async () => {
        try {
          const snapshot = await access.getActiveSession();
          if (this.mediaAccess === access) this.setData({ nowPlaying: snapshot });
        } catch (error) {
          if (this.mediaAccess !== access) return;
          if (error.name === 'NotAllowedError') {
            access.close();
            this.mediaAccess = null;
            this.setData({ nowPlaying: null });
          } else {
            console.error(error);
          }
        }
      };
      access.addEventListener('change', refresh);
      await refresh();
    } catch (error) {
      if (this.mediaRequest === request) console.error(error);
    } finally {
      if (this.mediaRequest === request) this.mediaRequest = null;
    }
  },

  onUnload() {
    this.mediaRequest = null;
    this.mediaAccess?.close();
    this.mediaAccess = null;
  },
};
```

获准后，`change` 通知有新状态。当用户撤销授权，读取可能以 `NotAllowedError` 拒绝。可以通过 `navigator.permissions.query({ name: 'system-media-session' })` 监听授权变化，权限离开 `granted` 时清除显示。查询本身不会弹出授权。详见[权限状态](/AIUI/api/permissions)。

## API Reference

### `navigator.requestMediaSessionAccess()`

返回 `Promise<MediaSessionAccess>`。从前台用户操作中调用。缺少权限声明、授权被拒绝或被撤销时以 `NotAllowedError` 拒绝。如果服务不可用则为 `NotSupportedError`。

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
