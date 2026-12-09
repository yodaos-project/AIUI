# Spatial mode

Place a 3D model and an information panel in one Page. Users can view the exhibit on a flat page, enter spatial mode with a button, look around the model and panel, then use the same button to return.

## Prepare the model and page

In an existing AIUI project, download the GLB file from the Khronos sample page and save it as `assets/Box.glb`. You can also substitute your own self-contained GLB model. [Khronos Box sample](https://github.com/KhronosGroup/glTF-Sample-Assets/blob/main/Models/Box/README.md)

Save this complete page as `pages/index/index.ink` in your project. If your home page uses a different path, replace the page file for the first entry in the `pages` list in `app.json`.

```html
<page>
  <model class="model" src="/assets/Box.glb" width="180" height="130"
    stagemode="orbit">
    <text>Could not display the model</text>
  </model>
  <view class="details">
    <text>Cube exhibit</text>
    <text>The model and its information panel are shown together</text>
  </view>
  <view id="space-controls" class="overlay">
    <view class="controls">
      <text wx:if="{{status}}">{{status}}</text>
      <button disabled="{{busy || !supported}}" bindtap="toggleSpace">
        {{inSpace ? 'Exit spatial mode' : 'Enter spatial mode'}}
      </button>
    </view>
  </view>
</page>

<style>
.model {
  position: absolute;
  left: 6%;
  top: 14%;
  width: 48%;
  height: 56%;
}

.details {
  position: absolute;
  right: 6%;
  top: 28%;
  width: 30%;
  padding: 12px;
  background-color: #17283b;
  color: #f0f6ff;
  inset-back: 16px;
}

.overlay {
  position: absolute;
  left: 0;
  right: 0;
  top: 0;
  bottom: 0;
  pointer-events: none;
}

.controls {
  position: absolute;
  bottom: 12px;
  left: 12px;
}

.controls button {
  pointer-events: auto;
}
</style>

<script setup>
export default {
  data: { supported: false, inSpace: false, busy: false, status: '' },

  async onLoad() {
    try {
      const supported = (await navigator.xr?.isSessionSupported('immersive-ar')) ?? false;
      this.setData({ supported, status: supported ? '' : 'Spatial mode is unavailable. You can still view the flat page.' });
    } catch (error) {
      this.setData({ status: String(error) });
    }
  },

  async toggleSpace() {
    if (this.data.busy || !this.data.supported) return;
    this.setData({ busy: true, status: '' });
    let enteringSession;

    try {
      if (this.session) {
        await this.session.end();
        return;
      }

      enteringSession = await navigator.xr.requestSession('immersive-ar', {
        requiredFeatures: ['dom-overlay'],
        domOverlay: { root: this.querySelector('#space-controls') },
      });
      this.session = enteringSession;
      enteringSession.addEventListener('end', () => {
        if (this.session !== enteringSession) return;
        this.session = null;
        this.setData({ inSpace: false });
      });

      const layer = await enteringSession.requestPageLayer();
      if (this.session !== enteringSession) return;
      enteringSession.updateRenderState({ baseLayer: layer });
      this.setData({ inSpace: true });
    } catch (error) {
      if (enteringSession) {
        await enteringSession.end().catch(() => {});
        this.session = null;
        this.setData({ inSpace: false });
      }
      this.setData({ status: String(error) });
    } finally {
      this.setData({ busy: false });
    }
  },
};
</script>
```

## Preview and check the spatial layout

Run `aix preview .` from the project root. On the flat page, look for the cube, the information panel, and the entry button. If the model fails to appear, check the capitalization of `Box.glb` and its location under the project's `assets/` directory.

Select **Enter spatial mode**. The model and panel appear in space. Turn your head and observe how the content stays in place. The panel's `inset-back: 16px` rule moves it closer to the viewer along the depth axis. Change the value and reenter spatial mode to compare the distance.

The button container uses `dom-overlay` to stay in view, so the exit control remains reachable as users look around. Select **Exit spatial mode** or use the system back action to return to the flat page. If the preview reports that spatial mode is unavailable, check the model and layout there, then verify the viewpoint and exit behavior in a runtime with spatial mode enabled.

See [3D models](/AIUI/components/model) for model files and animation. See the [spatial mode API](/AIUI/api/webxr) for sessions, layers, and input events.
