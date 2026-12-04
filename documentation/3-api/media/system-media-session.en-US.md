# Track info and playback state (MediaSessionAccess)

Use `MediaSessionAccess` to display the title, artist, album, and playback state for the current Bluetooth audio on a page. Access is scoped to the current agent session.

## Show what is playing

Add `MEDIA_CONTENT_CONTROL` to `permissions` in `app.json`. Bind a page button to `connectNowPlaying` to request access from a tap. Bind the `nowPlaying` data to the interface. It is `null` when there is no track to read.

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

After authorization, `change` signals new state. If the user revokes access, a read can reject with `NotAllowedError`. Use `navigator.permissions.query({ name: 'system-media-session' })` to observe permission changes and clear the display when the state leaves `granted`. A query opens no prompt. See [Permissions](/AIUI/api/permissions).

## API Reference

### `navigator.requestMediaSessionAccess()`

Returns a `Promise<MediaSessionAccess>`. Call it from a foreground user action. It rejects with `NotAllowedError` when the declaration or authorization is missing or revoked, and with `NotSupportedError` when the service is unavailable.

### `MediaSessionAccess`

#### `getActiveSession()`

Returns `Promise<SystemMediaSessionSnapshot | null>`. It resolves to `null` when there is no eligible session. It rejects with `NotAllowedError` after revocation and with `InvalidStateError` after the handle is closed.

#### `close()`

Releases the subscription. Repeated calls are safe. After obtaining a new grant, use a new handle.

#### `change` event

Fires when the current session, exposed track details, or playback state changes. Call `getActiveSession()` to retrieve the latest snapshot.

### `SystemMediaSessionSnapshot`

#### `metadata`

Track metadata, or `null` when it is unavailable. Its `title`, `artist`, and `album` each have type `string | null`.

#### `playbackState`

One of `'playing'`, `'paused'`, and `'none'`. A paused session can stay selected.
