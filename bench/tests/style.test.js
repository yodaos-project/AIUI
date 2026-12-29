import test from 'node:test';
import { gradedFixture } from './helpers/fixture.js';

test('082 checks types, dimensions, operator spacing and the full linear expression', async () =>
  gradedFixture('082-fluid-card', async ({ put, expect }) => {
    const set = async expr => put('pages/index/index.wxss', `.card { width: clamp(120px, ${expr}, 300px); }`);
    for (const expr of ['calc((100vw - 32px) / 2)', 'calc(50vw - 16px)', 'calc(.5 * calc(100vw - 32px))']) {
      await set(expr);
      await expect(true);
    }
    for (const expr of ['calc(50% - 16px)', 'calc(50vw-16px)', 'calc(50vw - 32px)', 'calc(50vw - 16px + 0)',
      'calc(50vw - 16px) / 0', 'calc((100vw - 32px) / 2px)', 'calc(50vw - 16px) garbage', '180px']) {
      await set(expr);
      await expect(false, 'fluid-width');
    }
    await put('pages/index/index.wxss', '.card{width:clamp(121px,calc(50vw - 16px),300px)}');
    await expect(false, 'fluid-width');
  }));
