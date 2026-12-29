import test from 'node:test';
import { gradedFixture } from './helpers/fixture.js';

test('081 requires two live calls, top-level imports and local data', async () =>
  gradedFixture('081-shared-trip', async ({ put, expect }) => {
    const lib = 'templates/trip.wxml';
    const definition = '<template name="tripLabel"><text>{{ label }}</text></template>';
    const call = '<import src="/templates/trip.wxml" /><template data="{{label: trip.label}}" is="tripLabel"/>';
    await put(lib, definition);
    await put('pages/index/index.wxml', call);
    await expect(false, 'shared-1');
    await put('pages/detail/index.wxml', call.replace('/templates', '../../templates').replace('label: trip.label', '...trip'));
    await expect(true);
    await put('pages/index/index.wxml', call.replace('label: trip.label', 'trip'));
    await expect(true);
    for (const broken of [call.replace('trip.label', 'label'), call.replace('tripLabel', 'unknown'),
      call.replace('/templates', 'templates'), '<view>' + call + '</view>', '<!--' + call + '-->', call + definition]) {
      await put('pages/index/index.wxml', broken);
      await expect(false, 'shared-0');
    }
    await put('pages/index/index.wxml', call);
    await put(lib, definition.replace(' label ', ' trip.label '));
    await expect(false, 'shared-1');
  }));
