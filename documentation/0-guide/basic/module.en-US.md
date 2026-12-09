# Modules

Use ES modules (ESM) to share functions across pages, components, and Agent Workers. Put common logic in a separate `.js` or `.ts` file, use `export` to expose it, and use `import` where you need it.

## Share a function between two files

Create `format.js` in your page directory.

```javascript
export function formatCount(count) {
  return `Count: ${count}`;
}
```

Import it in the page script in the same directory. Open the page and look for `Count: 3` in the console.

```javascript
import { formatCount } from './format.js';

export default {
  onLoad() {
    console.log(formatCount(3));
  },
};
```

With no extension, `./format` checks `format.js`, `format.ts`, `format/index.js`, and `format/index.ts` in that order. An explicit extension resolves to the named file. If the module cannot be found, check the relative path and extension first.

## Load a module on demand

Put the import in an async method triggered by a user action to load the module when that action needs it.

```javascript
export default {
  async showCount() {
    const { formatCount } = await import('./format.js');
    console.log(formatCount(3));
  },
};
```

## Use TypeScript or an npm package

Import `.ts` modules directly. The runtime supports erasable TypeScript syntax, and your development tools handle type checking. Use separate `import type` and `import` statements for types and runtime values. See the [module reference](/AIUI/framework/open-agent-format-module) for supported syntax.

After installing an npm package with an ESM entry point in the project root, import it by name, for example `import { formatMessage } from '@demo/ui'`. See the [package guide](/AIUI/framework/open-agent-format-packages) for entry points, subpaths, and an installation example.

Use `import` for bundled images and `.wasm` files as well. A `.wasm` import returns a `Blob` you can pass to `WebAssembly.instantiate()`. See [assets](/AIUI/framework/open-agent-format-assets) for supported file types.
