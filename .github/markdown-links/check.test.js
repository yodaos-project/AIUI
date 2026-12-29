import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('./check.js', import.meta.url));

function check(t, files) {
  const cwd = mkdtempSync(join(tmpdir(), 'aiui-markdown-links-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));

  for (const [name, content] of Object.entries(files)) {
    const path = join(cwd, name);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, content);
  }

  execFileSync('git', ['init', '--quiet'], { cwd });
  execFileSync('git', ['add', '.'], { cwd });
  const result = spawnSync(process.execPath, [script], { cwd, encoding: 'utf8' });
  assert.ifError(result.error);
  return result;
}

test('reports each missing extension with its source line and suggested destination', t => {
  const { status, stderr } = check(t, {
    'README.md': '[Guide](docs/intro)',
    'design/README.md': '',
    'docs/intro.md': '',
    'docs/intro.en-US.md': '',
    'docs/快速 入门.md': '',
    'docs/index.en-US.md': [
      '# Index',
      '',
      '[Introduction](./intro.en-US?lang=en#rpx)',
      '[Design](../design/README)',
      '[快速入门](./快速%20入门)',
      '',
      '[See the introduction][intro]',
      '[See it again][intro]',
      '',
      '[intro]: ./intro.en-US#overview',
    ].join('\n'),
  });

  assert.equal(status, 1);
  assert.equal(stderr.trim(), [
    'README.md:1: "docs/intro" should be "docs/intro.md"',
    'docs/index.en-US.md:3: "./intro.en-US?lang=en#rpx" should be "./intro.en-US.md?lang=en#rpx"',
    'docs/index.en-US.md:4: "../design/README" should be "../design/README.md"',
    'docs/index.en-US.md:5: "./快速%20入门" should be "./快速%20入门.md"',
    'docs/index.en-US.md:10: "./intro.en-US#overview" should be "./intro.en-US.md#overview"',
  ].join('\n'));
});

test('allows valid Markdown links, other destinations, and Markdown examples in code', t => {
  const { status, stderr } = check(t, {
    'aiui/intro.md': '',
    'docs/intro.md': '',
    'docs/intro.en-US.md': '',
    'docs/assets.md': '',
    'docs/assets/logo.svg': '<svg/>',
    'docs/assets/logo.svg.md': '',
    'docs/index.md': [
      '[中文](./intro.md#rpx)',
      '[English](./intro.en-US.md?lang=en)',
      '[Lowercase site route](/aiui/intro)',
      '[Uppercase site route](/AIUI/intro)',
      '[Fragment](#intro)',
      '[External](https://example.com/intro)',
      '[Protocol-relative](//example.com/intro)',
      '[Email](mailto:hello@example.com)',
      '[Asset](./assets/logo.svg)',
      '[Directory](./assets)',
      '[Directory with slash](./assets/)',
      '[Repository root](../)',
      '![Image](./intro)',
      '',
      '[unused]: ./intro',
      '',
      '`[Inline example](./intro)`',
      '',
      '~~~md',
      '[Fenced example](./intro)',
      '~~~',
      '',
      '    [Indented example](./intro)',
    ].join('\n'),
  });

  assert.equal(status, 0, stderr);
  assert.equal(stderr, '');
});

test('reports broken relative destinations, including missing assets and reference links', t => {
  const { status, stderr } = check(t, {
    'README.md': '',
    'docs/index.md': [
      '[Missing Markdown file](./missing.md#section)',
      '[Missing asset](./assets/logo.svg?version=1)',
      '[Missing directory](../examples/)',
      '[File used as directory](../README.md/)',
      '[Incorrect casing](../readme.md)',
      '[Missing reference][gone]',
      '',
      '[gone]: ./gone',
    ].join('\n'),
  });

  assert.equal(status, 1);
  assert.equal(stderr.trim(), [
    'docs/index.md:1: "./missing.md#section" does not point to a tracked file or directory',
    'docs/index.md:2: "./assets/logo.svg?version=1" does not point to a tracked file or directory',
    'docs/index.md:3: "../examples/" does not point to a tracked file or directory',
    'docs/index.md:4: "../README.md/" does not point to a tracked file or directory',
    'docs/index.md:5: "../readme.md" does not point to a tracked file or directory',
    'docs/index.md:8: "./gone" does not point to a tracked file or directory',
  ].join('\n'));
});

test('checks published pages against localized TOC routes and explicit docId aliases', t => {
  const toc = locale => JSON.stringify([{
    id: '3-api', slug: 'api', children: [
      {
        id: 'network', sourcePath: '3-api/network', children: [
          { id: 'websocket' },
          { id: 'event-source', docId: 'network-event-source' },
        ],
      },
      { id: 'media', children: [{ id: 'overview', docPath: `3-api/media${locale}.md` }] },
      { id: 'device', children: [{ id: 'sensor', slug: 'motion' }] },
    ],
  }]);
  const { status, stderr } = check(t, {
    'documentation/toc.json': toc(''),
    'documentation/toc.en-US.json': toc('.en-US'),
    'documentation/3-api/network.md': [
      '[Legacy link](/AIUI/api/network-websocket?lang=zh-CN#send)',
      '[Route](/aiui/api/network/websocket?lang=zh-CN#send)',
      '[Alias](/AIUI/api/network-event-source)',
      '[Section](/AIUI/api/)',
      '[Category](/AIUI/api/device)',
      '[Slug](/AIUI/api/device/motion)',
      '[Editor](/AIUI/editor)',
      '`[Inline](/AIUI/api/network-websocket)`',
      '~~~md',
      '[Example](/aiui/api/network-websocket)',
      '~~~',
    ].join('\n'),
    'documentation/3-api/media.en-US.md': [
      '[Broken][ws]',
      '',
      '[ws]: /aiui/api/network-websocket#send',
      '[unused]: /AIUI/api/missing',
    ].join('\n'),
    'documentation/3-api/device/index.md': '[Broken](/AIUI/api/device/sensor)',
    'documentation/3-api/network/websocket.md': '[Overview](/AIUI/api/media/overview)',
    'documentation/3-api/unlisted.md': '[Draft](/AIUI/api/not-published)',
  });
  assert.equal(status, 1);
  const problem = 'does not match a documentation route or docId in the TOC';
  assert.equal(stderr.trim(), [
    `documentation/3-api/device/index.md:1: "/AIUI/api/device/sensor" ${problem}`,
    `documentation/3-api/media.en-US.md:3: "/aiui/api/network-websocket#send" ${problem}`,
    `documentation/3-api/network.md:1: "/AIUI/api/network-websocket?lang=zh-CN#send" ${problem}`,
  ].join('\n'));
});
