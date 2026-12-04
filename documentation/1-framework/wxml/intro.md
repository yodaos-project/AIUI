# 介绍

用 WXML 显示页面 `data` 中的值。在 `.ink` 页面中，将下方的标签放进 `<page>`，将 JavaScript 放进 `<script setup>`。如果使用多文件页面，将标签写入 `.wxml` 文件，把默认导出写入同名的 `.js` 文件。每次选一个示例运行。

## 数据绑定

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

## 条件渲染

```html
<view ink:if="{{status == 'loading'}}">正在加载…</view>
<view ink:elif="{{status == 'error'}}">加载失败</view>
<view ink:else>已就绪</view>
```

```javascript
export default {
  data: {
    status: 'ready'
  }
}
```

## 列表渲染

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

## 复用界面

用[命名模板](/AIUI/framework/wxml-template)复用标记。界面需要独立属性、事件或状态时，可以创建[自定义组件](/AIUI/framework/open-agent-format-custom-components)。支持增量更新的单文件界面还可逐步补充指定区域。
