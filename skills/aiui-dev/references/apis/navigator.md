# Navigator API Reference

`navigator` is a runtime-provided global object. Its device-backed members
may depend on device support and declared agent permissions.

## `navigator`

| Member | Type | Behavior |
| --- | --- | --- |
| `id` | `string` | Opaque identifier scoped to the agent and device. Usually stable across ordinary restarts and upgrades, but can change if the device identity changes; empty without a current agent instance. Never treat it as a credential. |
| `renderingEnabled` | `boolean` | Whether this instance can render a visible interface. |
| `userAgent` | `string` | AIUI runtime identification string. |
| `language` | `string` | Preferred language, or an empty string if unavailable. |
| `languages` | `string[]` | Ordered language preferences. Match UI strings with IETF BCP 47 tags (e.g. `zh-CN`, `zh-TW`, `zh-HK`) using RFC 4647 Lookup semantics; distinguish Simplified/Traditional Chinese via script and region subtags. |
| `region` | `string` | Current region, or an empty string if unavailable. |
| `versions.ink` | `string` | AIUI runtime version. |
| `versions.skia` | `string` | Skia version. |
| `onLine` | `boolean` | Read-only current online status; does not guarantee service reachability. |
| `connection` | `NetworkInformation` | Persistent EventTarget for connection type, quality, and change events; repeated access returns the same object. |
| `bluetooth` | `Bluetooth` | BLE client entry point; see [device APIs](./device.md). |
| `geolocation` | `Geolocation` | Location entry point; see [Geolocation API](./geo/geolocation.md). |
| `mediaDevices` | `MediaDevices` | Camera and microphone capture entry point; see [media APIs](./media.md). |
| `mediaLibrary` | `MediaLibrary` | List, read, and create image or audio assets; see [media APIs](./media.md#media-library). |
| `storage` | `StorageManager` | Persistent file storage entry point; see [OPFS](./opfs.md). |
| `permissions` | `Permissions` | Read session permission state and observe changes. |

## Network Information

| `navigator.connection` member | Meaning |
| --- | --- |
| `type: string` | `none`, `wifi`, `ethernet`, `cellular`, `bluetooth`, `other`, or `unknown`. |
| `validated: boolean` | Whether internet access was validated; not a guarantee that a specific endpoint is reachable. |
| `transport: string` | `direct` for the device network or `proxy` for the proxy route; new remote operations use the current route. |
| `effectiveType: string` | `slow-2g`, `2g`, `3g`, `4g`, or `unknown`; a quality estimate, not a cellular generation. |
| `downlink: number` | Estimated Mbps; `0` when unknown. |
| `rtt: number` | Estimated round-trip milliseconds; `0` when unknown, not a measurement of the current request. |
| `saveData: boolean` | Data-saving preference; defaults to `false`. |
| `change` | Event emitted when connection state updates; use `addEventListener` / `removeEventListener`. |

```javascript
function updateNetworkState() {
  console.log(navigator.onLine, navigator.connection.type);
}
updateNetworkState();
navigator.connection.addEventListener('change', updateNetworkState);
// During cleanup:
navigator.connection.removeEventListener('change', updateNetworkState);
```

Window `online` / `offline` events and App / Page `onNetworkStatus(event)` also
report changes; see [events](../events.md#network-status). Handle operation
errors even while online. HTTPS forwarded through a phone's Bluetooth link
may report `bluetooth`.

## Language Matching

When building multi-language UIs from `navigator.languages`, treat every entry as an IETF BCP 47 language tag (e.g. `zh-CN`, `zh-TW`, `zh-HK`). Walk the preference list in order; for each tag, match by progressively truncating trailing subtags (RFC 4647 Lookup: `zh-Hant-TW` → `zh-Hant` → `zh`), map Chinese variants via script/region subtags (`zh-Hans*`, `zh-SG` → Simplified; `zh-Hant*`, `zh-TW`, `zh-HK`, `zh-MO` → Traditional), and fall back to a default locale when nothing matches. Reference implementation: [`samples/navigator-info`](https://github.com/yodaos-project/AIUI/tree/main/samples/navigator-info).

## Permission State

`await navigator.permissions.query({ name })` returns a live `PermissionStatus`. Use `geolocation`, `camera`, or `microphone` for capabilities declared as `GEOLOCATION`, `CAMERA`, and `RECORD_AUDIO` in `app.json.permissions`. Use `system-media-session` for `MEDIA_CONTENT_CONTROL` and [system playback](./media.md#system-playback). The query itself does not prompt. Unsupported names, invalid descriptors, and camera `panTiltZoom: true` reject with `TypeError`.

Read `status.name` and `status.state` (`granted`, `denied`, or `prompt`). Listen for `change` with `addEventListener()` or `onchange`, and remove listeners during cleanup. For `prompt`, continue with the relevant sensitive operation at the appropriate user action. The operation can still fail after `granted`. Permission state is scoped to the current application session. There is no generic `navigator.permissions.request()`.

## Device Methods

### `navigator.getDeviceSerialNumber()`

Returns a device serial number only to system agents on supported devices;
otherwise returns an empty string. Treat the value as sensitive device data.

### `navigator.getBattery()`

Returns `Promise<BatteryManager>` and reuses the manager on the same `navigator`. Handle rejection on devices without battery status.

| Property | Meaning | Change event |
| --- | --- | --- |
| `charging` | Boolean indicating charging or full. | `chargingchange` |
| `chargingTime` | Seconds until full, or `Infinity` when unavailable. | `chargingtimechange` |
| `dischargingTime` | Seconds until empty, or `Infinity` when unavailable. | `dischargingtimechange` |
| `level` | Fraction from `0` to `1`. | `levelchange` |

Events fire only when the value changes. Read the property from the manager inside the listener and remove listeners when finished.

### `navigator.requestDeviceToken(options?)`

Returns `Promise<DeviceToken>`. This method is available only to system agents; ordinary agents must not depend on it. Do not substitute the incorrect names `getDeviceToken()` or `hasDisplay` for current APIs.
