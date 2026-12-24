# Modules

AIUI supports ES Modules for organizing code, reusing utilities, and managing static asset imports.

AIUI can import `.ts` files directly. The runtime supports a subset of erasable TypeScript syntax.

## Exporting And Importing

Modules can export functions, objects, or variables using standard ES Module syntax:

```javascript
// utils.js
export const formatTime = date => {
  return date.toISOString();
};

export default {
  sayHello: () => console.log('Hello')
};
```

Then import and use them in a page or component:

```javascript
import { formatTime } from '../../utils.js';
import myLib from '../../lib.js';

export default {
  onLoad() {
    console.log(formatTime(new Date()));
    myLib.sayHello();
  }
};
```

When the extension is omitted, the runtime tries `.js` first and then `.ts`.

## Using TypeScript

Before executing a module, the AIUI runtime strips supported type syntax and runs the remaining JavaScript. Supported forms include `interface` declarations, `type` aliases, type annotations, generic type parameters and arguments, `as` assertions, `satisfies` expressions, and standalone `import type` declarations. The runtime does not type-check modules or support TSX.

The runtime rejects inline type specifiers such as `import { type Mode, value } from './mode'`. To import a type and a value from the same module, use separate declarations.

```typescript
import type { Mode } from './mode';
import { value } from './mode';
```

The runtime also rejects `implements` clauses on classes, `enum` declarations, and all `namespace`/`module` declarations, even those containing only types. For enum-like values, use a plain object with a union type.

```typescript
export const Mode = { A: 1, B: 2 } as const;
export type Mode = (typeof Mode)[keyof typeof Mode];
```

If a statically imported dependency of a page contains an unsupported declaration, the module fails to compile and the page script cannot execute. If you see `Failed to execute page`, look for `Unsupported TypeScript feature` in the logs to find the module path, position, and unsupported syntax.

Set up TypeScript in your project for type checking, editor completion, and global API hints.

First install TypeScript and the AIUI type package:

```bash
npm install -D typescript @yodaos-pkg/ink-env
```

Then create a minimal `tsconfig.json` in the project root:

```json
{
  "compilerOptions": {
    "target": "ES2020",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "strict": true,
    "noEmit": true,
    "types": ["@yodaos-pkg/ink-env"]
  },
  "include": ["**/*.ts"]
}
```

The `types` field explicitly pulls in the base declarations from `@yodaos-pkg/ink-env`, so your editor and `tsc` can recognize runtime APIs such as `PageInstance`, `ComponentInstance`, and `wx`.

```typescript
// helpers.ts
export function formatCount(count: number): string {
  return `Count: ${count}`;
}
```

```typescript
// pages/index/index.ts
import { formatCount } from './helpers';

const page: PageInstance = {
  data: {
    title: formatCount(1)
  },
  onLoad() {
    wx.showToast({ title: this.data.title });
  }
};

export default page;
```

If you only want these declarations for one project, you can keep `@yodaos-pkg/ink-env` in that project's own `tsconfig` rather than exposing it through a broader editor-wide setup.

## Using WebAssembly

`.wasm` files are treated as asset modules, so the default export is a `Blob`. In practice, you compile source code to `.wasm` with Rust or another standard WebAssembly toolchain, then import it the same way as other assets in AIUI modules.

Here is a minimal Rust example. Start by creating a library crate and adding the WebAssembly target:

```bash
cargo new --lib math-wasm
rustup target add wasm32-unknown-unknown
```

Then change `src/lib.rs` to:

```rust
#[unsafe(no_mangle)]
pub extern "C" fn add(left: i32, right: i32) -> i32 {
    left + right
}
```

Compile the `.wasm` file with Rust:

```bash
cargo build --target wasm32-unknown-unknown --release
```

Once the build finishes, copy the artifact into your project assets, for example:

```bash
cp target/wasm32-unknown-unknown/release/math_wasm.wasm ../aiui-app/assets/math.wasm
```

Then import and instantiate it in an AIUI module:

```javascript
import wasmBlob, { mimeType, path } from '../assets/math.wasm';

export default {
  async onLoad() {
    const buffer = await wasmBlob.arrayBuffer();
    const { instance } = await WebAssembly.instantiate(buffer);

    console.log(mimeType); // application/wasm
    console.log(path);
    console.log(instance.exports.add(1, 2)); // 3
  }
};
```

The same import flow works for larger Rust crates too, as long as the final artifact is a standard `.wasm` file.

## Asset Modules

AIUI also supports importing images, audio, video, and WebAssembly assets through ESM. An ordinary import (without import attributes) default-exports a `Blob` and exposes `mimeType` and `path` as named exports. Use the `Blob` with `arrayBuffer()`, or pass its bytes to `setBuffer()` where audio playback supports the format; it is not directly assignable to a player's string `src`.

```javascript
import icon, { mimeType, path } from '../assets/icon.png';

console.log(icon instanceof Blob);
console.log(mimeType);
console.log(path);
```

The currently supported default asset types include:

- Images: `.png`, `.jpg`, `.jpeg`, `.webp`, `.svg`, `.gif`, `.bmp`
- Audio: `.wav`, `.mp3`, `.ogg`, `.m4a`, `.aac`, `.flac`, `.pcm`
- Video: `.mp4`
- WebAssembly: `.wasm`

In addition to the default export, asset modules also expose `mimeType` and `path` as named exports. A `.mp4` asset has the MIME type `video/mp4`.

## Typed Asset Imports

When you need explicit runtime materialization, import attributes can be used to get more specific objects:

```javascript
import icon from '../assets/icon.png' with { type: 'image' };
import click from '../assets/click.wav' with { type: 'sound' };

console.log(icon instanceof ImageData);
console.log(click instanceof Sound);
```

In this mode:

- `type: 'image'` only works with image assets and returns `ImageData`
- `type: 'sound'` only works with audio assets and returns `Sound`
- `type: 'audio'` and `type: 'video'` work with audio and video assets and return a playback source string
- Unsupported types or mismatched asset types cause module loading to fail

The default exports of `with { type: 'audio' }` and `with { type: 'video' }` are playback source strings that can be assigned directly to `AudioPlayer.src` or `<video src>`, both in source preview and after packaging. The following example shows the difference between ordinary and typed imports:

```javascript
import clip from '../assets/clip.mp4' with { type: 'video', progressive: 'prefer' };
import tone from '../assets/tone.mp3' with { type: 'audio' };
import clipBlob from '../assets/clip.mp4'; // ordinary import: Blob

console.log(clipBlob instanceof Blob); // true
// clip and tone are playback source strings.
```

`clipBlob` remains a `Blob`: use `arrayBuffer()` or `setBuffer()` where the format is supported, but do not use it as a string `src`. `clip` and `tone` are playback source strings that can be assigned directly to `AudioPlayer.src` or `<video src>`.

In TypeScript, when a string is required, use `String()` on the typed default export or the named `path` export.

```ts
import tone from '../assets/tone.mp3' with { type: 'audio' };

player.src = String(tone); // or use the named `path` export
```

## Prepare media for progressive playback

`progressive: 'prefer'` is an optional hint for `type: 'audio'` and `type: 'video'` imports that helps optimize packaged playback. Whether or not you include it, pass the default export directly to `AudioPlayer.src` or `<video src>`. The hint applies to H.264 MP4 and AAC-LC M4A.

## Notes

- Module support can be used in pages, components, and other reusable logic files
- Shared logic is best extracted into standalone modules to keep page files focused
- Prefer components for reusable UI structure, and modules for reusable logic or assets

See [Assets](/AIUI/framework/open-agent-format-assets) for component `src`, relative-path, application-root, and network-asset rules.

For synchronous construction, JavaScript imports, Memory/Table/Global, streaming response helpers, and resource limits, see [WebAssembly](/AIUI/api/webassembly). Reuse a compiled Module with `instantiate(module)`; `validate()` and `compile()` accept bytes only.
