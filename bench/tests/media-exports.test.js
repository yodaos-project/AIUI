import test from 'node:test';
import { gradedFixture } from './helpers/fixture.js';

const modulePath = 'shared/sources.js';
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
  test(id + ' accepts equivalent imports and checks real value flow', async () => gradedFixture(id, async ({ put, expect }) => {
    for (const answer of [valid, alternative]) {
      await put(modulePath, answer);
      await expect(true);
    }
    for (const answer of [...invalid, valid.replace('bell.m4a', 'other.m4a'),
      `/* ${valid} */ export const audioSrc='/assets/bell.m4a',videoSrc='/assets/intro.mp4';`]) {
      await put(modulePath, answer);
      await expect(false, 'source-values');
    }
    await put(modulePath, valid);
    await put('assets/bell.m4a', 'placeholder');
    await expect(false, 'scope');
  }));
}
