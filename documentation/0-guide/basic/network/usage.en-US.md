# Make a request and handle failures

Request JSON from an HTTPS endpoint in an async page method. Replace the example URL with your own, then check the response in the console. Both versions load a list with a five-second timeout.

<!-- aiui-api-style default=web -->

**Web**

```javascript api-style=web
try {
  const response = await fetch('https://api.example.com/items', {
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);

  console.log(await response.json());
} catch (error) {
  console.error('Could not load items', error);
}
```

**wx**

```javascript api-style=wx
wx.request({
  url: 'https://api.example.com/items',
  timeout: 5000,
  success({ statusCode, data }) {
    if (statusCode < 200 || statusCode >= 300) {
      console.error('Could not load items', `HTTP ${statusCode}`);
      return;
    }
    console.log(data);
  },
  fail(error) {
    console.error('Could not load items', error);
  },
});
```

<!-- /aiui-api-style -->

## Handle slow or interrupted connections

- Show a loading state when the request starts. Update the message and offer a retry when the server returns an error, the request times out, or the connection drops.
- When the user leaves the page or cancels the load, use [AbortController](/AIUI/api/network-abort) with `fetch()` or call `abort()` on the `RequestTask` returned by `wx.request()`.
- HTTPS requests on the glasses may travel over the Bluetooth connection to the phone. Use the same request code and test what the page shows when the connection slows or drops.

See the [HTTPS API](/AIUI/api/network-https) for uploads, chunked responses, and request options.
