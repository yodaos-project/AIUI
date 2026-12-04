# Neural Networks

Run neural network calculations in a Page or Agent Worker, such as scoring the possible digits in a handwritten image. Describe the operations with `MLGraphBuilder` and reuse the same graph for multiple inputs.

## Run a small graph

This example adds two arrays of byte-sized values element by element and logs `3` as the first result. The input and output are `uint8`. The graph uses explicit scale and zero-point values to convert between representations.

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

`dispatch()` queues the work. `readTensor()` waits for the relevant work and returns the result. Reuse the graph and its tensors for repeated inference. Call `destroy()` when finished.

## Check model support

Call `context.opSupportLimits()` to inspect operations, data types, dimensions, and tensor sizes. AIUI provides a subset of WebNN operations including addition, convolution, ReLU, max pooling, reshape, matrix multiplication, and quantization. Graph compilation also checks the combination of operations. A graph may fail to build even when individual operations are available if the input shapes or quantization do not match.

For the quantized profile, build a graph with `uint8` inputs and one named `uint8` output. Dequantize inputs before arithmetic and quantize its result. When feeding a quantized intermediate into a later operation, dequantize it with the same scale and zero point. A bias for convolution or matrix multiplication must round-trip through `int32` at the input scale multiplied by the weight scale.

## API Reference

### `navigator.ml`

#### `createContext(options?)`

Returns a `Promise<MLContext>`. The `accelerated` option defaults to `true`. `powerPreference` accepts `default`, `low-power`, or `high-performance`. The promise rejects when the requested execution mode cannot be provided.

### `MLGraphBuilder`

#### `new MLGraphBuilder(context)`

Creates a graph builder for the context. Operands created by the builder belong to it.

#### `input(name, descriptor)`

Defines an input by name, `dataType`, and `shape`. Bind an actual tensor to the input name when dispatching.

#### `constant(descriptor, source)`

Copies fixed data such as model weights into the graph. The source byte length must match the type and shape.

#### `add(a, b)`

Adds corresponding elements. Use `dequantizeLinear()` on quantized inputs before computation.

#### `conv2d(input, filter, options?)`

Applies a two-dimensional convolution. The initial quantized profile uses `nhwc` input and constant `hwio` weights, with strides, padding, and optional bias. Groups and dilations are 1.

#### `relu(input)`

Replaces negative values with zero, for example after convolution.

#### `maxPool2d(input, options?)`

Takes the maximum over local windows. The quantized profile uses `nhwc` layout, floor rounding, and unit dilation.

#### `reshape(input, newShape)`

Changes the shape while preserving the element count. Quantized graphs also preserve the encoding.

#### `gemm(a, b, options?)`

Performs matrix multiplication with optional addition. The quantized profile uses rank-two inputs, constant weights, and optional constant bias. It supports transposing weights.

#### `quantizeLinear(input, scale, zeroPoint)`

Converts values to a quantized representation. Use a positive finite scalar `float32` scale and a scalar `uint8` zero point.

#### `dequantizeLinear(input, scale, zeroPoint)`

Restores the numeric range of quantized values using the corresponding scale and zero point.

#### `build(outputs)`

Compiles named outputs and returns a `Promise<MLGraph>`. Unsupported combinations reject with `NotSupportedError`.

### `MLContext`

#### `opSupportLimits()`

Reports supported types, dimensions, tensor size limits, and recommended layout.

#### `createTensor(descriptor)`

Allocates a tensor and returns a `Promise<MLTensor>`. Set `writable` for JavaScript writes and `readable` for readback.

#### `writeTensor(tensor, source)`

Queues a copy into the tensor. The source is a buffer or view with the matching byte length.

#### `dispatch(graph, inputs, outputs)`

Queues a graph execution. Bind tensors by the graph's input and output names. They must belong to the same context, match the declared shapes and types, and be distinct across inputs and outputs.

#### `readTensor(tensor)`

Returns a `Promise<ArrayBuffer>` after earlier work on the context. Interpret the output with the typed array corresponding to the tensor's data type.

#### `destroy()`

Closes the context to new work and releases resources when submitted work finishes. Graphs and tensors also expose `destroy()` for individual release.

#### `lost`

A promise that resolves with a `message` when the context is lost or finishes closing.
