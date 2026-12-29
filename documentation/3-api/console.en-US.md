# Console
<!-- aiui-stability: module=2 -->

AIUI provides a set of console logging APIs that follow Web standards. Developers can output information during debugging through the global `console` object.

## Print Variables of Different Types

`console` automatically formats complex types such as objects, arrays, functions, and Promises.

```javascript
console.log("Hello AIUI");
console.info({ id: 1, name: "Agent" });
console.warn(["apple", "banana", "cherry"]);
console.error(new Error("Something went wrong"));

// 打印 Promise 状态
const p = Promise.resolve(42);
console.log(p); // Promise { <resolved> }
```

## Use Log Groups

```javascript
console.group("初始化阶段");
console.log("加载配置...");
console.log("连接服务器...");
console.groupEnd();

console.log("主流程继续执行");
```

## Notes

- **Object depth**: When printing deeply nested objects, the console shows up to 4 levels by default. Anything deeper is displayed as `[Object]`.
- **Inspector support**: If Inspector is enabled, log messages are also sent to the debugging tools.

## Log an assertion failure

`console.assert()` helps inspect unexpected state during debugging. For example, call `console.assert(items.length > 0, 'Expected an item')`.

The current formatting rules are:

- A falsey or omitted condition logs an error whose message starts with `Assertion failed`.
- If the first detail is a string, the console appends it after a colon and a space.
- The console formats any remaining details as separate values.
- A truthy condition skips logging.
- The call returns `undefined` and execution continues.
- You can save the global `console.assert` function and call it directly.

```javascript
console.assert(queue.length > 0, 'Expected a queued item', { length: queue.length });
```

## API Reference

### Entry Points

The global `console` object is available in a Page and an Agent Worker. You can also import the `Console` constructor from the built-in `console` module:

```javascript
console.log('hello');
```

```javascript
import { Console } from 'console';
const logger = new Console();
```

### API Description

#### Logging

These methods print log messages at different levels to the console.

- **`console.log(...args)`**: Prints a normal log message (Info level).
- **`console.info(...args)`**: Prints an informational message (Info level).
- **`console.warn(...args)`**: Prints a warning message (Warn level).
- **`console.error(...args)`**: Prints an error message (Error level).
- **`console.debug(...args)`**: Prints a debug message (Debug level).

#### Grouping

Used to create hierarchical groups in console output.

- **`console.group(...args)`**: Creates a new log group. Subsequent log output is indented.
- **`console.groupEnd()`**: Ends the current log group and reduces the indentation level.

### `console.assert(condition?, ...args)`

Logs an error whose message begins with `Assertion failed` when the condition is falsey or omitted. If the first detail is a string, the console appends it after a colon and space; any remaining details are formatted as separate values. A truthy condition skips logging. Returns `undefined`.
