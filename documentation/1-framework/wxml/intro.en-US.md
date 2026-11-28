# Introduction

Use WXML to show values from a page’s `data` object. For the examples below, place the markup inside `<page>` and the JavaScript inside `<script setup>` in your `.ink` page. In a multi-file page, put the markup in the `.wxml` file and the default export in the matching `.js` file. Try one example at a time.

## Data Binding

```html
<view> {{message}} </view>
```

```javascript
export default {
  data: {
    message: 'Hello, AIUI!'
  }
}
```

## Conditional Rendering

```html
<view ink:if="{{status == 'loading'}}">Loading…</view>
<view ink:elif="{{status == 'error'}}">Could not load</view>
<view ink:else>Ready</view>
```

```javascript
export default {
  data: {
    status: 'ready'
  }
}
```

## List Rendering

```html
<view ink:for="{{array}}"> {{item}} </view>
```

```javascript
export default {
  data: {
    array: [1, 2, 3, 4, 5]
  }
}
```

## Reuse an Interface

To use the same interface in multiple places, create a [custom component](/AIUI/framework/open-agent-format-custom-components). A single-file interface with incremental update support can also use [region updates](/AIUI/framework/wxml-template) to add content as it arrives.
