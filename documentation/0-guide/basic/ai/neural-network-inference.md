# 神经网络推理

用 WebNN 在智能体里运行一次数字分类。示例把两张 4 × 4 的数字像素图传给计算图，每张图得到两个分数，分数较高的一项就是识别结果。输入和权重都已写在示例中，可以直接试用。

## 把示例放进页面

在已有 AIUI 项目中，将下面的完整页面保存为 `pages/index/index.ink`。如果项目使用其他首页路径，替换 `app.json` 中 `pages` 列表第一项对应的页面。

```html
<page>
  <view>
    <button disabled="{{busy}}" bindtap="runDemo">识别数字</button>
    <text wx:if="{{status}}">{{status}}</text>
    <view wx:for="{{results}}" wx:key="sample">
      <text>样例 {{item.sample}} 判为 {{item.digit}}（0 得 {{item.zeroScore}} 分，1 得 {{item.oneScore}} 分）</text>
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
      this.setData({ status: '神经网络推理当前不可用' });
      return;
    }

    this.setData({ busy: true, status: '正在计算…', results: [] });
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

## 运行并查看结果

在项目根目录运行 `aix preview .`，点击「识别数字」。预期结果如下。

| 输入 | 数字 0 的得分 | 数字 1 的得分 | 识别结果 |
| --- | --- | --- | --- |
| 样例 1 | 15 | 8 | 0 |
| 样例 2 | 8 | 15 | 1 |

每张图从上到下按行排列，`1` 代表笔画，`0` 代表背景。这个入门示例用手工设定的权重比较两种固定形状。每匹配一个像素得 1 分，满分 16 分。计算图用权重矩阵和偏置值算出每个数字的分数。可以翻转 `samples` 中的一个像素，再运行一次观察分数变化。

图和张量只构建一次，两张图依次写入同一个输入张量。`dispatch()` 提交计算，`readTensor()` 等待结果并读回分数。一批推理完成后，通过 `destroy()` 释放上下文。

如果页面提示推理不可用，需要在提供 `navigator.ml` 的运行环境中预览。如果创建图失败，用 `context.opSupportLimits()` 检查矩阵乘法、量化输入和输出的支持范围。换成实际模型时，先按模型要求准备图片尺寸、像素顺序和数据类型，再按模型的标签顺序解释输出。完整接口见[神经网络 API](/AIUI/api/ai-webnn)。
