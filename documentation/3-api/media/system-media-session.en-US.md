# System playback info (MediaSessionAccess)

Use `MediaSessionAccess` to display the title, artist, album, and playback state for the current Bluetooth audio on a page. Access is scoped to the current Agent session.

The permission rules below apply only to host builds that include the system media session permission update (runtime change `#1095`, commit `6a8b6d1b9`). For bundled Agents, `permissionChecks` controls whether the runtime checks the manifest declaration. `permissionRequests` controls whether the Agent needs host approval.

## Show what is playing

This example assumes the host enables both options. Add `MEDIA_CONTENT_CONTROL` to `permissions` in `app.json`. Bind a page button to `connectNowPlaying` to request access when the user taps it in the foreground. Bind `nowPlaying` to the interface. It is `null` when there is no eligible session.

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

When `change` fires, call `getActiveSession()` to read the latest state. Use `navigator.permissions.query({ name: 'system-media-session' })` to observe [permission state](/AIUI/api/permissions) and clear the display when the state leaves `granted`. A query never requests access. A `granted` result covers only the current Agent's permission.

## System media session access requirements

All configurations require the host to register a system media session provider and obtain the necessary native permissions, such as media session and Bluetooth access on Android.

Both options default to off for bundled Agents. The table shows how the first access request in a new session depends on whether `app.json` declares `MEDIA_CONTENT_CONTROL`.

| `permissionChecks` | `permissionRequests` | Undeclared | Declared |
| --- | --- | --- | --- |
| Off | Off | Direct access | Direct access |
| On | Off | Denied | Direct access |
| Off | On | Host approval required | Host approval required |
| On | On | Denied before asking for consent | Host approval required |

Direct access still uses `navigator.requestMediaSessionAccess()` and requires no Agent-specific consent. Single-file content skips declaration checks and always requires host approval.

When host approval is required, request access from the foreground. The host can approve or deny access without showing a dialog.

## API Reference

### `navigator.requestMediaSessionAccess()`

Returns a `Promise<MediaSessionAccess>`.

- It rejects with `NotSupportedError` if the host has no system media session provider.
- For bundled Agents, a missing `MEDIA_CONTENT_CONTROL` declaration causes `NotAllowedError` only when the host enables `permissionChecks`.
- It also rejects with `NotAllowedError` if required host approval or native permissions are missing, access has been revoked, or the Agent requests host approval from the background.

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
