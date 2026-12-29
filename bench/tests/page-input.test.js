import test from 'node:test';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { gradedFixture } from './helpers/fixture.js';

test('085 checks input schema and title fallback without relaxing blank descriptions', async () =>
  gradedFixture('085-page-input', async ({ put, expect, workspace }) => {
    const file = 'pages/index/index.json';
    const def = JSON.parse(await readFile(path.join(workspace, file)));
    const data = def.schema.data;
    data.properties.city = { type: 'string' };
    data.required = ['city'];
    for (const description of [undefined, null, 'Display a trip.', '', '   ']) {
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
