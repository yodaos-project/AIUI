# Cancellation and timeouts
<!-- aiui-stability: module=2 -->

Pass an `AbortSignal` to [fetch](/AIUI/api/network-https) and other APIs that accept cancellation. Use an `AbortController` for user cancellation and `AbortSignal.timeout()` to limit the wait.

## Limit a request and let the user cancel

Create a controller from a page action. Call `controller.abort()` from the cancel button. This request's timeout signal fires after five seconds:

```javascript
const controller = new AbortController();
const signal = AbortSignal.any([
  controller.signal,
  AbortSignal.timeout(5000),
]);

try {
  const response = await fetch('https://api.example.com/status', { signal });
  console.log(await response.json());
} catch (error) {
  if (!signal.aborted) throw error;
  console.log(signal.reason);
}
```

You can pass an already aborted signal to a request. Its promise rejects with the signal's reason. Handle cancellation when reading the response body as well.

## API Reference

### `AbortController`

#### `new AbortController()`

Creates a controller. Read `controller.signal` for the associated signal. Repeated reads return the same object.

#### `abort(reason?)`

Aborts the associated signal and dispatches `abort`. The first call takes effect. Omitting the reason creates a `DOMException` named `AbortError`.

### `AbortSignal`

#### `AbortSignal.abort(reason?)`

Returns a new signal that is already aborted. The original reason is preserved, including `null`. Omitting the reason uses `AbortError`. Construction dispatches no `abort` event.

#### `AbortSignal.timeout(milliseconds)`

Returns a signal that aborts with `TimeoutError` after the given time. Accepts 0 through 4,294,967,295 milliseconds and discards the fractional part. A zero delay still aborts asynchronously.

#### `AbortSignal.any(signals)`

Returns a combined signal that uses the reason of the first signal to abort. If an input has already aborted, the first such input in order supplies the reason. An empty list returns an unaborted signal.

#### `aborted` and `reason`

`aborted` indicates whether the signal has aborted. `reason` is the original value supplied on cancellation, or `undefined` before cancellation.

#### `throwIfAborted()`

Throws the stored reason if aborted. Use it before starting work in a custom operation.

#### `abort` event

Use `addEventListener('abort', listener)` to react when a signal transitions to the aborted state.
