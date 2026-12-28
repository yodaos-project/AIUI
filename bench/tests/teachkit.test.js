import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { executeTool } from '../src/agent-tools.js';
import { audioFiles, microphone } from '../../.teachkit/learn.mjs';
import { temporary } from '../../skills/teachkit/scripts/teachkit.mjs';

const read = file => readFile(new URL('../../' + file, import.meta.url), 'utf8');

for (const file of audioFiles) {
  test(file + ' releases microphone on success and rejected startup', async () => {
    const source = await read(file);
    for (const mode of ['resolve', 'reject']) {
      const timers = Number(mode === 'resolve' && file.startsWith('documentation/'));
      assert.deepEqual(await microphone(source, mode), {
        stopped: 1, closed: 1, timers, cleared: timers, rejected: mode === 'reject',
      });
    }
    if (file.startsWith('documentation/')) {
      assert.deepEqual(await microphone(source, 'cancel'), {
        stopped: 1, closed: 0, timers: 0, cleared: 0, rejected: false,
      });
    }
  });
}

test('spatial Page passes public checks, handles Back, denial and failed layer setup', async () => {
  const ink = await read('skills/aiui-dev/assets/spatial-page.ink');
  await temporary(async workspace => {
    await mkdir(join(workspace, 'pages/main'), { recursive: true });
    await writeFile(join(workspace, 'app.json'), '{"pages":["pages/main/index"]}');
    await writeFile(join(workspace, 'pages/main/index.ink'), ink);
    const result = await executeTool('validate_workspace', {}, { workspace });
    assert.deepEqual(result.issues, []);
  });
  const code = ink.match(/<script setup>\s*export default ([\s\S]*?);\s*<\/script>/)[1];
  for (const mode of ['ok', 'denied', 'bad layer', 'unload']) {
    let ended = 0, requests = 0, attached = 0, back;
    const layer = {};
    const session = {
      addEventListener(event, handler) { if (event === 'end') back = handler; },
      async requestPageLayer() {
        if (mode === 'bad layer') throw new Error('no layer');
        return layer;
      },
      updateRenderState(state) { if (state.baseLayer === layer) attached++; },
      async end() { ended++; back?.(); },
    };
    const xr = { async requestSession(kind) {
      requests++;
      if (mode === 'denied' || kind !== 'immersive-ar') throw new Error('denied');
      return session;
    } };
    const page = runInNewContext('(' + code + ')', { navigator: { xr } }, { timeout: 300 });
    page.setData = update => Object.assign(page.data, update);
    const pending = page.enter();
    if (mode === 'unload') await page.onUnload();
    else await page.enter();
    await pending;
    assert.equal(requests, 1);
    assert.equal(attached, Number(mode === 'ok'));
    assert.equal(page.data.spatial, mode === 'ok');
    if (mode === 'ok') back();
    assert.equal(page.data.spatial, false);
    assert.equal(ended, Number(mode === 'bad layer' || mode === 'unload'));
    assert.equal(Boolean(page.data.notice), mode === 'denied' || mode === 'bad layer');
  }
});
