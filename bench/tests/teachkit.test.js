import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { executeTool } from '../src/agent-tools.js';
import { audioFiles, microphone } from '../teachkit/regressions.mjs';
import { temporary } from '../../skills/teachkit/scripts/teachkit.mjs';

const read = file => readFile(new URL('../../' + file, import.meta.url), 'utf8');

for (const file of audioFiles) {
  test(file + ' releases microphone on success and rejected startup', async () => {
    const source = await read(file);
    for (const mode of ['resolve', 'reject']) {
      const timers = Number(mode === 'resolve');
      assert.deepEqual(await microphone(source, mode), {
        stopped: 1, closed: 1, timers, cleared: timers, rejected: mode === 'reject',
      });
    }
    assert.deepEqual(await microphone(source, 'cancel'), {
      stopped: 1, closed: 0, timers: 0, cleared: 0, rejected: false,
    });
  });
}

for (const locale of ['', '.en-US']) {
  test('WebXR' + locale + ' Page passes public checks and handles Back, denial, failure and unload', async () => {
    const doc = await read('documentation/3-api/webxr' + locale + '.md');
    const block = language => doc.split('```' + language + '\n')[1].split('```')[0].trim();
    const script = block('javascript');
    const ink = [
      '<script def>{"navigationBarTitleText":"WebXR"}</script>',
      '<script setup>', script, '</script>', '<page>', block('xml'), '</page>',
    ].join('\n');
    await checkSpatialPage(ink, script);
  });
}

async function checkSpatialPage(ink, script) {
  await temporary(async workspace => {
    await mkdir(join(workspace, 'pages/main'), { recursive: true });
    await writeFile(join(workspace, 'app.json'), '{"pages":["pages/main/index"]}');
    await writeFile(join(workspace, 'pages/main/index.ink'), ink);
    const result = await executeTool('validate_workspace', {}, { workspace });
    assert.deepEqual(result.issues, []);
  });
  const code = script.replace(/^export default /, '').replace(/;$/, '');
  for (const mode of ['ok', 'exit', 'denied', 'bad layer', 'unload', 'unload during layer', 'Back during layer']) {
    let ended = 0, requests = 0, attached = 0, back;
    const layer = {};
    const session = {
      addEventListener(event, handler) { if (event === 'end') back = handler; },
      async requestPageLayer() {
        if (mode === 'Back during layer') back();
        if (mode === 'unload during layer') await page.onUnload();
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
    const pending = page.enterSpace();
    if (mode === 'unload') await page.onUnload();
    else await page.enterSpace();
    await pending;
    assert.equal(requests, 1);
    const active = mode === 'ok' || mode === 'exit';
    assert.equal(attached, Number(active));
    assert.equal(page.data.inSpace, active);
    if (mode === 'ok') back();
    if (mode === 'exit') await page.exitSpace();
    assert.equal(page.data.inSpace, false);
    assert.ok(!page.xrSession);
    assert.equal(ended, Number(mode === 'bad layer' || mode === 'exit' || mode.startsWith('unload')));
    assert.equal(Boolean(page.data.xrError), mode === 'denied' || mode === 'bad layer');
  }
}
