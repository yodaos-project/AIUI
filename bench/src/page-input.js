import assert from 'node:assert/strict';

/** Check the trip tool's input schema. Public validation checks the resolved description separately. */
export function checkPageInput(config) {
  const data = config.schema?.data;
  assert(config.navigationBarTitleText === 'Trip' && config.disableScroll === true, 'Preserve title and scroll setting');
  assert(data?.type === 'object' && data.properties?.city?.type === 'string'
    && data.properties?.distance?.type === 'number' && Array.isArray(data.required)
    && data.required.length === 1 && data.required[0] === 'city', 'Expected required city and optional numeric distance in schema.data');
  return true;
}
