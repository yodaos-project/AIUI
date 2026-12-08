# 伪类 (Pseudo-classes)

伪类是添加到选择器的关键字，用于指定所选元素的特殊状态。在 WXSS 中，你可以像使用普通 CSS 一样使用伪类来增强界面的交互反馈和结构化样式。

以下是在 WXSS 中常用的伪类及其代码示例：

`:active` 和 `:disabled` 暂不支持，包含它们的规则整体失效。按下态和禁用态请改用组件自身的状态属性或自定义类表达。

## 1. 交互伪类

### `:hover`
当用户将指针（鼠标或触控笔）悬停在元素上时应用。

```css
.card:hover {
  box-shadow: 0 4rpx 12rpx rgba(0, 0, 0, 0.1);
  transform: translateY(-2rpx);
}
```

### `:focus`
当元素获得焦点（通常是输入框 `input` 或 `textarea`）时应用。

```css
.input {
  border: 1px solid #ddd;
}

.input:focus {
  border-color: #40FF5E;
  background-color: #fff;
}
```

### `:focus-within`
匹配获得焦点的元素及其祖先。用它可以在容器内的控件获得焦点时高亮整个容器。

```css
.form {
  border: 1px solid #ddd;
}

.form:focus-within {
  border-color: #40FF5E;
}
```

### `:host-focus`
匹配宿主实例整体处于焦点状态的场景，与单个元素的 `:focus` 不同。只在条件依赖整个实例的焦点状态时使用它。

```css
.card:host-focus {
  outline: 2px solid #3b82f6;
}
```

## 2. 结构伪类

### `:root`
匹配根节点，常用于定义页面级自定义属性。

```css
:root {
  --brand-color: #40FF5E;
}
```

### `:first-child` 与 `:last-child`
分别选中作为其父级的第一个和最后一个子元素。

```css
.list-item {
  border-bottom: 1px solid #eee;
}

/* 移除最后一项的底边框 */
.list-item:last-child {
  border-bottom: none;
}
```

### `:first-of-type` 与 `:last-of-type`
在同标签名的兄弟元素中选中第一个或最后一个。

```css
view:first-of-type {
  margin-top: 0;
}
```

### `:empty`、`:only-child` 与 `:only-of-type`
`:empty` 匹配没有任何子节点的元素，`:only-child` 匹配父级下唯一的元素子节点，`:only-of-type` 匹配同标签名兄弟中唯一的元素。计数时跳过文本节点。

### `:nth-child(n)` 与 `:nth-last-child(n)`
`:nth-child(n)` 从头计数，`:nth-last-child(n)` 从末尾计数。两者都从 1 开始，跳过文本节点，并按 WXML 模板与循环展开后的元素顺序计算。支持公式或关键字（如 `odd`、`even`）、固定序号以及 `-n+3` 这样的公式。

```css
/* 为奇数行添加浅灰色背景 */
.row:nth-child(odd) {
  background-color: #fafafa;
}
```

`.row:nth-last-child(2)` 匹配恰好是父级倒数第二个子元素的行。

### `:nth-of-type(n)` 与 `:nth-last-of-type(n)`
在同标签名的兄弟元素中计数。`:nth-of-type(An+B)` 从头开始，`:nth-last-of-type(An+B)` 从末尾开始。

### `of S` 过滤
在 `:nth-child()` 和 `:nth-last-child()` 中加上 `of S`，只统计匹配过滤条件的兄弟元素：

```css
.row:nth-child(2n of .active, [data-pinned]) {
  background-color: #eef;
}
```

过滤条件是逗号分隔的复杂选择器列表，可以使用后代、子元素和兄弟组合器，过滤条件作用于兄弟元素自身。伪类会叠加过滤条件中最高的选择器优先级。

## 3. 选择器列表伪类

### `:is()` 与 `:where()`
`:is(.card, .panel)` 和 `:where(.card, .panel)` 匹配任一选择器。`:where()` 不增加选择器优先级，适合写容易被覆盖的样式；`:is()` 和 `:not()` 取参数中最高的选择器优先级。

参数中包含无效或不支持的选择器时，`:is()` 和 `:where()` 会跳过该参数；所有参数都被跳过时不匹配任何元素。

### `:not()`
`:not(.row.selected)` 排除同时具有这两个类名的元素。参数可以使用后代和子元素组合器，也可以嵌套这些伪类：

```css
.card:not(.disabled > .card, [hidden]) {
  opacity: 1;
}
```

参数无效或不支持时，`:not()` 以及包含它的整条选择器都会失效。

## 4. 关系伪类 `:has()`

`:has()` 在相对选择器匹配时选中当前元素。参数可以带前导组合器，用来限定搜索方向：

| 参数 | 匹配条件 |
| --- | --- |
| `:has(.active)` | 有后代匹配 `.active` |
| `:has(> .open)` | 有直接子元素匹配 `.open` |
| `:has(+ .next)` | 紧邻的下一个兄弟元素匹配 `.next` |
| `:has(~ .later)` | 之后的兄弟元素匹配 `.later` |

```css
.card:has(.badge) {
  padding-right: 32rpx;
}
```

参数接受逗号分隔的复杂选择器，也可以嵌套 `:has()`。参数不能包含伪元素，空参数列表非法。`:has()` 在宿主复合选择器的基础上，叠加其参数中最高的选择器优先级。

样式失效沿关系反向传播。属性、类、id 或伪状态变化时，会重新检查变化元素、它的祖先以及这些祖先的前序兄弟中的 `:has()` 宿主；插入或删除节点时会重新检查变化父级周围的宿主。

---

*完整的伪类列表及其高级用法，请参考 [MDN CSS 伪类](https://developer.mozilla.org/zh-CN/docs/Web/CSS/Pseudo-classes)。*
