<script def>{"navigationBarTitleText":"Spatial view"}</script>
<script setup>
export default {
  data: { spatial: false, notice: '' },

  async enter() {
    if (this.pending || this.session) return;
    this.pending = true;
    this.setData({ notice: '' });
    let session;
    try {
      if (!navigator.xr) throw new Error('Unavailable');
      session = await navigator.xr.requestSession('immersive-ar');
      if (this.disposed) return await session.end();
      this.session = session;
      session.addEventListener('end', () => {
        if (this.session !== session) return;
        this.session = null;
        if (!this.disposed) this.setData({ spatial: false });
      });
      const layer = await session.requestPageLayer();
      if (this.disposed || this.session !== session) return;
      session.updateRenderState({ baseLayer: layer });
      this.setData({ spatial: true });
    } catch {
      if (!this.disposed) {
        this.setData({ notice: 'Spatial view unavailable' });
        if (session && this.session === session) await session.end();
      }
    } finally {
      this.pending = false;
    }
  },

  exit() { return this.session?.end(); },
  onUnload() {
    this.disposed = true;
    return this.exit();
  },
};
</script>
<page>
  <button ink:if="{{!spatial}}" bindtap="enter">Enter spatial view</button>
  <button ink:else bindtap="exit">Exit spatial view</button>
  <text ink:if="{{notice}}">{{notice}}</text>
</page>
