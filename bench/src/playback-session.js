import assert from 'node:assert/strict';
import { loadLogic } from './behavior.js';

/** Exercise repeated taps on one Page with a fresh, read-only playback handle per request. */
export async function checkPlaybackSession(check, workspace, manifest) {
  assert(manifest?.permissions?.length === 2, 'Use only the two requested capabilities');
  let events = [];
  let outcome;
  const navigator = {
    async requestMediaSessionAccess() {
      events.push('request');
      if (outcome === 'denied') throw Object.assign(new Error(), { name: 'NotAllowedError' });
      return {
        async getActiveSession() {
          events.push('read');
          await Promise.resolve();
          events.push('settle');
          if (outcome === 'error') throw Object.assign(new Error(), { name: 'NotAllowedError' });
          return outcome;
        },
        close() { events.push('close'); },
      };
    },
  };
  const logic = await loadLogic(workspace, check.path, { navigator });
  assert(!events.length, 'Wait for the tap');
  for (const [value, expected] of [
    [{ metadata: { title: 'Overlook' } }, 'Overlook'], [null, 'None'],
    [{ metadata: null }, 'None'], [{ metadata: { title: null } }, 'None'],
    [{ metadata: { title: 'Low tide' } }, 'Low tide'], ['denied', 'Unavailable'], ['error', 'Unavailable'],
  ]) {
    outcome = value;
    events = [];
    logic.setData({ track: 'Previous' });
    const result = logic.call('refresh');
    assert(typeof result?.then === 'function', 'Return a promise for the refresh');
    await result;
    const state = JSON.parse(logic.snapshot());
    assert(state.data.track === expected && state.patches.at(-1)?.track === expected, `Expected track ${expected}`);
    const order = events.filter((item, i) => !i || item !== 'close' || events[i - 1] !== 'close');
    assert(order.join() === (value === 'denied' ? 'request' : 'request,read,settle,close'),
      `Unexpected session operations: ${events.join()}`);
  }
  return true;
}
