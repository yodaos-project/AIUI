# Local network communication

AIUI currently has no public API for general local-network device discovery, broadcasting, or peer-to-peer communication. Choose a method based on what you need to connect to.

- **Reach a known service** with a [network request](./usage.en-US.md) to an HTTPS address your agent can reach. Use [WebSocket](/AIUI/api/network/websocket) for two-way messages.
- **Connect to a nearby Bluetooth Low Energy peripheral** with [Bluetooth](../device/bluetooth.en-US.md) to read a sensor or receive notifications.

If the service is reachable only on a home or office network, test the address in your actual runtime environment. If the request fails, guide the user to check the connection or provide a reachable service address.
