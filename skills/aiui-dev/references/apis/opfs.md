# Agent-private File Storage

Use `navigator.storage.getDirectory()` for persistent files separate from `localStorage` and wx key-value storage. Catch `NotSupportedError` when file storage is unavailable. This API exposes a subset of browser OPFS.

```javascript
const root = await navigator.storage.getDirectory();
const file = await root.getFileHandle('draft.txt', { create: true });
const writer = await file.createWritable();
await writer.write('Hello AIUI');
await writer.close();
const snapshot = await file.getFile();
console.log(snapshot.name, snapshot.size);
```

- `navigator.storage.estimate()` resolves to `{ usage, quota }` in bytes. `persisted()` and `persist()` resolve to booleans.
- Directory handles expose `kind`, `name`, `getDirectoryHandle(name, { create? })`, `getFileHandle(name, { create? })`, and `removeEntry(name, { recursive? })`. Iterate handles synchronously with `keys()`, `values()`, `entries()`, or `for...of` for name/handle pairs.
- `file.getFile()` returns a Blob snapshot with `name` and `lastModified`. Obtain a fresh snapshot after writing. Use `await snapshot.arrayBuffer()` to read its bytes.
- A writer accepts strings, Blobs, and binary values through `write(value)`. Use `seek(position)` and `truncate(size)` for byte offsets and lengths. Await `close()` to commit buffered writes.
