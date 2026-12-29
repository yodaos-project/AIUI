# Window
<!-- aiui-stability: module=2 -->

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

Both properties are read-only information; agents should not modify them.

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

Call `window.close()` to request closing the current Agent instance:

```javascript
window.close();
```

The method only sends a close request. The system decides when the Agent actually closes.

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

## Web API Compatibility

The table below lists the Web APIs available in a Page and in an Agent Worker.

| API group | Page | Agent Worker | Notes |
| --- | --- | --- | --- |
| Geometry (`DOMRect`, `DOMRectReadOnly`, `DOMPoint`, `DOMPointReadOnly`, `DOMQuad`) | Yes | Yes | The `dom` module also exports these constructors. |
| Media queries (`matchMedia`, `MediaQueryList`, `MediaQueryListEvent`) | Yes | No | Page only; supports AIUI's WXSS media query subset. |
| CSS feature queries (`CSS.supports()`) | Yes | No | Shares checks with WXSS `@supports`. |

## Check WXSS Feature Support

Use `CSS.supports()` to query whether the current environment supports a WXSS property value or selector. In a Page, `CSS` and `window.CSS` refer to the same object, and WXSS `@supports` rules use the same checks.

```javascript
const gridSupported = CSS.supports('display', 'grid');
const selectorSupported = CSS.supports('selector(view:first-of-type)');
```

The one-argument form accepts declaration conditions and `selector()` queries, and can combine them with `not`, `and`, `or`, and parentheses. The checks use the supported WXSS property and value syntax. Font capability queries return `false`.

`CSS.supports()` is available in a Page only; Agent Workers do not provide it.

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

Requests opening a Widget declared by the current Agent.

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `url` | `string` | Yes | A Widget path declared in `app.json.widgets`, with optional query parameters and without the `.ink` extension. |
| `target` | `'_widget'` | No | The opening target. Defaults to `_widget`, the only currently supported value. |

**Return value**: `undefined`.

Throws a `TypeError` when `url` is empty. Do not pass a `target` other than `_widget`; AIUI does not support opening other targets through this method.

### `window.close()`

Requests closing the current Agent instance.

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
<!-- aiui-stability: module=2 -->

Asynchronously encodes an `ImageBitmap` as a PNG or JPEG `Blob`. `source` must be
open when called. Images without stable readable pixels reject
with `NotSupportedError`, and a full encoding queue rejects with `EncodingError`.

| Parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `source` | `ImageBitmap` | Yes | The bitmap to read and encode. |
| `options.type` | `string` | No | Output MIME type, defaulting to `image/png`; `image/jpeg` selects JPEG and other values fall back to PNG. |
| `options.quality` | `number` | No | JPEG quality from 0 through 1; invalid values use the encoder default and PNG ignores it. |

**Return value**: `Promise<Blob>` whose `type` reports the actual output format.

### `CustomEvent`
<!-- aiui-stability: module=1.2 -->

#### `new CustomEvent(type, init?)`

Creates an event of the given type. `init.detail` is the value received by listeners, with `null` as the default. The optional `bubbles`, `cancelable`, and `composed` flags default to `false`.

#### `detail`

Read-only. Returns the original value, preserving object identity.

#### `initCustomEvent(type, bubbles?, cancelable?, detail?)`
<!-- aiui-stability: member=3 -->

Existing code can call this method to reinitialize an event when it is not being dispatched. In new code, create the event with [`new CustomEvent(type, init)`](#new-customeventtype-init).

### `DOMRect` and `DOMRectReadOnly`
<!-- aiui-stability: module=1.2 -->

#### Constructors

`new DOMRect(x?, y?, width?, height?)` creates a rectangle with writable coordinates and dimensions. `new DOMRectReadOnly(...)` creates the read-only variant. Omitted or undefined values default to zero. Both constructors are available in a Page or Agent Worker.

#### Edges and snapshots

`top`, `right`, `bottom`, and `left` are computed from position and size, including negative sizes, and update when a `DOMRect` changes. The coordinates and dimensions use JavaScript numeric conversion and can hold `NaN`, infinities, and signed zero.

`DOMRect.fromRect(value?)` and `DOMRectReadOnly.fromRect(value?)` copy coordinates and dimensions. `toJSON()` returns the coordinates, dimensions, and computed edges.

The `dom` module also exports the `DOMRect` and `DOMRectReadOnly` constructors.

### `DOMPoint` and `DOMPointReadOnly`
<!-- aiui-stability: module=1.2 -->

#### Constructors

`new DOMPoint(x?, y?, z?, w?)` and `new DOMPointReadOnly(x?, y?, z?, w?)` default omitted or `undefined` coordinates to `(0, 0, 0, 1)`. Coordinates use JavaScript numeric conversion and retain double precision, including `NaN`, infinities, and signed zero.

#### Properties

`DOMPoint` extends `DOMPointReadOnly`. Its `x`, `y`, `z`, and homogeneous `w` coordinates are writable. The same properties are read-only on `DOMPointReadOnly`.

#### Methods

- `DOMPoint.fromPoint(point?)` and `DOMPointReadOnly.fromPoint(point?)` copy a point or coordinate dictionary into a new instance of the corresponding class.
- `matrixTransform(matrix?)` returns a new `DOMPoint`. Pass a `DOMMatrix`, a `DOMMatrixReadOnly`, or a dictionary with 2D aliases `a` through `f` or 4×4 components `m11` through `m44`. The default matrix is the identity.
- `toJSON()` returns a plain object with `x`, `y`, `z`, and `w`.

### `DOMQuad`
<!-- aiui-stability: module=1.2 -->

#### Constructor

`new DOMQuad(p1?, p2?, p3?, p4?)` copies its four corner inputs. Each input can be a point or a coordinate dictionary. An omitted corner uses `(0, 0, 0, 1)`.

#### Properties

`p1` through `p4` are read-only references to mutable `DOMPoint` objects. Editing one of those points updates the quadrilateral.

#### Methods

- `DOMQuad.fromRect(rect?)` creates a quad from a rectangle or rectangle dictionary, starting at `(x, y)` and following the width and height in order.
- `DOMQuad.fromQuad(quad?)` copies a quad or a dictionary with `p1` through `p4`.
- `getBounds()` returns a new axis-aligned `DOMRect` from the four `x` and `y` pairs.
- `toJSON()` returns a plain object containing the four coordinate snapshots.

#### Example

```javascript
const point = new DOMPointReadOnly(5, 4);
const moved = point.matrixTransform({ m41: 10, m42: 20 });
const quad = new DOMQuad(point, { x: 15, y: 4 }, moved, { x: 5, y: 24 });
const bounds = quad.getBounds();
console.log(bounds.width, bounds.height); // 10, 20
```

### Timers
<!-- aiui-stability: module=2 -->

#### `setTimeout(callback, delay?, ...args)`

Queues the callback after the delay and forwards extra arguments in order. Clear the returned timer ID with `clearTimeout()`.

#### `setInterval(callback, delay?, ...args)`

Repeats the callback with the same supplied arguments. Clear the returned timer ID with `clearInterval()`.

### Media query events
<!-- aiui-stability: module=2 -->

#### `window.matchMedia(query)`

Evaluates a comma-separated query list. It matches if any entry matches. The returned object's `change` event fires when the overall result changes. See [WXSS media queries](../1-framework/wxss/at-rule.en-US.md).

#### `new MediaQueryListEvent(type, init?)`

Creates an event with `media` and `matches`, which default to an empty string and `false`. The optional `bubbles`, `cancelable`, and `composed` flags default to `false`. When `cancelable` is `true`, calling `preventDefault()` sets `defaultPrevented`.

### `CSS.supports()`
<!-- aiui-stability: module=1.2 -->

#### `CSS.supports(property, value)`

The two-argument form checks whether the current environment supports a WXSS property value. Both arguments are `string`.

#### `CSS.supports(condition)`

The one-argument form takes a `condition` that is a declaration condition or a `selector()` query.

**Return value**: `boolean`.
