# 模块化

用 ES Modules（ESM）在页面、组件和 Agent Worker 之间复用函数。把公共逻辑放在独立的 `.js` 或 `.ts` 文件中，通过 `export` 导出，再在使用它的文件中通过 `import` 引入。

## 在两个文件之间复用函数

在页面目录新建 `format.js`。

```javascript
export function formatCount(count) {
  return `Count: ${count}`;
}
```

在同一目录的页面脚本中导入它。打开页面后，控制台应输出 `Count: 3`。

```javascript
import { formatCount } from './format.js';

export default {
  onLoad() {
    console.log(formatCount(3));
  },
};
```

如果省略扩展名，`./format` 会依次查找 `format.js`、`format.ts`、`format/index.js`、`format/index.ts`。显式指定扩展名时会查找对应文件。遇到找不到模块的错误，先检查相对路径和扩展名。

## 在需要时加载模块

把导入放进用户触发的异步方法，可以将模块加载推迟到实际使用时。

```javascript
export default {
  async showCount() {
    const { formatCount } = await import('./format.js');
    console.log(formatCount(3));
  },
};
```

## 使用 TypeScript 或 npm 包

可以直接导入 `.ts` 模块。运行时支持可擦除的 TypeScript 类型语法，类型检查由开发工具完成。类型和运行时值分别用 `import type` 和 `import` 导入。具体支持范围见[模块参考](/AIUI/framework/open-agent-format-module)。

在项目根目录安装带 ESM 入口的 npm 包后，可以用包名导入，例如 `import { formatMessage } from '@demo/ui'`。包的入口、子路径和安装示例见 [Package 指南](/AIUI/framework/open-agent-format-packages)。

包内图片和 `.wasm` 文件也可通过 `import` 加载。例如，将 `.wasm` 文件作为 `Blob` 导入后，可以交给 `WebAssembly.instantiate()`。支持的资源类型见[资源](/AIUI/framework/open-agent-format-assets)。
