# Storage

Use `localStorage` for small settings and page state. Use the Origin Private File System (OPFS) for drafts, media, and other files. Both forms of storage are scoped to the agent.

## Save and restore a preference

Run this code from the page method that saves settings. Read the same key the next time the page opens. This example saves and logs the theme, with a fallback for a missing key.

<!-- aiui-api-style default=web -->

**Web**

```javascript api-style=web
localStorage.setItem('theme', 'dark');
const theme = localStorage.getItem('theme') ?? 'light';
console.log(theme);
```

**wx**

```javascript api-style=wx
wx.setStorageSync('theme', 'dark');
const theme = wx.getStorageSync('theme') ?? 'light';
console.log(theme);
```

<!-- /aiui-api-style -->

`localStorage` stores strings. Use `JSON.stringify()` and `JSON.parse()` to store and restore objects. wx storage accepts JSON-serializable objects directly and also offers callback-based `wx.setStorage()` and `wx.getStorage()` methods. See the [localStorage API](/AIUI/api/storage-api) for details.

## Save a draft file

Run this example in an async page method. Call `close()` to commit the write, then read the file back and check the console for the draft contents.

```javascript
const root = await navigator.storage.getDirectory();
const handle = await root.getFileHandle('draft.txt', { create: true });
const writer = await handle.createWritable();
await writer.write(new Blob(['AIUI draft'], { type: 'text/plain' }));
await writer.close();

const file = await handle.getFile();
console.log(await file.text());
```

Pages and Agent Workers in the same agent share its OPFS tree. If a write fails, keep the edits on the page and give the user a way to retry. See the [OPFS API](/AIUI/api/storage-opfs) for directory traversal, file removal, and quota checks.
