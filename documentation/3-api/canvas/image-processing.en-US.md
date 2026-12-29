# Image processing
<!-- aiui-stability: module=1.2 -->

Use `createImageProcessor()` to combine cropping, rotation, resizing, and color conversion. Define the steps once to produce several versions of an image. The steps run when you call `toImageBitmap()`.

## Make a grayscale thumbnail

Save an image at `assets/photo.png` in the app package. This example produces a grayscale PNG 240 pixels wide while preserving its proportions:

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

Call `toImageBitmap()` on the same `base` for a color thumbnail. Draw the result on a [Canvas](/AIUI/api/canvas) or [encode it directly](/AIUI/api/window) with `createImageBlob()`. Call `close()` when finished with a bitmap.

## API Reference

### `createImageProcessor(source)`

Accepts a `Blob`, a CPU-readable `ImageBitmap`, or `ImageData`. For encoded images, the first frame is used with orientation applied. Returns an `ImageProcessor` for up to 32 steps. Each step returns a new plan and receives the output of the previous step.

### `ImageProcessor`

#### `crop({ x, y, width, height })`

Crops with integer pixel coordinates measured from the top-left corner. The rectangle must fit inside the current image. An out-of-bounds crop rejects with `RangeError` when the plan runs.

#### `rotate(degrees)`

Rotates clockwise by 90, 180, or 270 degrees.

#### `resize({ width?, height?, interpolation? })`

Specify one dimension to preserve the aspect ratio or both for an exact size. `interpolation` defaults to `'bilinear'`. Use `'nearest'` for masks or pixel art.

#### `grayscale()`

Replaces RGB with luminance and preserves alpha.

#### `threshold(value)`

Makes pixels white at or above the threshold and black below it, preserving alpha. `value` is an integer from 0 through 255.

#### `toImageBitmap(options?)`

Takes a fresh snapshot of the source, runs the plan, and returns a `Promise<ImageBitmap>`. Pass `options.signal` to [cancel processing](/AIUI/api/network-abort). A closed source bitmap yields `InvalidStateError`, an unreadable bitmap yields `NotSupportedError`, and work over the image budget yields `QuotaExceededError`.
