<script def>
{
  "navigationBarTitleText": "Music box",
  "disableScroll": true
}
</script>

<script setup>
const language = navigator.language.startsWith('en') ? 'en' : 'zh';
const labels = {
  zh: {
    title: '曲谱藏在哪儿？',
    cylinder: '滚筒', pins: '小钉的排列就是曲谱。',
    comb: '簧片', pitch: '每一片都对应一个音。',
    hold: '保持开盖', replay: '循环开合', language: 'EN',
    enter: '进入空间模式', exit: '退出空间模式',
    unavailable: '暂时无法切换显示模式', missing: '无法显示八音盒'
  },
  en: {
    title: 'Where is the tune stored?',
    cylinder: 'Cylinder', pins: 'The pattern of pins records the tune.',
    comb: 'Comb', pitch: 'Each tooth plays a different note.',
    hold: 'Keep open', replay: 'Open and close', language: '中文',
    enter: 'Enter spatial mode', exit: 'Exit spatial mode',
    unavailable: 'Unable to switch modes', missing: 'Model unavailable'
  }
};

export default {
  data: {
    language, words: labels[language],
    clip: 'Open', inSpace: false, failed: false
  },

  switchLanguage() {
    const language = this.data.language === 'en' ? 'zh' : 'en';
    this.setData({ language, words: labels[language] });
  },

  toggleLid() {
    this.setData({ clip: this.data.clip === 'Open' ? 'Inspect' : 'Open' });
  },

  async toggleSpace() {
    if (this.busy || this.unloaded) return;
    this.busy = true;
    this.setData({ failed: false });
    try {
      if (this.session) return await this.session.end();
      const session = await navigator.xr.requestSession('immersive-ar', {
        requiredFeatures: ['dom-overlay'],
        domOverlay: { root: this.querySelector('#controls') }
      });
      if (this.unloaded) return await session.end();
      this.session = session;
      session.addEventListener('end', () => {
        if (this.session !== session) return;
        this.session = null;
        this.setData({ inSpace: false });
      });
      const layer = await session.requestPageLayer();
      if (this.session !== session) return;
      session.updateRenderState({ baseLayer: layer });
      this.setData({ inSpace: true });
    } catch {
      if (this.session && !this.data.inSpace) {
        const session = this.session;
        this.session = null;
        await session.end().catch(() => {});
      }
      if (!this.unloaded) this.setData({ failed: true });
    } finally {
      this.busy = false;
    }
  },

  onUnload() {
    this.unloaded = true;
    const session = this.session;
    this.session = null;
    return session?.end();
  }
};
</script>

<page>
  <view class="exhibit {{inSpace ? 'spatial' : ''}}">
    <text class="title">{{words.title}}</text>
    <model src="/assets/music-box.glb" animation-name="{{clip}}"
      autoplay loop stagemode="orbit">
      <text>{{words.missing}}</text>
    </model>
    <view class="label cylinder">
      <text class="name">{{words.cylinder}}</text>
      <text>{{words.pins}}</text>
    </view>
    <view class="label comb">
      <text class="name">{{words.comb}}</text>
      <text>{{words.pitch}}</text>
    </view>
  </view>
  <view id="controls">
    <text ink:if="{{failed}}">{{words.unavailable}}</text>
    <view class="actions">
      <button class="lid" bindtap="toggleLid">{{clip === 'Open' ? words.hold : words.replay}}</button>
      <button class="space" bindtap="toggleSpace">{{inSpace ? words.exit : words.enter}}</button>
      <button class="language" bindtap="switchLanguage">{{words.language}}</button>
    </view>
  </view>
</page>

<style>
.exhibit { height: 100vh; align-items: center; }
.title { margin-top: 6vh; font-size: 21px; font-weight: 600; color: #edfff6; }
model { width: 64vw; height: 68vh; }
.label { position: absolute; top: 34%; width: 24%; color: #d6efe3; font-size: 15px; line-height: 21px; }
.name { color: #80f6bb; font-weight: 700; font-size: 19px; margin-bottom: 8px; }
.cylinder { left: 5%; }
.comb { left: 71%; }
.spatial .label { left: 28%; width: 44%; }
.spatial .cylinder { -ink-spatial-orbit: -30deg; }
.spatial .comb { -ink-spatial-orbit: 30deg; }
#controls { position: absolute; bottom: 5%; width: 100%; align-items: center; color: #edfff6; pointer-events: none; }
.actions { flex-direction: row; gap: 2vw; margin-top: 6px; }
button {
  height: 36px;
  padding: 0;
  font-size: 15px;
  color: #80f6bb;
  border: 1px solid #4f9477;
  border-radius: 9px;
  pointer-events: auto;
}
.lid { width: 128px; background-color: #80f6bb; color: #012519; }
.space { width: 156px; }
.language { width: 50px; }
@media (max-width: 380px) {
  .title { font-size: 18px; }
  .name { font-size: 16px; }
  .label { top: 28%; font-size: 13px; line-height: 17px; }
  button { font-size: 13px; height: 32px; }
  .lid { width: 110px; }
  .space { width: 136px; }
  .language { width: 42px; }
}
</style>
