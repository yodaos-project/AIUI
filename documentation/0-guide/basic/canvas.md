# 画布 (Canvas)

用页面中的 `<canvas>` 绘制图表、文字和动态图形。需要在后台生成缩略图或把绘制结果保存为图片时，可以创建离屏画布。

## 在页面上绘制图形

在页面模板中添加以下组件。用 `id` 标识画布，用 `width` 和 `height` 指定绘图尺寸。

```xml
<canvas id="chart" width="240" height="120"></canvas>
```

在页面脚本的 `onReady()` 中获取已挂载的画布。下面会画一个绿色条形，调用 `flush()` 后在页面上检查结果。

```javascript
export default {
  onReady() {
    const ctx = wx.createCanvasContext('chart');
    if (!ctx) {
      console.error('找不到画布 chart');
      return;
    }

    ctx.fillStyle = '#07c160';
    ctx.fillRect(16, 28, 160, 40);
    ctx.flush();
  },
};
```

如果控制台提示找不到画布，确认传入的是组件的 `id`，并检查画布是否已挂载。条件渲染的画布应在实际挂载后再绘制。持续绘图时每帧集中调用一次 `flush()`，在页面隐藏或卸载时停止绘图循环。

## 生成图片文件

在异步页面方法中创建离屏 `Canvas`，然后通过 `convertToBlob()` 取得图片。下面会生成一张绿色 PNG，控制台会输出它的格式和大小。

```javascript
const canvas = new Canvas(240, 120);
const ctx = canvas.getContext('2d');
ctx.fillStyle = '#07c160';
ctx.fillRect(0, 0, 240, 120);

const image = await canvas.convertToBlob({ type: 'image/png' });
console.log(image.type, image.size);
```

如果任务是裁剪、旋转或缩放现有图片，可以直接使用[图像处理](/AIUI/api/image-processing)。

## 在空间模式中显示画布

页面进入[空间模式（WebXR）](/AIUI/api/webxr)后，可以在空间面板中显示画布绘制的二维内容，例如在三维模型旁放一块趋势图。画布仍使用相同的 2D 绘图接口。更新图表后调用 `flush()` 提交。

更多绘制和导出方法见 [Canvas API](/AIUI/api/canvas)。
