# 空间模式（WebXR）
<!-- aiui-stability: module=1 -->

WebXR 让 Page 的模型、文字和面板保持在空间中的位置。用户转头时可以从不同角度观看。切换空间模式会保留当前页面的数据、滚动位置和[模型](/AIUI/components/model)的播放状态。

## 进入和退出空间模式

先在普通页面完成布局。在页面 WXML 中添加进入和退出按钮：

```xml
<button ink:if="{{!inSpace}}" bindtap="enterSpace">进入空间模式</button>
<button ink:else bindtap="exitSpace">退出空间模式</button>
<text ink:if="{{xrError}}">{{xrError}}</text>
```

在页面脚本中请求会话，再把页面图层设为 `baseLayer`：

```javascript
export default {
  data: { inSpace: false, xrError: '' },

  async enterSpace() {
    if (this.xrSession || this.enteringSpace) return;
    this.enteringSpace = true;
    this.setData({ xrError: '' });
    try {
      const session = await navigator.xr.requestSession('immersive-ar');
      if (!this.enteringSpace) return session.end();
      this.xrSession = session;
      session.addEventListener('end', () => {
        if (this.xrSession !== session) return;
        this.xrSession = null;
        this.setData({ inSpace: false });
      });
      const layer = await session.requestPageLayer();
      if (this.xrSession !== session) return;
      session.updateRenderState({ baseLayer: layer });
      this.setData({ inSpace: true });
    } catch (error) {
      await this.xrSession?.end();
      if (this.enteringSpace) this.setData({ xrError: error.message });
    } finally {
      this.enteringSpace = false;
    }
  },

  exitSpace() {
    return this.xrSession?.end();
  },

  onUnload() {
    this.enteringSpace = false;
    const active = this.xrSession;
    this.xrSession = null;
    return active?.end();
  },
};
```

从用户点击或确认操作中发起沉浸式会话。结束会话、执行系统返回或离开 Page 都会结束空间显示。遇到错误时，继续显示普通页面和错误提示。

## 调整深度和固定操作按钮

给已定位的面板设置 `inset-back: 16px`，让它沿深度方向向用户移动。相互遮挡时，点击会落在可见的内容上。需要让退出按钮始终留在视野中时，将它放在带 ID 的容器里，再把该容器设为覆盖层：

```javascript
const session = await navigator.xr.requestSession('immersive-ar', {
  requiredFeatures: ['dom-overlay'],
  domOverlay: { root: this.querySelector('#spatial-controls') },
});
```

在全屏覆盖层上用 `pointer-events: none`，并在实际按钮上用 `pointer-events: auto`，可让空白区域的手势继续作用于空间内容。

## 选择显示方式与处理输入

`immersive-ar` 使用系统视场角。需要指定垂直视场角时，用 `requestSession('inline')` 和 `requestPageLayer()` 创建图层，并将 `inlineVerticalFieldOfView` 用弧度传给 `updateRenderState()`。角度可用 `degrees * Math.PI / 180` 转换。

需要在 XR 会话中接收控制器操作时，可以请求带 `rokid-ring` 特性的 `inline` 会话。读取 `session.inputSources`，监听 `inputsourceschange` 更新输入列表，并用 `select` 区分一次完成的选择动作。普通手势见[页面事件](/AIUI/framework/open-agent-format-page-events)。

## API Reference

### `navigator.xr`

#### `isSessionSupported(mode)`

返回 `Promise<boolean>`。支持查询 `'inline'` 和 `'immersive-ar'`。`inline` 会话可用于输入，空间显示在图层成功挂载后开始。

#### `requestSession(mode, options?)`

返回 `Promise<XRSession>`。可用 `requiredFeatures` 声明必要特性，`optionalFeatures` 声明可选特性。设置 `domOverlay: { root }` 时，`root` 必须是当前页面内已挂载的元素。

沉浸式会话和新的内联空间图层都需要用户操作。`SecurityError` 表示缺少该操作。`NotAllowedError` 表示请求被拒绝，`NotSupportedError` 表示会话模式、必要特性或呈现方式不可用。

### `XRSession`

#### `requestPageLayer()`

返回属于当前会话的 `Promise<XRPageLayer>`。内联会话申请空间图层时会单独授权。

#### `updateRenderState(options)`

用 `baseLayer` 挂载页面图层，设为 `null` 时回到平面显示并保持会话。内联会话还接受 `inlineVerticalFieldOfView`，单位为弧度，有效范围为 1° 至 179°。

#### `end()` 与 `end` 事件

`end()` 返回 `Promise<void>`，结束会话并恢复普通页面。监听 `end` 可在用户通过系统返回操作退出时更新界面。

#### `inputSources` 与 `inputsourceschange`

`inputSources` 是已获准使用的输入来源列表，可按索引读取并遍历。控制器的增减通过 `inputsourceschange` 报告，事件包含 `added` 和 `removed`。使用输入对象本身区分控制器，重新连接时会得到新对象。

#### `selectstart`、`select` 与 `selectend` 事件

分别报告选择开始、完成和结束。事件的 `inputSource` 指向执行操作的来源。操作取消时可能只收到结束事件。

#### `domOverlayState`

请求成功后描述已启用的覆盖层，未启用时为 `null`。相关特性也可以通过 `enabledFeatures` 查询。

#### `renderState`

返回当前渲染配置。全屏沉浸式会话中可用 `inkViewportEdgeFadeWidth` 查看边缘渐隐宽度，默认 32 个物理像素。使用 `updateRenderState({ inkViewportEdgeFadeWidth: 0 })` 可关闭渐隐。

#### `inkDirectionTo(element)`

返回视野外元素的大致方向（`left`、`right`、`up`、`down` 或 `behind`）。元素仍在视野内、位于覆盖层或当前没有空间会话时返回 `null`。

#### `requestReferenceSpace(type)`

返回 `Promise<XRReferenceSpace>`。会话支持 `viewer`，沉浸式会话也支持 `local`。页面渲染和头部跟踪由运行时完成，脚本侧目前不提供追踪姿态或 XR 动画帧回调。

### `XRInputSource`

#### `handedness`

返回 `'left'`、`'right'` 或 `'none'`。操作多个同侧控制器时，使用输入来源对象区分它们。

#### `gamepad`

输入来源提供手柄输入时返回按钮和轴的状态，否则为 `null`。

#### `targetRayMode` 与 `targetRaySpace`

模式为 `'gaze'`，空间对象标识输入来源的注视空间。页面渲染所用的姿态跟踪由运行时处理。

#### `gripSpace`、`hand` 与 `profiles`

当前控制器的 `gripSpace` 和 `hand` 均为 `null`，`profiles` 为空数组。
