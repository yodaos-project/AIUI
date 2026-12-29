# System playback info (MediaSessionAccess)
<!-- aiui-stability: module=1.2 -->

Use `MediaSessionAccess` to display the title, artist, album, and playback state for the current Bluetooth audio on a page. Access is scoped to the current Agent session.

## Show what is playing

This example declares `MEDIA_CONTENT_CONTROL` in `app.json`. In an existing project, add it to the `permissions` array and keep your other settings. The declaration alone does not grant access.

```json
{
  "pages": ["pages/index/index"],
  "permissions": ["MEDIA_CONTENT_CONTROL"]
}
```

Bind the **Show current track** button to `connectNowPlaying` to request access when the user taps it in the foreground. Display the track from `nowPlaying`. If the request or a read fails, `mediaError` holds the error name.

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

If there is no eligible session, both `nowPlaying` and `mediaError` are `null`. The example reads the latest snapshot each time the handle fires a `change` event.

## Track permission changes

Call `navigator.permissions.query({ name: 'system-media-session' })` to check the [permission state](/AIUI/api/permissions) without requesting access. Even if the state is `granted`, the API can still be unavailable.

The example listens for `change` on the returned `PermissionStatus`. When `state` leaves `granted`, it closes the handle and clears the displayed track.

## API Reference

### `navigator.requestMediaSessionAccess()`

Call this method in response to a user action in the foreground. It returns a `Promise<MediaSessionAccess>`. If the promise rejects, use the error name to update the interface.

- `NotSupportedError` means the current environment does not support reading system playback information. Hide or disable the **Show current track** button.
- `NotAllowedError` means access was denied or revoked. Clear the displayed track. If the user requests access again, obtain a new handle.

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
