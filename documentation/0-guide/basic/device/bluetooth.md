# 蓝牙

通过 `navigator.bluetooth` 连接低功耗蓝牙（BLE）外设，例如心率带或环境传感器。连接后，可以读取外设公开的数据，或订阅数据更新。

## 连接心率带并接收通知

让心率带处于广播状态，从页面上的「连接」按钮调用 `connectHeartRate()`。GATT 服务组织外设的数据，特征值是其中可读取或订阅的具体项目。示例订阅心率测量特征值，并在控制台打印每次通知的字节数。

```javascript
async function connectHeartRate() {
  const bluetooth = navigator.bluetooth;
  if (!await bluetooth.getAvailability()) {
    throw new Error('蓝牙当前不可用');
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

保存返回的断开函数，在用户主动断开或离开页面时调用。连接失败时，提示用户检查蓝牙状态、外设是否正在广播，以及页面是否允许交互。

## 重新连接或扫描外设

- 已经选过的外设可通过 `getDevices()` 查找。这个列表只包含当前智能体已获授权的外设。用设备 ID 找到对应项后，可再次调用 `device.gatt.connect()`。
- 需要持续发现时，使用 `scanDevices()` 和 `scan.onDeviceFound()` 更新列表，结束时调用 `await scan.stop()`。扫描结果只用于本次发现。用户明确选择记住某台外设时，调用 `grantDevice(deviceId)` 保存授权。

其他读取、写入和通知接口见[蓝牙 API](/AIUI/api/device/bluetooth)。
