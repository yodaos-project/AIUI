# Bluetooth

Use `navigator.bluetooth` to connect a Bluetooth Low Energy (BLE) peripheral, such as a heart-rate monitor or environmental sensor. Once connected, read the data it exposes or subscribe to updates.

## Connect to a heart-rate monitor and receive notifications

Put the monitor in advertising mode and call `connectHeartRate()` from a Connect button on the page. A GATT service organizes the peripheral's data, and a characteristic is an individual item you can read or subscribe to. This example subscribes to the heart-rate measurement characteristic and logs the byte count of each notification.

```javascript
async function connectHeartRate() {
  const bluetooth = navigator.bluetooth;
  if (!await bluetooth.getAvailability()) {
    throw new Error('Bluetooth is unavailable');
  }

  const device = await bluetooth.requestDevice({
    filters: [{ services: ['0000180d-0000-1000-8000-00805f9b34fb'] }],
  });
  const server = await device.gatt.connect();

  try {
    const service = await server.getPrimaryService('0000180d-0000-1000-8000-00805f9b34fb');
    const measurement = await service.getCharacteristic('00002a37-0000-1000-8000-00805f9b34fb');
    const onMeasurement = () => console.log(measurement.value?.byteLength);

    measurement.addEventListener('characteristicvaluechanged', onMeasurement);
    await measurement.startNotifications();

    return async () => {
      measurement.removeEventListener('characteristicvaluechanged', onMeasurement);
      try {
        await measurement.stopNotifications();
      } finally {
        await server.disconnect();
      }
    };
  } catch (error) {
    await server.disconnect().catch(console.error);
    throw error;
  }
}
```

Keep the returned disconnect function and call it when the user disconnects or leaves the page. If connection fails, ask the user to check Bluetooth, confirm the peripheral is advertising, and try again from an interactive page.

## Reconnect or scan for peripherals

- Find previously selected peripherals with `getDevices()`. It returns peripherals authorized for the current agent. Find the matching ID and call `device.gatt.connect()` again.
- To discover peripherals continuously, use `scanDevices()` and `scan.onDeviceFound()` to update the list. Call `await scan.stop()` when finished. Discovery results belong to the current scan. Call `grantDevice(deviceId)` when the user explicitly chooses to remember a peripheral.

See the [Bluetooth API](/AIUI/api/device/bluetooth) for more read, write, and notification methods.
