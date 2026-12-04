# WebNN

在 Page 或 Agent Worker 中使用 WebNN 执行神经网络计算，例如把手写数字图片转换为各类别的识别得分。用 `MLGraphBuilder` 定义计算步骤，再复用同一个计算图处理多个输入。

## 运行一个小型计算图

下面的例子将两个由字节表示的数值数组逐项相加，输出第一个结果 `3`。输入和输出使用 `uint8`，图内用明确的缩放系数与零点转换数值。

```javascript
const context = await navigator.ml.createContext();
try {
  const builder = new MLGraphBuilder(context);
  const shape = [1, 4, 4, 16];
  const tensor = { dataType: 'uint8', shape };
  const scale = builder.constant(
    { dataType: 'float32', shape: [] }, new Float32Array([1]),
  );
  const zero = builder.constant(
    { dataType: 'uint8', shape: [] }, new Uint8Array([0]),
  );
  const a = builder.input('a', tensor);
  const b = builder.input('b', tensor);
  const sum = builder.add(
    builder.dequantizeLinear(a, scale, zero),
    builder.dequantizeLinear(b, scale, zero),
  );
  const graph = await builder.build({
    sum: builder.quantizeLinear(sum, scale, zero),
  });

  const left = await context.createTensor({ ...tensor, writable: true });
  const right = await context.createTensor({ ...tensor, writable: true });
  const output = await context.createTensor({ ...tensor, readable: true });
  context.writeTensor(left, new Uint8Array(256).fill(1));
  context.writeTensor(right, new Uint8Array(256).fill(2));
  context.dispatch(graph, { a: left, b: right }, { sum: output });
  console.log(new Uint8Array(await context.readTensor(output))[0]); // 3
} finally {
  context.destroy();
  await context.lost;
}
```

`dispatch()` 把计算加入队列，`readTensor()` 等待相关计算完成后读取结果。重复推理时可以复用已构建的图和输入、输出张量，结束后用 `destroy()` 释放资源。

## 检查模型支持范围

用 `context.opSupportLimits()` 查看算子、数据类型、维度和张量大小限制。AIUI 提供一组 WebNN 算子，包括加法、卷积、ReLU、最大池化、变形、矩阵乘法和量化转换。构建时还会校验运算之间的组合。某个算子可用时，完整的图仍可能因为输入形状或量化方式不符而无法构建。

量化图使用 `uint8` 输入和一个命名的 `uint8` 输出。运算前先反量化输入，再量化计算结果。将量化后的中间值用于下一步运算时，用相同的缩放系数和零点反量化。卷积或矩阵乘加的偏置应能按输入与权重的缩放系数乘积，通过 `int32` 无损往返转换。

## API Reference

### `navigator.ml`

#### `createContext(options?)`

返回 `Promise<MLContext>`。选项 `accelerated` 默认 `true`。`powerPreference` 可选 `default`、`low-power` 或 `high-performance`。无法满足所请求的执行方式时，Promise 会拒绝。

### `MLGraphBuilder`

#### `new MLGraphBuilder(context)`

为指定上下文创建图构建器。用它生成的操作数属于该构建器。

#### `input(name, descriptor)`

用名称、`dataType` 和 `shape` 定义模型的输入。执行时用输入名称绑定实际张量。

#### `constant(descriptor, source)`

将固定数据复制进图，例如模型权重。源缓冲区的长度需符合类型和形状。

#### `add(a, b)`

逐项求和。量化输入在计算之前通过 `dequantizeLinear()` 转换。

#### `conv2d(input, filter, options?)`

对输入执行二维卷积。首版的量化图使用 `nhwc` 输入和 `hwio` 固定权重，支持步长、填充和可选偏置，分组和膨胀系数均为 1。

#### `relu(input)`

将负数置为零，常用于卷积后。

#### `maxPool2d(input, options?)`

取各局部窗口的最大值。量化图采用 `nhwc` 布局、向下取整和单位膨胀系数。

#### `reshape(input, newShape)`

改变形状并保持元素数量。量化图还需保留同一数值编码。

#### `gemm(a, b, options?)`

进行矩阵乘加。量化图使用二维输入、固定权重和可选固定偏置，支持转置权重。

#### `quantizeLinear(input, scale, zeroPoint)`

将值转换为量化表示。使用正的有限 `float32` 标量缩放系数和 `uint8` 标量零点。

#### `dequantizeLinear(input, scale, zeroPoint)`

用对应的缩放系数和零点恢复量化值的数值范围。

#### `build(outputs)`

编译命名输出并返回 `Promise<MLGraph>`。整张图的运算组合不受支持时，以 `NotSupportedError` 拒绝。

### `MLContext`

#### `opSupportLimits()`

返回各算子的类型、张量维度、大小限制和推荐布局。

#### `createTensor(descriptor)`

为指定类型和形状分配张量，返回 `Promise<MLTensor>`。通过 `writable` 允许 JavaScript 写入，通过 `readable` 允许读回。

#### `writeTensor(tensor, source)`

向张量提交一次数据复制。源可以是缓冲区或视图，字节长度必须匹配。

#### `dispatch(graph, inputs, outputs)`

把计算加入队列。按图中的名称绑定输入和输出。张量应属于同一上下文，类型和形状须与图的声明匹配，且输入输出应使用不同对象。

#### `readTensor(tensor)`

等待上下文中先前提交的工作，返回包含输出字节的 `Promise<ArrayBuffer>`。使用与张量类型对应的类型化数组读取。

#### `destroy()`

停止接受新计算，已经提交的任务完成后释放资源。图和张量也提供单独的 `destroy()`。

#### `lost`

上下文丢失或关闭后完成的 Promise，结果含 `message` 字段。
