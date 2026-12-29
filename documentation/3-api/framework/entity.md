# Entity
<!-- aiui-stability: module=2 -->

`Entity` 表示 AIUI 页面实体树中暴露出来的节点包装对象。

当你需要读取某个节点的属性、访问它的 `dataset`，或者继续在该节点子树内做查询时，就会用到 `Entity`。

## 如何拿到 `Entity`

`Entity` 不能直接通过构造函数创建，通常来自页面级或实体级查询。

```javascript
const title = page.querySelector('.title');
const items = page.querySelectorAll('.item');
const first = items.item(0);
```

当前行为：

- `new Entity()` 会直接抛错
- `page.querySelector(selector)` 返回 `Entity` 或 `null`
- `page.querySelectorAll(selector)` 返回 `EntityList`
- `entity.querySelector(selector)` 只在当前实体的子树内继续查询

## 控制滚动位置

查询到 `scroll-view` 后，可以读取当前位置和内容尺寸，也可以立即或平滑滚动：

```javascript
const list = page.querySelector('#results');

console.log(list.scrollTop, list.scrollHeight);

const result = await list.scrollTo({
  top: list.scrollHeight,
  behavior: 'smooth'
});

if (result.interrupted) {
  console.log('滚动被新的操作打断');
}
```

`scrollTo()` 移动到指定位置，`scrollBy()` 在当前位置基础上移动一段距离。通过代码改变滚动位置时，会触发与用户滚动相同的 `scroll` 和 `scrollend` 事件，监听端不需要区分来源。事件用法和数据字段请参阅 [`scroll-view`](/AIUI/components/scroll-view)。

对于会产生事件的滚动序列，`scrollTo()` 或 `scrollBy()` 返回的 Promise 会在 `scrollend` 派发后完成，因此从 `await` 后继续执行时可以读取最终位置。无位移操作不派发事件，但 Promise 仍会完成。用户操作或后续滚动命令可能打断平滑滚动，此时返回结果的 `interrupted` 为 `true`。

## 查找元素所属的卡片

在 Page 回调中可以用 `closest()` 查找图标所属的卡片，再用 `matches()` 检查卡片状态。

```javascript
const icon = this.querySelector('.card .icon');
const card = icon?.closest('.card');
if (card?.matches('[selected]')) {
  console.log(card.dataset.id);
}
```

## API Reference

### 实例成员

| 成员 | 类型 | 说明 |
| :--- | :--- | :--- |
| `entity.entityId` | `number` | 实体 id |
| `entity.tagName` | `string` | 当前实体的标签名 |
| `entity.attributes` | `Object` | 当前实体属性的快照对象 |
| `entity.dataset` | `DOMStringMap` | 基于 `data-*` 属性的映射视图 |
| `entity.scrollTop` / `scrollLeft` | `number` | 当前纵向或横向滚动位置，可读写 |
| `entity.scrollWidth` / `scrollHeight` | `number` | 可滚动内容的宽度或高度，只读 |
| `entity.clientWidth` / `clientHeight` | `number` | 当前可视区域的宽度或高度，只读 |
| `entity.scrollBottom` | `number` | 距离内容底部的剩余距离，只读 |
| `entity.isAtBottom` | `boolean` | 是否已经滚动到底部，只读 |
| `entity.scrollTo(x, y)` | `Promise<EntityScrollResult>` | 滚动到指定坐标 |
| `entity.scrollTo(options?)` | `Promise<EntityScrollResult>` | 使用坐标和动画方式滚动到指定位置 |
| `entity.scrollBy(x, y)` | `Promise<EntityScrollResult>` | 在当前位置基础上滚动 |
| `entity.scrollBy(options?)` | `Promise<EntityScrollResult>` | 使用坐标和动画方式滚动一段距离 |
| `entity.querySelector(selector)` | `Entity \| null` | 在当前实体子树内继续查询 |
| `entity.querySelectorAll(selector)` | `EntityList` | 在当前实体子树内查询全部匹配项 |
| `entity.matches(selector)` | `boolean` | 检查当前实体是否匹配选择器 |
| `entity.closest(selector)` | `Entity \| null` | 从当前实体开始沿渲染树向上查找，返回第一个匹配项 |

### 滚动方法参数

对象形式支持 `left`、`top` 和 `behavior`。`behavior` 可以是 `auto`、`instant` 或 `smooth`：`instant` 立即滚动，`smooth` 使用动画滚动，默认的 `auto` 则依据节点当前计算得到的 `scroll-behavior` 决定。方法返回的 Promise 会得到 `{ interrupted: boolean }`。

设置 `scrollTop` 或 `scrollLeft` 会立即滚动，并把超出范围的值限制在有效滚动区域内。普通的非滚动节点会保持在 `0`。

### `entity.attributes`

`attributes` 返回当前实体属性表的快照对象。

```javascript
const title = page.querySelector('.title');

console.log(title.attributes.role);
```

它适合用于读取节点当前已经解析好的属性值。

### `entity.dataset`

`dataset` 会把实体上的 `data-*` 属性映射成可读写视图。

```javascript
const item = page.querySelectorAll('.item').item(1);

console.log(item.dataset.userId);
item.dataset.count = 7;
delete item.dataset.index;
```

当前行为：

- `data-user-id` 会映射成 `dataset.userId`
- 对 `dataset` 的写入会回写到实体属性
- 删除 `dataset` 字段时，会同步删除对应的 `data-*` 属性

### `entity.querySelector(String selector)`

`querySelector()` 用于在当前实体的子树范围内查找第一个匹配节点。

- 非法 selector 会直接抛错
- 没有命中时返回 `null`

### `entity.querySelectorAll(String selector)`

`querySelectorAll()` 用于在当前实体的子树范围内查询所有匹配节点。

- 返回值是 `EntityList`
- 查询范围只限当前实体子树

```javascript
const container = page.querySelector('#container');
const title = container.querySelector('.title');
const items = container.querySelectorAll('[selected]');
```

### `:scope` 与查询根

在 `querySelector()` 和 `querySelectorAll()` 中，`:scope` 表示查询根：Page 查询以页面根为准，Entity 查询以接收查询的当前实体为准。

```javascript
const container = page.querySelector('#container');
const directItems = container.querySelectorAll(':scope > .item');
```

### 选择器匹配

#### `entity.matches(selector)`

返回当前元素是否匹配选择器。

#### `entity.closest(selector)`

从当前元素开始向上查找，返回渲染树中第一个匹配的元素，无匹配时返回 `null`。两个方法接受与 `querySelector()` 相同的选择器，无效选择器列表会抛出 `TypeError`。

### `EntityList`

`EntityList` 是 `querySelectorAll()` 返回的可迭代结果容器。

常见成员包括：

- `length`
- `item(index)`
- `at(index)`，支持负索引
- 可用于 `for...of` 和 `Array.from(...)`

```javascript
const items = page.querySelectorAll('.item');

console.log(items.length);
console.log(items.item(0)?.tagName);
console.log(items.at(-1)?.attributes['data-index']);
```
