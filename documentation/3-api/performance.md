# 性能测量
<!-- aiui-stability: module=2 -->

`performance` 用于测量代码运行时间和记录关键时间点。它适合定位“哪一步比较慢”，不用于获取当前日期或 Unix 时间戳。

## 测量一段代码

简单场景可以直接比较两次 `performance.now()`：

```javascript
const start = performance.now();
await loadData();
const duration = performance.now() - start;

console.log(`加载耗时 ${duration.toFixed(2)} ms`);
```

## 记录跨步骤耗时

使用 `mark()` 标记开始和结束位置，再用 `measure()` 生成一条测量记录：

```javascript
performance.mark('load-start');
await loadData();
performance.mark('load-end');

const measure = performance.measure('load-data', 'load-start', 'load-end');
console.log(measure.duration);

performance.clearMarks();
performance.clearMeasures();
```

如果需要稍后统一分析，可以通过 `getEntriesByType('measure')` 读取所有测量记录。

## 查看应用内存估算

```javascript
const result = await performance.measureUserAgentSpecificMemory();
console.log(`当前估算内存：${result.bytes} bytes`);
```

返回值是当前应用内存占用的估算，适合观察变化趋势，不应当视为设备的全部内存占用。

## 监听耗时记录

用 `PerformanceObserver` 成批接收标记和耗时记录。回调在待处理的 Promise 微任务后异步执行。需要读到订阅前仍保留的某类条目时，使用 `buffered: true`。

```javascript
const observer = new PerformanceObserver((list) => {
  for (const entry of list.getEntriesByType('measure')) {
    console.log(entry.name, entry.duration);
  }
});
observer.observe({ type: 'measure', buffered: true });
// Call observer.disconnect() when finished.
```

## API Reference

### `performance.now()`

返回相对于高精度时间源的毫秒数。

### `performance.timeOrigin`

当前性能时间线的起始时间，单位为毫秒。

### `performance.mark(name, options?)`

添加并返回一个 `PerformanceMark`。`options.startTime` 可以指定时间，`options.detail` 可以附带自定义数据。

### `performance.measure(name, startOrOptions?, endMark?)`

添加并返回一个 `PerformanceMeasure`。可以传入开始、结束标记名，也可以通过对象形式设置 `start`、`end`、`duration` 和 `detail`。

### 查询和清理记录

| 方法 | 说明 |
| --- | --- |
| `getEntries()` | 返回时间线中的全部记录。 |
| `getEntriesByType(type)` | 按 `entryType` 查询记录，例如 `mark` 或 `measure`。 |
| `getEntriesByName(name, type?)` | 按名称和可选类型查询记录。 |
| `clearMarks(name?)` | 清除指定名称或全部标记。 |
| `clearMeasures(name?)` | 清除指定名称或全部测量记录。 |

### `PerformanceEntry`

每条记录都包含 `name`、`entryType`、`startTime`、`duration`，并支持 `toJSON()`。`PerformanceMark` 还包含 `detail`，其 `duration` 固定为 `0`；`PerformanceMeasure` 也可以包含 `detail`。

### `performance.measureUserAgentSpecificMemory()`

返回 `Promise<MemoryMeasurement>`。结果包含总字节数 `bytes` 和分项信息 `breakdown`。

### `PerformanceObserver`
<!-- aiui-stability: module=1.2 -->

#### `new PerformanceObserver(callback)`

可在 Page 或 Agent Worker 中使用，调用 `callback(list, observer, options)`。首次投递可能通过 `options.droppedEntriesCount` 报告因时间线达到上限而移除的已订阅类型条目数量。

内置 `performance` 模块导出的构造器与全局构造器相同。每个观察器订阅所在 Realm 的全局时间线。

#### `supportedEntryTypes`

冻结的列表，包含 `'mark'` 和 `'measure'`。

#### `observe(options)`

用 `{ entryTypes }` 指定多种类型，或用 `{ type, buffered? }` 指定单一类型。选项无效或冲突会抛出 `TypeError`。同一观察器换用另一种选项形式时抛出 `InvalidModificationError`，断开后也一样。

- `observe({ entryTypes })` 会把订阅替换为可迭代对象中的受支持类型。如果没有选中任何受支持的类型，则保留现有订阅。
- `observe({ type, buffered? })` 添加或更新单个受支持类型。每次设置 `buffered: true` 时，也会将该类型仍保留的条目加入队列。

#### `takeRecords()`

按入队顺序返回记录并清空队列，保留订阅。

#### `disconnect()`

停止订阅并丢弃待投递条目。再次订阅时沿用原来的选项形式。清除性能时间线后，已加入观察器队列的条目仍可投递。

### `PerformanceObserverEntryList`

#### `getEntries()`、`getEntriesByType(type)` 与 `getEntriesByName(name, type?)`

读取本次回调中的条目，可按类型或名称筛选。条目与 `performance.mark()` 和 `performance.measure()` 返回的原对象相同，结果按 `startTime` 排序。
