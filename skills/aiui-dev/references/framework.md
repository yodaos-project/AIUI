# AIUI Framework Reference

Use this reference for project structure, registration, Pages, Widgets, Agent Workers, SFC files, and agent configuration.

## Project Structure

```text
agent/
├── AGENTS.md
├── app.json
├── app.js
├── pages/
│   └── index/index.ink
├── widgets/
│   └── weather/index.ink
├── workers/
│   └── sync.js
├── components/
└── assets/
```

- `AGENTS.md` describes identity and requested capabilities.
- `app.json` declares Pages, Widgets, Agent Workers, and window configuration.
- `app.js` default-exports agent lifecycle and global data.
- Paths in configuration omit the `.ink` extension where shown.

## Registration

All logic entry files use an ES module default export:

```javascript
export default {
  data: { ready: false },
  onLoad() {
    this.setData({ ready: true });
  },
};
```

Never generate `App({...})`, `Page({...})`, or `Widget({...})`.

## Page Declaration

Declare Page routes in order; the first is the default Page:

```json
{
  "pages": ["pages/index/index", "pages/detail/index"]
}
```

A Page supports either of these equivalent source structures:

- **Multi-file Page**: four files with the same base path and the extensions `.json`, `.wxml`, `.wxss`, and `.js` or `.ts` for logic.
- **Single-file Page**: one `.ink` file containing the same configuration, template, style, and logic concerns.

Do not mix the two forms for the same route.

Give every route in `pages` its own JSON object in `<script def>` or the companion `.json`.
For AIX tool generation, `description ?? navigationBarTitleText` must resolve to
a nonblank string. Empty or whitespace-only descriptions block fallback. The app
window title cannot fill in a missing Page definition. Prefer an explicit
description of what the Page does. Keep input fields under `schema.data` and
list mandatory names in that object's `required` array.

```json
{
  "description": "Displays weather for a city.",
  "schema": {
    "data": {
      "type": "object",
      "properties": {
        "city": { "type": "string" },
        "temperature": { "type": "number" }
      },
      "required": ["city", "temperature"]
    }
  }
}
```

Keep `description` observable and define every required input in `schema.data`.

## Multi-file Page

For the route `pages/weather/index`, create all four files together:

```text
pages/weather/
├── index.json
├── index.wxml
├── index.wxss
└── index.js
```

`index.json` contains Page configuration and render-input metadata:

```json
{
  "navigationBarTitleText": "Weather",
  "description": "Displays weather for a city.",
  "schema": {
    "data": {
      "type": "object",
      "properties": {
        "city": { "type": "string" },
        "temperature": { "type": "number" }
      },
      "required": ["city", "temperature"]
    }
  }
}
```

`index.wxml` contains the Page template. It does not need an outer `<page>` block:

```xml
<view class="weather">
  <text>{{city}}</text>
  <text>{{temperature}}°C</text>
</view>
```

`index.wxss` contains Page-local styles:

```css
.weather {
  display: flex;
  flex-direction: column;
  padding: var(--spacing-md);
}
```

`index.js` default-exports Page state, lifecycle, and handlers:

```javascript
export default {
  data: {
    city: '',
    temperature: 0,
  },
  onLoad(query) {
    this.setData({ city: query.city || this.data.city });
  },
};
```

The four filenames must share the same basename. TypeScript pages use `index.ts` in place of `index.js`. The corresponding `app.json` route remains extensionless: `"pages/weather/index"`.

## Single-file `.ink`

```html
<script def>
{
  "navigationBarTitleText": "Weather",
  "description": "Displays the weather for a city."
}
</script>

<script setup>
export default {
  data: { city: 'Hangzhou' },
};
</script>

<page>
  <view class="page"><text>{{city}}</text></view>
</page>

<style>
.page { display: flex; }
</style>
```

- `<script def>` contains JSON configuration, not executable JavaScript.
- `<script setup>` contains one default-exported logic object.
- Use `<page>` for a Page, `<widget>` for a Widget, or `<template>` for a custom component. Set `"component": true` in a custom component's definition and use `<slot>` in its template to accept projected content.
- `<style>` contains page-local WXSS/CSS.

## Data Binding and the Current Tree

Patch only changed fields with `setData(patch, callback?)`. Its callback may call
`setData()` again; query current nodes there when work depends on the update.
Array `.length` bindings are supported.

Each `ink:for` iteration has its own item/index scope. Name nested-loop variables
explicitly when outer values are needed. On a node with both `ink:for` and
`ink:if`, the condition evaluates in the current item's scope. Keep
`ink:if` / `ink:elif` / `ink:else` branches adjacent. Inactive branches are absent
from the rendered tree; `hidden="{{isHidden}}"` retains the node and binds a
boolean visibility state. After list, condition, or attribute updates, query the
current tree rather than retaining an Entity removed by a condition.

## Named WXML templates

From 0.22.0, put a reusable fragment at the top level of a WXML file such as `templates/fare.wxml`.

```xml
<template name="fare"><text>{{currency}} {{amount}}</text></template>
```

In each consuming Page, import at the top level of the WXML (inside the `<page>` block in an SFC) and pass the values the fragment needs.

```xml
<import src="/templates/fare.wxml" />
<template is="fare" data="{{currency: unit, amount: price}}" />
```

Only `data` supplies local fields. Omit it for an empty scope or pass a matching object via `data="{{fareInfo}}"` or `data="{{...fareInfo}}"`. A bound `is="{{layout}}"` can select the name. Unknown names and recursion produce no content. A leading slash starts at the package root. Relative imports start beside the importing file. Imports bring in only the file's top-level named definitions. Local definitions win, then the first import of a name. Use a component for independent state and lifecycle. Reserve `<template for>` for [single-file Source updates](#single-file-source-region-updates).

## Widget Development

AIUI supports two Widget families on Rokid Glasses:

| Family | Occupied grid cells | Current Glasses size |
| --- | ---: | ---: |
| `1x1` | 1 | `239 × 140` |
| `1x2` | 2 adjacent cells | `480 × 140` |

Rokid Glasses provide four Widget grid cells. `family` is a size category, not a fixed canvas contract. Use Flexbox, percentages, available space, padding, and content-driven sizing. Never hardcode a Widget root to `239px × 140px`.

Declare the Widget in `app.json`. When using `assets/minimal-widget.ink`, add
its matching `app.json.widgets` entry before packaging:

```json
{
  "widgets": [
    {
      "path": "widgets/weather/index",
      "family": "1x2",
      "placement": "overlay",
      "displayName": "Weather",
      "description": "Shows current weather."
    }
  ]
}
```

The same family must appear in the Widget file:

```html
<script def>
{ "widget": { "family": "1x2" } }
</script>

<script setup>
export default {
  data: { temperature: 24 },
  refresh() {
    this.setData({ temperature: this.data.temperature + 1 });
  },
};
</script>

<widget>
  <view class="widget" bindtap="refresh">
    <text>{{temperature}}°C</text>
  </view>
</widget>

<style>
.widget {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>
```

Widget callbacks are `onCreate(options)`, `onAttach()`, `onDetach()`, and `onDestroy()`. Attach and detach may repeat. Widgets do not use Page lifecycle callbacks or Page-only `enableWorldAwareness()` and `finish()`.

`displayName` and `description` are required default metadata. `placement` is
`persistent` by default; use `overlay` for a temporary Widget opened through
`window.open()`. Keep `placement` in `app.json`, not the Widget `<script def>`.
For localized metadata, add `app.<BCP-47-locale>.json` at the project root with
`locale` and a `widgets` object keyed by Widget path. Override only
`displayName` and `description`; missing translations fall back to `app.json`.
`onAttach()` and `onDetach()` may run as overlays appear and disappear. Keep
one-time initialization in `onCreate(options)`; do not rely on retaining an instance
after closing the overlay.

Open a declared `overlay` Widget with:

```javascript
window.open('widgets/weather/index?city=hangzhou', '_widget');
```

The path must match the declared Widget. Query parameters reach `onCreate(options)`
as strings, such as `options.city`; no parameters produces `{}`.
This API currently opens Widgets only, not other Pages. Close a completed
overlay with `window.close()`. Do not assume its instance survives closing.

## Permissions

Declare only capabilities the agent uses in `app.json.permissions`:

| Permission | Purpose |
| --- | --- |
| `INTERNET` | Declare for network operations even though enforcement varies by API. |
| `MEDIA_CONTENT_CONTROL` | Request [read-only system playback information](./apis/media.md#system-playback) from a foreground interaction. |
| `GEOLOCATION` | Get the current location or watch position changes. |
| `CAMERA` | Access the camera and capture images or video. |
| `RECORD_AUDIO` | Access the microphone and capture audio. |
| `READ_MEDIA_IMAGES` / `READ_MEDIA_AUDIO` | List and read image / audio library assets. |
| `CREATE_MEDIA_IMAGES` / `CREATE_MEDIA_AUDIO` | Create image / audio library assets. |

Restart the agent after editing this list. Playing a bundled file needs no media-library or system playback permission. Query a supported permission with `navigator.permissions.query({ name })` to observe its state without prompting. Use the capability itself to request access.

Names are case-sensitive. Unrecognized names grant no capability, and an API
that requires an undeclared permission fails. A manifest declaration does not
grant operating system permission; handle denial and unavailable hardware at
the API call.

Speech recognition has no separate `SPEECH_RECOGNITION` permission. Microphone
capture still requires `RECORD_AUDIO`; external-audio recognition sessions do
not open the microphone themselves.

## Agent Worker Development

Agent Workers are non-visual scripts for temporary shared state or one-time work. They are not Web Workers.

```json
{
  "agentWorkers": [{
    "name": "sync",
    "script": "workers/sync.js",
    "trigger": { "type": "open" },
    "lifetime": "foreground"
  }]
}
```

| Field | Contract |
| --- | --- |
| `name` | Required, non-empty, and unique in the agent. |
| `script` | Required project-relative `.js` or `.ts`; no URL, absolute path, `..`, or backslash. |
| `trigger` | Required; currently only `{ "type": "open" }`. Only one open-trigger Worker is allowed. |
| `lifetime` | Required: `instant` or `foreground`. `background` is reserved and invalid. |

Opening a Page or Widget invokes `onOpen(event)`. Register async work before the callback returns:

```javascript
export default {
  refreshPromise: null,
  onOpen(event) {
    event.waitUntil(this.ensureRefreshed());
  },
  ensureRefreshed() {
    if (!this.refreshPromise) {
      this.refreshPromise = this.refresh().finally(() => {
        this.refreshPromise = null;
      });
    }
    return this.refreshPromise;
  },
  async refresh() {
    this.latestStatus = 'ready';
  },
};
```

Making `onOpen()` async does not automatically extend the event. A running Worker retains values on `this`; values reset when it stops. Persist durable state in storage.

Workers provide timers, Promise, `console`, `performance`, `fetch`, `WebSocket`, URL/text encoding (including `TextEncoderStream` and `TextDecoderStream`), Web Crypto, WebAssembly, and project ES modules. They do not provide Page/Widget objects, `window`, `document`, routing, rendering, or media capture.

## Modules, Components, and Resources

- Declare custom components in `usingComponents`; use absolute project paths for shared components.
- Reference a concrete component file: `/components/card/index` can resolve `index.ink`, but `/components/card` does not automatically search for that directory entry. Missing entry, script, or configuration files fail loading.
- Component `lifetimes.ready()` runs once after a frame containing that component is presented. Dynamically mounted components wait for their own frame; updates, moves, and redisplay do not repeat ready. A component removed before presentation receives no late ready callback.
- Resolve relative ES module imports from the importing file. Extensionless imports try `.js`, then `.ts`.
- In Pages and Widgets, relative asset URLs resolve from the entry file's directory. Use package-root paths such as `/assets/icon.png` for shared assets, especially in reusable components. A leading slash refers to the package root.
- Image, video, Lottie, and `AudioPlayer` sources support HTTP and HTTPS in addition to packaged paths. Prefer these forms for portability. Lottie JSON resolves referenced images relative to the animation file or URL.
- Without import attributes, image, audio, video, and WebAssembly asset modules default-export a `Blob` and expose `mimeType` and `path` as named exports. Use `path` for a string `src` and call `arrayBuffer()` on the `Blob` to read its bytes. For supported formats, `with { type: 'image' }` yields `ImageData` and `with { type: 'sound' }` yields `Sound`.
- For bundled fonts, follow the [WXSS font registration guide](./wxss.md#bundled-fonts).
- Prefer source paths and the project packaging workflow; do not assume direct access to arbitrary device files.

To support AIUI 0.22.0, import the named `path` export in `pages/index/index.ink`. Assign `tone` to `AudioPlayer.src` and bind `clip` to the `src` of `<video>`.

```javascript
import { path as tone } from '../../assets/tone.mp3';
import { path as clip } from '../../assets/clip.mp4';
```

Starting in AIUI 0.22.1, you can replace both lines with these typed imports. Each default export is a playback source string. On 0.22.0, these imports prevent the source preview from starting even if you omit `progressive`.

```javascript
import tone from '../../assets/tone.mp3' with { type: 'audio' };
import clip from '../../assets/clip.mp4' with { type: 'video', progressive: 'prefer' };
```

AIUI 0.22.1 adds the optional `progressive: 'prefer'` hint to `type: 'audio'` and `type: 'video'` imports. It requests progressive playback optimization for packaged AAC-LC M4A or H.264 MP4 files. Use the same `src` binding with or without the hint.

0.22.0 can already play progressively packaged media. Source import syntax and package delivery are separate. Match the type to the file, omit the hint or use exactly `'prefer'`, and keep ordinary imports when you need bytes. Verify playback after packing as well as in source preview.

TypeScript wildcard declarations describe the ordinary default as `Blob` even when the **typed** runtime default is a string. Use named `path` directly or apply `String(tone)` to a typed default. Converting an ordinary Blob to a string does not produce a source path.

## TypeScript and WebAssembly

The runtime strips supported TypeScript syntax and executes the remaining JavaScript. It supports interfaces, type aliases, annotations, generics, `as`, `satisfies`, and standalone `import type`. Run type checking separately. TSX, class `implements`, `enum`, and `namespace` / `module` declarations are unsupported, including type-only namespaces. Use a plain object with `as const` and a union type for enum-like values.

Use separate declarations for types and values from the same module. Inline type specifiers such as `import { type Mode, value } from './mode'` are rejected.

```typescript
import type { Mode } from './mode';
import { value } from './mode';
```

An unsupported declaration in a statically imported dependency prevents the Page script from running. For `Failed to execute page`, look for `Unsupported TypeScript feature` with the module path and source position.

Import a packaged `.wasm` asset as a `Blob` and pass `await wasmBlob.arrayBuffer()` to `WebAssembly.instantiate()`. To reuse a compiled `WebAssembly.Module`, call `instantiate(module)`. `validate()` and `compile()` accept bytes.

## Accelerating TypeScript

For repeated numeric loops or supported Canvas 2D operations, keep the source as a `.ts` module or `<script setup lang="ts">` until the runtime processes it. Import `offload` from `'ink:compiler'`. Pass a direct `function` expression to `offload(function (...) { ... })`, with an optional name. Existing function references and arrow functions cause a compilation error. Alternatively, make `@offload` the only decorator on a public instance or static method with a non-computed name.

Calls remain synchronous. Pass dependencies as arguments and avoid `this`, captured values, and custom helper calls in the marked body. Numeric loops can use `Float32Array` or `Float64Array`, including in Agent Workers. Default `auto` falls back to JavaScript. In `require` mode, an unsupported body fails compilation and a call that cannot accelerate throws `OffloadUnsupportedError`. Select it with `@offload({ mode: 'require' })` or the second argument to `offload()`. Measure representative workloads and keep each synchronous call within the runtime's execution limit.

## Single-File Source Region Updates

Only a single-file Source delivered through an update-capable input can use named regions: `<?start name="forecast"> ... <?end>` or a marker in the initial Page, followed by top-level `<template for="forecast"> ... </template>` updates. Provide initialization before updates and reinsert markers to update a region again. Updates keep the Page instance, data, and nodes outside the region; replaced nodes are recreated, so re-query them. They cannot add setup scripts or component declarations. Use `setData()` for value updates. This is not an API for ordinary directory or AIX package Pages.

Conditional `ink:if` components are detached when hidden and recreated when shown; local state is not preserved across new instances. Release timers and listeners in `detached` and keep persistent state outside the conditional component.
