# Window

`Window` represents the current AIUI Agent window. The global `window` object lets an Agent read the window dimensions, open a configured Widget, or request that the current Agent close.

## Read the Window Dimensions

Use `innerWidth` and `innerHeight` to read the current viewport dimensions in pixels:

```javascript
const viewport = {
  width: window.innerWidth,
  height: window.innerHeight,
};

console.log(viewport);
```

The runtime maintains both properties. Agents should treat them as read-only information.

## Open a Widget

Call `window.open()` to open a Widget declared in the current Agent's `app.json` `widgets` list. Omit the `.ink` extension from the Widget path. Query parameters may follow the path:

```javascript
window.open('widgets/weather/index?city=hangzhou');
```

The `target` argument is optional and defaults to `_widget`. You can also pass it explicitly:

```javascript
window.open('widgets/weather/index?city=hangzhou', '_widget');
```

In AIUI, `window.open()` opens declared Widgets only. It cannot open Pages, external URLs, or arbitrary Widgets that are not configured in `app.json.widgets`. The call returns immediately without returning a Widget instance or an opening result. See [Widget](/AIUI/framework/open-agent-format-widget) for declaration details and [Routing](/AIUI/api/route) for the complete routing behavior.

## Close the Current Agent

Call `window.close()` to send the host a request to close the current Agent instance:

```javascript
window.close();
```

The method only sends a close request. The host controls when the Agent closes.

## Encode an ImageBitmap Directly

```javascript
const imageData = new ImageData(2, 2);
const bitmap = await createImageBitmap(imageData);
try {
  const blob = await createImageBlob(bitmap, { type: 'image/png' });
  await upload(blob);
} finally {
  bitmap.close();
}
```

`createImageBlob()` is a global function that asynchronously encodes an open
`ImageBitmap` as a PNG or JPEG `Blob`. Use it directly when Canvas composition is
not needed. Closing the bitmap after encoding starts does not cancel the operation;
passing a bitmap that is already closed rejects with `InvalidStateError`.

## Global Access

In a regular AIUI window, `window`, `self`, `globalThis`, and `global` refer to the same global object:

```javascript
console.log(window === globalThis); // true
console.log(window === self); // true
console.log(window === global); // true
```

AIUI explicitly mounts a subset of Web APIs on `window`. Do not assume that every directly accessible global symbol also has a corresponding `window.xxx` property. See the corresponding API pages for exact exposure and limitations.

Agent Workers use a separate global scope and do not provide `Window`. See [AgentWorker](/AIUI/api/framework-agent-worker) for its global object and lifecycle.

## Send a custom event

In a Page or Agent Worker, use `CustomEvent` to send data to listeners on an `EventTarget`.

```javascript
const target = new EventTarget();
target.addEventListener('selectionchange', (event) => {
  console.log(event.detail.itemId);
});
target.dispatchEvent(new CustomEvent('selectionchange', {
  detail: { itemId: 'a1' },
}));
```

## API Reference

### `window.innerWidth`

- **Type**: Read-only `number`.
- **Description**: Returns the width of the current window viewport in pixels.

### `window.innerHeight`

- **Type**: Read-only `number`.
- **Description**: Returns the height of the current window viewport in pixels.

### `window.open(url, target?)`

Requests that the host open a Widget declared by the current Agent.

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `url` | `string` | Yes | A Widget path declared in `app.json.widgets`, with optional query parameters and without the `.ink` extension. |
| `target` | `'_widget'` | No | The opening target. Defaults to `_widget`, the only currently supported value. |

**Return value**: `undefined`.

Throws a `TypeError` when `url` is empty. Do not pass a `target` other than `_widget`; AIUI does not support opening other targets through this method.

### `window.close()`

Requests that the host close the current Agent instance.

**Return value**: `undefined`.

### `window.atob(encodedData)`

Decodes a Base64-encoded string into a binary string.

- **Parameter**: `encodedData`, a `string` containing the Base64 data to decode.
- **Return value**: The decoded `string`.

### `window.btoa(stringToEncode)`

Encodes a binary string as Base64.

- **Parameter**: `stringToEncode`, the binary `string` to encode.
- **Return value**: The Base64-encoded `string`.

See [Base64 encoding](/AIUI/api/encoding) for whitespace, padding, and character handling.

### `createImageBlob(source, options?)`

Asynchronously encodes an `ImageBitmap` as a PNG or JPEG `Blob`. `source` must be
open when called. Native external/GPU images without stable readable pixels reject
with `NotSupportedError`, and a full encoding queue rejects with `EncodingError`.

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `source` | `ImageBitmap` | Yes | The bitmap to read and encode. |
| `options.type` | `string` | No | Output MIME type, defaulting to `image/png`; `image/jpeg` selects JPEG and other values fall back to PNG. |
| `options.quality` | `number` | No | JPEG quality from 0 through 1; invalid values use the encoder default and PNG ignores it. |

**Return value**: `Promise<Blob>` whose `type` reports the actual output format.

### `CustomEvent`

#### `new CustomEvent(type, init?)`

Creates an event of the given type. `init.detail` is the value received by listeners, with `null` as the default. The optional `bubbles`, `cancelable`, and `composed` flags default to `false`.

#### `detail`

Read-only. Returns the original value, preserving object identity.

### `DOMRect` and `DOMRectReadOnly`

#### Constructors

`new DOMRect(x?, y?, width?, height?)` creates a rectangle with writable coordinates and dimensions. `new DOMRectReadOnly(...)` creates the read-only variant. Omitted or undefined values default to zero. Both constructors are available in a Page or Agent Worker.

#### Edges and snapshots

`top`, `right`, `bottom`, and `left` are computed from position and size, including negative sizes. `DOMRect.fromRect(value?)` and `DOMRectReadOnly.fromRect(value?)` copy coordinates and dimensions. `toJSON()` returns the coordinates, dimensions, and computed edges.

### Timers

#### `setTimeout(callback, delay?, ...args)`

Queues the callback after the delay and forwards extra arguments in order. Clear the returned timer ID with `clearTimeout()`.

#### `setInterval(callback, delay?, ...args)`

Repeats the callback with the same supplied arguments. Clear the returned timer ID with `clearInterval()`.

### Media query events

#### `window.matchMedia(query)`

Evaluates a comma-separated query list. It matches if any entry matches. The returned object's `change` event fires when the overall result changes. See [WXSS media queries](/AIUI/framework/wxss-at-rule).

#### `new MediaQueryListEvent(type, init?)`

Creates an event with `media` and `matches`, which default to an empty string and `false`. The optional `bubbles`, `cancelable`, and `composed` flags default to `false`.
