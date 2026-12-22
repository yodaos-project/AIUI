# 系统播放信息（MediaSessionAccess）

用 `MediaSessionAccess` 在页面显示当前蓝牙音频的曲目标题、艺人、专辑和播放状态。访问权限仅在当前 Agent 会话内有效。

以下权限规则仅适用于包含系统媒体会话权限更新（运行时变更 `#1095`，提交 `6a8b6d1b9`）的宿主版本。对于打包的 Agent，`permissionChecks` 控制是否检查权限声明，`permissionRequests` 控制是否需要宿主批准。

## 显示正在播放的曲目

本例假设宿主同时启用了两个选项。在 `app.json` 的 `permissions` 中加入 `MEDIA_CONTENT_CONTROL`，并将页面按钮绑定到 `connectNowPlaying`。用户在前台点击按钮时，页面发起访问请求。将页面数据 `nowPlaying` 绑定到界面。没有可读取的会话时，其值为 `null`。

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

收到 `change` 事件后，调用 `getActiveSession()` 读取最新状态。通过 `navigator.permissions.query({ name: 'system-media-session' })` 监听[权限状态](/AIUI/api/permissions)变化，在状态离开 `granted` 时清除显示。查询不会触发授权请求，`granted` 只表示当前 Agent 已获准访问。

## 系统媒体会话的访问条件

无论两个选项如何设置，宿主都需要注册系统媒体会话提供方，并取得平台要求的原生权限，例如 Android 上的媒体会话和蓝牙访问权限。

对于打包的 Agent，两个选项默认均关闭。下表按 `app.json` 是否声明 `MEDIA_CONTENT_CONTROL` 列出新会话中首次请求访问的结果。

| `permissionChecks` | `permissionRequests` | 未声明 | 已声明 |
| --- | --- | --- | --- |
| 关 | 关 | 直接访问 | 直接访问 |
| 开 | 关 | 拒绝 | 直接访问 |
| 关 | 开 | 需宿主批准 | 需宿主批准 |
| 开 | 开 | 在征求同意前拒绝 | 需宿主批准 |

直接访问时，仍需调用 `navigator.requestMediaSessionAccess()`，但无需为该 Agent 单独征求同意。单文件内容跳过声明检查，始终需要宿主批准。

需要宿主批准时，请在前台发起请求。宿主可以按策略批准或拒绝，不一定显示授权弹窗。

## API Reference

### `navigator.requestMediaSessionAccess()`

返回 `Promise<MediaSessionAccess>`。

- 宿主未注册系统媒体会话提供方时，以 `NotSupportedError` 拒绝。
- 对于打包的 Agent，只有在宿主启用 `permissionChecks` 时，缺少 `MEDIA_CONTENT_CONTROL` 声明才会导致 `NotAllowedError`。
- 缺少必要的宿主批准或原生权限、授权被撤销，或在后台请求宿主批准时，也会以 `NotAllowedError` 拒绝。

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
