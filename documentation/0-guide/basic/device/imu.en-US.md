# IMU

The inertial measurement unit (IMU) provides motion and orientation data. Use the accelerometer to detect a shake, the gyroscope to measure how fast the device turns, and the absolute orientation sensor to read its orientation in space.

| Data | Sensor |
| --- | --- |
| Acceleration along three axes | [Accelerometer](/AIUI/api/device/accelerometer) |
| Angular velocity around three axes | [Gyroscope](/AIUI/api/device/gyroscope) |
| Spatial orientation as an `[x, y, z, w]` quaternion | [AbsoluteOrientationSensor](/AIUI/api/device/absolute-orientation-sensor) |

## Display acceleration on a page

Add `<text>{{reading}}</text>` to the template. Put this code in the page script, then open the page and move or gently shake the device. The three readings should change. Sampling pauses when the page hides and resumes when it returns.

```javascript
export default {
  data: { reading: 'Waiting for a reading…' },

  onLoad() {
    const sensor = new Accelerometer({ frequency: 30 });
    this.sensor = sensor;

    sensor.addEventListener('reading', () => {
      const { x, y, z } = sensor;
      this.setData({ reading: [x, y, z].map((value) => value.toFixed(2)).join(', ') });
    });

    sensor.addEventListener('error', (event) => {
      console.error(event.error, event.message);
      this.setData({ reading: 'Could not read the sensor' });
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

Read values in the `reading` callback, once sampling has produced a result. Sampling frequency is a hint. Update the display less often if needed. For angular velocity, substitute `Gyroscope` in the example. For orientation, use `AbsoluteOrientationSensor` and read `sensor.quaternion` in the callback. A quaternion is useful for calculating rotations and aligning 3D content. For placing a whole panel in space, see [spatial mode (WebXR)](/AIUI/api/webxr).
