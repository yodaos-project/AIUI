# Canvas

Draw charts, text, and animated graphics in a page with `<canvas>`. Create an offscreen canvas to generate a thumbnail or save your drawing as an image.

## Draw on a page

Add this component to your page template. Identify it with `id` and set the drawing dimensions with `width` and `height`.

```xml
<canvas id="chart" width="240" height="120"></canvas>
```

Get the mounted canvas in the page script's `onReady()` method. This example draws a green bar. Check the page after calling `flush()`.

```javascript
export default {
  onReady() {
    const ctx = wx.createCanvasContext('chart');
    if (!ctx) {
      console.error('Canvas chart was not found');
      return;
    }

    ctx.fillStyle = '#07c160';
    ctx.fillRect(16, 28, 160, 40);
    ctx.flush();
  },
};
```

If the console reports a missing canvas, check the element's `id` and confirm it has mounted. For a conditionally rendered canvas, wait for it to mount before drawing. For continuous drawing, call `flush()` once per frame and stop the drawing loop when the page hides or unloads.

## Generate an image file

Create an offscreen `Canvas` in an async page method and use `convertToBlob()` to get the image. This example generates a green PNG and logs its type and size.

```javascript
const canvas = new Canvas(240, 120);
const ctx = canvas.getContext('2d');
ctx.fillStyle = '#07c160';
ctx.fillRect(0, 0, 240, 120);

const image = await canvas.convertToBlob({ type: 'image/png' });
console.log(image.type, image.size);
```

To crop, rotate, or resize an existing image, use [image processing](/AIUI/api/image-processing).

## Show a canvas in spatial mode

When the page enters [spatial mode](./spatial-mode.en-US.md), a spatial panel can display 2D canvas content, such as a trend chart beside a 3D model. Use the same 2D drawing API and call `flush()` after updating the chart.

See the [Canvas API](/AIUI/api/canvas) for more drawing and export methods.
