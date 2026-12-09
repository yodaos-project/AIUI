# Networking

Choose an API based on how your service sends data.

| Task | API |
| --- | --- |
| Read settings, load a list, or submit a form | [HTTPS](/AIUI/api/network-https) with `fetch()` or `wx.request()` |
| Display parts of one response as they arrive | [Streams](/AIUI/api/network-streams) with `response.body` |
| Subscribe to server-pushed progress or text updates | [Server-sent events (SSE)](/AIUI/api/network-event-source) with `EventSource` |
| Let both the page and the server send messages | [WebSocket](/AIUI/api/network/websocket) for a two-way connection |

Start with [make a request and handle failures](./usage.en-US.md). To display the result, loading state, and errors, build a page with the [load and display remote data tutorial](../../../4-tutorials/data/load-remote-data.en-US.md). For local communication, see [local network communication](./lan.en-US.md).
