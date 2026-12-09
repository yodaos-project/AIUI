# Neural network inference

Use WebNN to classify two digit images in your agent. The example sends two 4 × 4 pixel grids through a graph. Each grid produces two scores and the higher score selects the digit. The inputs and weights are included in the example.

## Add the example to a page

Save this complete page as `pages/index/index.ink` in an existing AIUI project. If your project uses a different home page, replace the page file for the first entry in the `pages` list in `app.json`.

```html
<page>
  <view>
    <button disabled="{{busy}}" bindtap="runDemo">Recognize digits</button>
    <text wx:if="{{status}}">{{status}}</text>
    <view wx:for="{{results}}" wx:key="sample">
      <text>Sample {{item.sample}} is {{item.digit}} (0 scored {{item.zeroScore}} and 1 scored {{item.oneScore}})</text>
    </view>
  </view>
</page>

<script setup>
const templates = [
  '0110' + '1001' + '1001' + '0110',
  '0110' + '0010' + '0010' + '0111',
];

const samples = [
  '1110' + '1001' + '1001' + '0110',
  '0110' + '0010' + '0010' + '0011',
];

const uint8 = (shape) => ({ dataType: 'uint8', shape });

async function runDigitDemo() {
  const context = await navigator.ml.createContext();
  try {
    const builder = new MLGraphBuilder(context);
    const inputShape = [1, 16];
    const outputShape = [1, 2];
    const inputNode = builder.input('pixels', uint8(inputShape));

    const scale = builder.constant({ dataType: 'float32', shape: [] }, new Float32Array([1]));
    const zero = builder.constant(uint8([]), new Uint8Array([0]));
    const weightZero = builder.constant(uint8([]), new Uint8Array([1]));

    const weights = new Uint8Array(32);
    const bias = new Float32Array(2);
    for (let pixel = 0; pixel < 16; pixel++) {
      for (let digit = 0; digit < 2; digit++) {
        const filled = templates[digit][pixel] === '1';
        weights[pixel * 2 + digit] = filled ? 2 : 0;
        if (!filled) bias[digit]++;
      }
    }

    const matrix = builder.constant(uint8([16, 2]), weights);
    const offsets = builder.constant({ dataType: 'float32', shape: [2] }, bias);
    const matches = builder.gemm(
      builder.dequantizeLinear(inputNode, scale, zero),
      builder.dequantizeLinear(matrix, scale, weightZero),
      { c: offsets },
    );
    const graph = await builder.build({ matches: builder.quantizeLinear(matches, scale, zero) });
    const input = await context.createTensor({ ...uint8(inputShape), writable: true });
    const output = await context.createTensor({ ...uint8(outputShape), readable: true });

    const results = [];
    for (const pixels of samples) {
      context.writeTensor(input, Uint8Array.from(pixels, Number));
      context.dispatch(graph, { pixels: input }, { matches: output });
      const [zeroScore, oneScore] = new Uint8Array(await context.readTensor(output));
      results.push({
        sample: results.length + 1,
        digit: zeroScore >= oneScore ? 0 : 1,
        zeroScore,
        oneScore,
      });
    }
    return results;
  } finally {
    context.destroy();
    await context.lost;
  }
}

export default {
  data: { busy: false, results: [], status: '' },

  async runDemo() {
    if (this.data.busy) return;
    if (!navigator.ml) {
      this.setData({ status: 'Neural network inference is unavailable' });
      return;
    }

    this.setData({ busy: true, status: 'Running inference…', results: [] });
    try {
      const results = await runDigitDemo();
      this.setData({ results, status: '' });
    } catch (error) {
      this.setData({ status: String(error) });
    } finally {
      this.setData({ busy: false });
    }
  },
};
</script>
```

## Run inference and read the results

Run `aix preview .` from the project root and select **Recognize digits**. Check the results against this table.

| Input | Score for 0 | Score for 1 | Predicted digit |
| --- | --- | --- | --- |
| Sample 1 | 15 | 8 | 0 |
| Sample 2 | 8 | 15 | 1 |

Each image lists its rows from top to bottom, with `1` for a stroke and `0` for the background. This introductory example uses hand-set weights to compare two fixed shapes. A matching pixel earns one point for a maximum of 16. The matrix and bias turn that count into one score per digit. Flip a pixel in `samples` and run the example again to see the scores change.

The graph and tensors are created once. The two images are written to the same input tensor in turn. Call `dispatch()` to submit each computation, then use `readTensor()` to wait for and retrieve the scores. Call `destroy()` to release the context after the batch.

If the page reports that inference is unavailable, preview it in a runtime that provides `navigator.ml`. If graph creation fails, check matrix multiplication and quantized inputs and outputs with `context.opSupportLimits()`. For a real model, prepare images with the expected dimensions, pixel order, and data type, then interpret the output in the model's label order. See the [neural network API](/AIUI/api/ai-webnn) for the full reference.
