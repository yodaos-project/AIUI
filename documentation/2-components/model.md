# 三维模型

使用 `<model>` 在 Page 中展示三维模型和播放其中的动画。模型可以和普通文字、按钮一起布局，也可以随页面进入[空间模式](/AIUI/api/webxr)。模型在 Android 设备与眼镜上可以内联显示，Web 和 iOS 同样支持。

## 播放模型动画

把包含内嵌网格、缓冲区和贴图的 glTF 2.0 模型放在项目的 `assets/fox.glb`。如果模型内有名为 `Walk` 的动画，在页面 WXML 中写入：

```xml
<model src="/assets/fox.glb" width="240" height="160"
  animation-name="Walk" autoplay loop>
  <text>无法显示模型</text>
</model>
```

使用自己模型时，把 `Walk` 换成文件内的动画名称。名称区分大小写。可用 `animation-name="{{activeClip}}"` 绑定页面数据，再用 `setData()` 切换片段。切换后从新片段的第一帧播放，保留当前观察角度。

## 让用户转动模型

给组件添加 `stagemode="orbit"`。横向拖动可以围绕模型转动视角，竖向拖动可以调整仰角。模型默认背景透明，按比例适配显示区域。可以用 WXSS 调整尺寸和背景，也可以设置模型受光的颜色、强度和方向，详见 [WXSS 属性](/AIUI/framework/wxss-property)。

## 属性

| 属性 | 类型 | 行为 |
| --- | --- | --- |
| `src` | `string` | 模型路径。支持自包含的 `.glb` 或 `.gltf` 文件，缓冲区和贴图需嵌入文件。 |
| `width` / `height` | `number` | 逻辑像素，默认 300 × 150。WXSS 尺寸优先。 |
| `animation-name` | `string` | 动画片段的准确名称。省略或名称未找到时选择第一个片段。 |
| `autoplay` / `loop` | `boolean` | 自动播放和循环播放，默认关闭。 |
| `stagemode` | `string` | 设为 `orbit` 以拖动改变观察角度。 |
| `poster` | `string` | 模型准备期间显示的图片。 |

模型无法加载或渲染时，显示组件内部的备用内容，例如上面的 `<text>`。模型支持常用的不透明材质、节点平移／旋转／缩放动画和蒙皮。请将外部资源内嵌后导出，并使用 STEP 或 LINEAR 插值。变形目标和三次样条插值不受支持。
