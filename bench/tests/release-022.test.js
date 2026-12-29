import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { getTask, validateTask } from '../src/schema.js';
import { prepare } from '../src/workspace.js';
import { grade } from '../src/grader.js';
import { validateWorkspace } from '../src/validator.js';

const base = 'pages/index/index';
const module = 'shared/sources.js';
async function fixture(id, run) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'aiui-022-'));
  const workspace = path.join(dir, 'project');
  const task = await getTask(id);
  const put = async (key, source) => {
    const file = path.join(workspace, key);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, source);
  };
  const expect = async (resolved, check) => {
    const result = await grade(task, workspace);
    assert.equal(result.resolved, resolved, JSON.stringify(result));
    if (check) assert.ok([...result.required.checks, ...result.regression.checks]
      .some(c => c.id === check && !c.passed), JSON.stringify(result));
  };
  try {
    await prepare(task, workspace);
    await expect(false);
    await run({ put, expect, task, workspace });
  } finally { await rm(dir, { recursive: true, force: true }); }
}

test('081 requires two live calls, top-level imports and local data', async () =>
  fixture('081-shared-trip', async ({ put, expect }) => {
    const lib = 'templates/trip.wxml';
    const definition = '<template name="tripLabel"><text>{{ label }}</text></template>';
    const call = '<import src="/templates/trip.wxml" /><template data="{{label: trip.label}}" is="tripLabel"/>';
    await put(lib, definition);
    await put(base + '.wxml', call);
    await expect(false, 'shared-1');
    await put('pages/detail/index.wxml', call.replace('/templates', '../../templates').replace('label: trip.label', '...trip'));
    await expect(true);
    await put(base + '.wxml', call.replace('label: trip.label', 'trip'));
    await expect(true);
    for (const broken of [call.replace('trip.label', 'label'), call.replace('tripLabel', 'unknown'),
      call.replace('/templates', 'templates'), '<view>' + call + '</view>', '<!--' + call + '-->', call + definition]) {
      await put(base + '.wxml', broken);
      await expect(false, 'shared-0');
    }
    await put(base + '.wxml', call);
    await put(lib, definition.replace(' label ', ' trip.label '));
    await expect(false, 'shared-1');
  }));

test('082 checks types, dimensions, operator spacing and the full linear expression', async () =>
  fixture('082-fluid-card', async ({ put, expect }) => {
    const set = async expr => put(base + '.wxss', `.card { width: clamp(120px, ${expr}, 300px); }`);
    for (const expr of ['calc((100vw - 32px) / 2)', 'calc(50vw - 16px)', 'calc(.5 * calc(100vw - 32px))']) {
      await set(expr);
      await expect(true);
    }
    for (const expr of ['calc(50% - 16px)', 'calc(50vw-16px)', 'calc(50vw - 32px)', 'calc(50vw - 16px + 0)',
      'calc(50vw - 16px) / 0', 'calc((100vw - 32px) / 2px)', 'calc(50vw - 16px) garbage', '180px']) {
      await set(expr);
      await expect(false, 'fluid-width');
    }
    await put(base + '.wxss', '.card{width:clamp(121px,calc(50vw - 16px),300px)}');
    await expect(false, 'fluid-width');
  }));

const typed = `import a from '../assets/bell.m4a' with { type: 'audio', progressive: 'prefer' };
import v from '/assets/intro.mp4' with { progressive: 'prefer', type: 'video' };
export { a as audioSrc, v as videoSrc };`;
const portable = `import {path as a} from '/assets/bell.m4a';
import * as movie from '../assets/intro.mp4';
export const audioSrc = a, videoSrc = movie.path;`;
for (const [id, valid, alternative, invalid] of [
  ['083-portable-sources', portable, `export { path as audioSrc } from '../assets/bell.m4a';
export { path as videoSrc } from '/assets/intro.mp4';`,
  [typed, portable.replace('{path as a}', 'a'), portable.replace('movie.path', 'movie.default')]],
  ['084-typed-sources', typed, typed.replace('import a', 'import { default as a }'),
    [portable, typed.replace("'audio'", "'video'"), typed.replace("progressive: 'prefer', ", ''),
      typed.replace("'prefer'", "'always'"), typed.replace('a as audioSrc', 'v as audioSrc')]],
]) {
  test(id + ' accepts equivalent imports and checks real value flow', async () => fixture(id, async ({ put, expect }) => {
    for (const answer of [valid, alternative]) {
      await put(module, answer);
      await expect(true);
    }
    for (const answer of [...invalid, valid.replace('bell.m4a', 'other.m4a'),
      `/* ${valid} */ export const audioSrc='/assets/bell.m4a',videoSrc='/assets/intro.mp4';`]) {
      await put(module, answer);
      await expect(false, 'source-values');
    }
    await put(module, valid);
    await put('assets/bell.m4a', 'placeholder');
    await expect(false, 'scope');
  }));
}

test('085 checks input schema and title fallback without relaxing blank descriptions', async () =>
  fixture('085-page-input', async ({ put, expect, workspace }) => {
    const file = base + '.json';
    const def = JSON.parse(await readFile(path.join(workspace, file)));
    const data = def.schema.data;
    data.properties.city = { type: 'string' };
    data.required = ['city'];
    for (const description of [undefined, null, 'Display a trip.','', '   ']) {
      await put(file, JSON.stringify({ ...def, description }));
      await expect(description == null || !!description.trim());
    }
    def.description = 'Trip details';
    for (const change of [{ required: ['distance', 'city'] }, { properties: { city: { type: 'string' } } },
      { properties: { ...data.properties, city: { type: 'number' } } }]) {
      await put(file, JSON.stringify({ ...def, schema: { data: { ...data, ...change } } }));
      await expect(false, 'input-contract');
    }
    await put(file, JSON.stringify({ ...def, disableScroll: false }));
    await expect(false, 'input-contract');
  }));

test('086 observes title, absent data, rejection, repeated taps and cleanup', async () =>
  fixture('086-now-playing', async ({ put, expect }) => {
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

test('0.22 public vocabulary accepts new markup, paused motion and permissions, rejects unknowns', async () =>
  fixture('085-page-input', async ({ put, workspace }) => {
    await put(base + '.json', '{"description":"Sample"}');
    await put(base + '.wxml', '<modal/><model/><box/><sphere/><plane/><point/><line/><template name="local"/><template is="local"/>');
    await put(base + '.wxss', '.card { animation-play-state: paused }');
    await put('app.json', JSON.stringify({ pages: [base], permissions: ['INTERNET', 'MEDIA_CONTENT_CONTROL'] }));
    assert.deepEqual((await validateWorkspace(workspace)).issues, []);
    await put('app.json', JSON.stringify({ pages: [base], permissions: ['media_content_control'] }));
    await put(base + '.wxml', '<unknown/>');
    await put(base + '.wxss', '.card { perspective: 2px }');
    assert.deepEqual((await validateWorkspace(workspace)).issues.map(x => x.rule).sort(), ['component', 'permission', 'wxss']);
  }));

test('0.22 schema rejects unsafe fixtures, incomplete checks and unknown media modes', async () => {
  const task = await getTask('084-typed-sources');
  for (const check of [{ type: 'editScope', editable: ['../outside'] }, { type: 'namedFragment', path: 'a' },
    { type: 'mediaExports', path: module, mode: 'auto' }]) {
    task.grading.required = [{ id: 'invalid', ...check }];
    assert.throws(() => validateTask(task, task.directory));
  }
});
