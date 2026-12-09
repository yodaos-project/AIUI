# IMU

惯性测量单元（IMU）提供运动和朝向数据。例如，加速度计可以帮助判断设备是否晃动，陀螺仪可以判断转动速度，绝对方向传感器可以提供空间朝向。

| 需要读取的数据 | 使用的传感器 |
| --- | --- |
| 三个轴上的加速度 | [Accelerometer](/AIUI/api/device/accelerometer) |
| 三个轴上的旋转角速度 | [Gyroscope](/AIUI/api/device/gyroscope) |
| 空间朝向，以 `[x, y, z, w]` 四元数表示 | [AbsoluteOrientationSensor](/AIUI/api/device/absolute-orientation-sensor) |

## 在页面显示加速度

在模板中添加 `<text>{{reading}}</text>`。把下面的代码放入页面脚本，打开页面后移动或轻晃设备，确认三轴读数随之变化。页面隐藏时暂停采样，返回时恢复。

```javascript
export default {
  data: { reading: '等待读数…' },

  onLoad() {
    const sensor = new Accelerometer({ frequency: 30 });
    this.sensor = sensor;

    sensor.addEventListener('reading', () => {
      const { x, y, z } = sensor;
      this.setData({ reading: [x, y, z].map((value) => value.toFixed(2)).join(', ') });
    });

    sensor.addEventListener('error', (event) => {
      console.error(event.error, event.message);
      this.setData({ reading: '无法取得传感器读数' });
    });
  },

  onShow() {
    this.sensor?.start();
  },

  onHide() {
    this.sensor?.stop();
  },

  onUnload() {
    this.sensor?.stop();
  },
};
```

采样前可能没有读数。在 `reading` 回调中取值。采样频率是期望值，显示读数时可以按需降低界面更新频率。需要角速度时，将示例中的传感器换成 `Gyroscope`。需要朝向时，使用 `AbsoluteOrientationSensor` 并在回调中读取 `sensor.quaternion`。四元数适合计算旋转和对齐三维内容。如果页面需要摆放整个空间面板，参见[空间模式（WebXR）](/AIUI/api/webxr)。
