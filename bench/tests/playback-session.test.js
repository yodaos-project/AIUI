import test from 'node:test';
import { gradedFixture } from './helpers/fixture.js';

test('086 observes title, absent data, rejection, repeated taps and cleanup', async () =>
  gradedFixture('086-now-playing', async ({ put, expect }) => {
    const base = 'pages/index/index';
    const body = `export default {
      data: { track: '' },
      async refresh() {
        let access;
        try {
          access = await navigator.requestMediaSessionAccess();
          const item = await access.getActiveSession();
          this.setData({ track: item?.metadata?.title ?? 'None' });
        } catch { this.setData({ track: 'Unavailable' }); }
        finally { access?.close(); }
      }
    };`;
    const app = permissions => put('app.json', JSON.stringify({ pages: [base], permissions }));
    await put(base + '.js', body);
    await expect(false, 'permission');
    await app(['MEDIA_CONTENT_CONTROL', 'INTERNET']);
    await expect(true);
    await put(base + '.js', body.replace('item?.metadata?.title ??', 'item && item.metadata && item.metadata.title ||'));
    await expect(true);
    for (const broken of [body.replace('access?.close();', ''), body.replace('Unavailable', 'None'),
      body.replace('item?.metadata?.title', 'item?.title'), body.replace('access?.close();', '').replace('this.setData({ track: item', 'access.close(); this.setData({ track: item')]) {
      await put(base + '.js', broken);
      await expect(false, 'read-and-close');
    }
    await put(base + '.js', body);
    await app(['MEDIA_CONTENT_CONTROL', 'CAMERA']);
    await expect(false, 'service');
    await app(['MEDIA_CONTENT_CONTROL', 'INTERNET', 'CAMERA']);
    await expect(false, 'read-and-close');
  }));
