# 图像处理
<!-- aiui-stability: module=1.2 -->

用 `createImageProcessor()` 组合裁剪、旋转、缩放和颜色转换。一次定义处理步骤，就可以从同一张图片生成不同版本。调用 `toImageBitmap()` 时才执行这些步骤。

## 制作灰度缩略图

将图片放入应用包的 `assets/photo.png`。下面得到一张宽 240 像素、保持原始宽高比的灰度 PNG：

```javascript
const response = await fetch('/assets/photo.png');
const source = await response.blob();
const base = createImageProcessor(source).resize({ width: 240 });
const preview = await base.grayscale().toImageBitmap();
try {
  const file = await createImageBlob(preview, { type: 'image/png' });
  console.log(file.type, file.size);
} finally {
  preview.close();
}
```

可以在相同的 `base` 上调用 `toImageBitmap()` 得到彩色缩略图。将结果绘制到 [Canvas](/AIUI/api/canvas) 或用 `createImageBlob()` [直接编码](/AIUI/api/window)。用完位图后调用 `close()`。

## API Reference

### `createImageProcessor(source)`

`source` 可为 `Blob`、CPU 可读的 `ImageBitmap` 或 `ImageData`。对编码图片使用应用方向信息后的第一帧。返回 `ImageProcessor`，最多可添加 32 步。每步返回新方案，按添加顺序使用上一步的输出。

### `ImageProcessor`

#### `crop({ x, y, width, height })`

用左上角为原点的整数像素坐标裁剪。区域必须位于当前图片内，超出时执行阶段以 `RangeError` 拒绝。

#### `rotate(degrees)`

顺时针旋转。可用 90、180 或 270 度。

#### `resize({ width?, height?, interpolation? })`

指定单边时按比例计算另一边，同时指定两边时使用给定尺寸。`interpolation` 默认为 `'bilinear'`，掩码和像素画可以使用 `'nearest'`。

#### `grayscale()`

用亮度替换 RGB，保留透明度。

#### `threshold(value)`

把亮度不低于阈值的像素变成白色，其余变成黑色，保留透明度。`value` 是 0–255 的整数。

#### `toImageBitmap(options?)`

获取输入的当前快照并执行方案，返回 `Promise<ImageBitmap>`。可传入 `options.signal` [取消处理](/AIUI/api/network-abort)。关闭的源位图会导致 `InvalidStateError`，无法读取像素的位图会导致 `NotSupportedError`，超出图像处理预算会导致 `QuotaExceededError`。
