# WXSS 参考

用 WXSS 设置页面和组件的样式。在 `.ink` 文件中，将 CSS 风格的规则写入 `<style>`。多文件页面则使用同名的 `.wxss` 文件。AIUI 支持 CSS 的部分属性、函数、选择器和动画。

- [介绍](./intro.md)：了解 WXSS 的基本概念、rpx 尺寸单位以及样式导入。
- [选择器](./selector.md)：查看 WXSS 支持的选择器类型。
- [伪类](./pseudo-class.md)：了解支持的伪类（如 :focus, :hover, :nth-child）。
- [伪元素](./pseudo-element.md)：了解支持的伪元素（如 ::before, ::after）。
- [属性](./property.md)：查看支持的 CSS 属性列表。
- [值类型](./value-type.md)：了解属性值的单位和格式。
- [函数](./function.md)：了解支持的 CSS 函数（如 calc, var）。
- [@规则](./at-rule.md)：了解支持的 @ 规则（如 @import, @media）。

- [动画与变换](/AIUI/framework/wxss-animation)：多动画并发、动画事件和文字变化触发的装饰。
- [随机值 `random()`](/AIUI/framework/wxss-function)：语法、稳定取值和每次重播的随机上下文。
