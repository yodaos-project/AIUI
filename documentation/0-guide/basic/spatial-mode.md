# 空间模式

把三维模型和说明面板放进同一个 Page。用户可以先在平面页面查看展品，点击按钮后进入空间模式，转头观察模型和面板，再通过同一个按钮返回。

## 准备模型和页面

在已有的 AIUI 项目中下载 Khronos 样例页里的 GLB 文件，存为 `assets/Box.glb`。也可以用自己的自包含 GLB 模型替换它。[Khronos Box 样例](https://github.com/KhronosGroup/glTF-Sample-Assets/blob/main/Models/Box/README.md)

将下面的完整页面保存为项目首页 `pages/index/index.ink`。如果你的首页路径不同，替换 `app.json` 中 `pages` 列表第一项对应的页面文件。

```html
<page>
  <model class="model" src="/assets/Box.glb" width="180" height="130"
    stagemode="orbit">
    <text>无法显示模型</text>
  </model>
  <view class="details">
    <text>立方体展品</text>
    <text>模型与说明面板可以同时展示</text>
  </view>
  <view id="space-controls" class="overlay">
    <view class="controls">
      <text wx:if="{{status}}">{{status}}</text>
      <button disabled="{{busy || !supported}}" bindtap="toggleSpace">
        {{inSpace ? '退出空间模式' : '进入空间模式'}}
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
      this.setData({ supported, status: supported ? '' : '空间模式当前不可用，可以继续查看平面页面。' });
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

## 预览并检查空间布局

在项目根目录运行 `aix preview .`，先确认平面页面上有一个立方体、一块说明面板和一个进入按钮。如果出现「无法显示模型」，检查 `Box.glb` 的文件名大小写以及它是否位于项目的 `assets/` 目录。

点击「进入空间模式」。模型与说明面板出现在空间中。试着转头，观察内容如何保持在原来的空间位置。说明面板的 `inset-back: 16px` 让它沿深度方向更靠近用户。试着更改该值，再次进入空间模式比较距离。

按钮所在的容器通过 `dom-overlay` 固定在视野中，方便用户转头后退出。点击「退出空间模式」或执行系统返回，页面回到平面显示。如果预览回报空间模式不可用，仍可以检查模型和布局，并在开启空间模式的运行环境中验证视角与退出行为。

模型文件和动画的用法见[三维模型](/AIUI/components/model)。会话、图层和输入事件见[空间模式 API](/AIUI/api/webxr)。
