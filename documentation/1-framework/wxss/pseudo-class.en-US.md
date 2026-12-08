# Pseudo-classes

A pseudo-class is a keyword added to a selector to specify a special state of the selected element. In WXSS, you can use pseudo-classes just like in standard CSS to enhance interaction feedback and structured styling in the interface.

The following are common pseudo-classes in WXSS and their code examples:

`:active` and `:disabled` are not supported; a rule that contains either one is invalid as a whole. Express pressed and disabled states with a component's own state property or with a custom class instead.

## 1. Interactive Pseudo-classes

### `:hover`
Applied when the user hovers a pointer, such as a mouse or stylus, over an element.

```css
.card:hover {
  box-shadow: 0 4rpx 12rpx rgba(0, 0, 0, 0.1);
  transform: translateY(-2rpx);
}
```

### `:focus`
Applied when an element receives focus, typically an `input` or `textarea`.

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
Matches the focused element and its ancestors. Use it to highlight a container while a control inside it has focus.

```css
.form {
  border: 1px solid #ddd;
}

.form:focus-within {
  border-color: #40FF5E;
}
```

### `:host-focus`
Matches the state where the whole host instance is focused. It differs from the element-level `:focus`; use it only when the condition depends on the focus state of the entire instance.

```css
.card:host-focus {
  outline: 2px solid #3b82f6;
}
```

## 2. Structural Pseudo-classes

### `:root`
Matches the root element and is commonly used to declare page-level custom properties.

```css
:root {
  --brand-color: #40FF5E;
}
```

### `:first-child` and `:last-child`
Select the first and last child element of the parent, respectively.

```css
.list-item {
  border-bottom: 1px solid #eee;
}

/* 移除最后一项的底边框 */
.list-item:last-child {
  border-bottom: none;
}
```

### `:first-of-type` and `:last-of-type`
Select the first or last element among siblings that share the same tag name.

```css
view:first-of-type {
  margin-top: 0;
}
```

### `:empty`, `:only-child`, and `:only-of-type`
`:empty` matches an element with no child nodes at all, `:only-child` matches the only element child of its parent, and `:only-of-type` matches the only element among siblings that share the same tag name. Text nodes are skipped when counting.

### `:nth-child(n)` and `:nth-last-child(n)`
`:nth-child(n)` counts from the start and `:nth-last-child(n)` counts from the end. Both start at 1, skip text nodes, and follow the element order after WXML templates and loops expand. Formulas and keywords such as `odd` and `even`, a fixed index, and expressions like `-n+3` are supported.

```css
/* 为奇数行添加浅灰色背景 */
.row:nth-child(odd) {
  background-color: #fafafa;
}
```

`.row:nth-last-child(2)` selects a row that is the second-to-last child of its parent.

### `:nth-of-type(n)` and `:nth-last-of-type(n)`
Count among siblings that share the same tag name. `:nth-of-type(An+B)` counts from the start and `:nth-last-of-type(An+B)` counts from the end.

### The `of S` filter
Add `of S` to `:nth-child()` and `:nth-last-child()` to count only the siblings that match the filter:

```css
.row:nth-child(2n of .active, [data-pinned]) {
  background-color: #eef;
}
```

Filters accept a comma-separated list of complex selectors, so a filter can use descendant, child, and sibling combinators. Each filter applies to the sibling itself. The pseudo-class adds its own specificity to that of the most specific filter.

## 3. Selector-list Pseudo-classes

### `:is()` and `:where()`
`:is(.card, .panel)` and `:where(.card, .panel)` match either selector. `:where()` contributes zero specificity, so it works well for styles that are easy to override; `:is()` and `:not()` use the specificity of their most specific argument.

`:is()` and `:where()` skip an argument that is invalid or unsupported. They match no elements when every argument is skipped.

### `:not()`
`:not(.row.selected)` excludes an element that has both classes. Arguments can use descendant and child combinators and nest these pseudo-classes:

```css
.card:not(.disabled > .card, [hidden]) {
  opacity: 1;
}
```

An invalid or unsupported argument invalidates `:not()` and the selector that contains it.

## 4. Relational Pseudo-class `:has()`

`:has()` matches an element when a relative selector matches from it. The argument takes an optional leading combinator that anchors the search:

| Argument | Matches when |
| --- | --- |
| `:has(.active)` | a descendant matches `.active` |
| `:has(> .open)` | a direct child matches `.open` |
| `:has(+ .next)` | the next element sibling matches `.next` |
| `:has(~ .later)` | a following element sibling matches `.later` |

```css
.card:has(.badge) {
  padding-right: 32rpx;
}
```

Arguments accept a comma-separated list of complex selectors and may nest `:has()`. Pseudo-elements are outside the argument syntax, and an empty argument list is invalid. `:has()` contributes the specificity of its most specific argument on top of the compound that hosts it.

Style invalidation follows the relation backwards. Changing an attribute, class, id, or pseudo-state re-evaluates the `:has()` hosts among the changed element, its ancestors, and their preceding siblings. Inserting or removing a node re-evaluates the hosts around the changed parent.

---

*For the full list of pseudo-classes and advanced usage, see [MDN CSS Pseudo-classes](https://developer.mozilla.org/en-US/docs/Web/CSS/Pseudo-classes).*
