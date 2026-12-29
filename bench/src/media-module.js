/** Child process for mediaExports. Like behavior.js, VM checks are for trusted local evaluation only. */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { randomUUID } from 'node:crypto';

const typed = process.argv[2] === 'typed';
const context = vm.createContext({}, { codeGeneration: { strings: false, wasm: false } });
const assets = new Map([['assets/bell.m4a', 'audio'], ['assets/intro.mp4', 'video']]);
const expected = new Map();
try {
  const entry = new vm.SourceTextModule(readFileSync(0, 'utf8'), { context });
  await entry.link((src, _, options) => {
    const file = path.posix.normalize(src.startsWith('/') ? src.slice(1) : path.posix.join('shared', src));
    const kind = assets.get(file);
    if (!kind || !/^(?:\.{1,2}\/|\/(?!\/))/.test(src) || expected.has(kind)) throw Error('Unexpected media import');
    const attrs = options.attributes ?? options.assert ?? {};
    if (typed ? attrs.type !== kind || attrs.progressive !== 'prefer' || Object.keys(attrs).length !== 2
      : Object.keys(attrs).length !== 0) throw Error(`Incorrect attributes for ${file}`);
    const token = '/' + randomUUID() + '/' + file;
    expected.set(kind, token);
    const name = typed ? 'default' : 'path';
    return new vm.SyntheticModule(['default', 'path', 'mimeType'], function () {
      this.setExport(name, token);
      this.setExport(typed ? 'path' : 'default', 'wrong-export');
      this.setExport('mimeType', 'wrong-export');
    }, { context });
  });
  await entry.evaluate({ timeout: 300 });
  for (const kind of assets.values()) {
    if (!expected.has(kind) || entry.namespace[kind + 'Src'] !== expected.get(kind)) {
      throw Error(`Expected imported ${kind} source string`);
    }
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
