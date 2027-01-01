import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { setImmediate } from 'node:timers/promises';
import { runInNewContext } from 'node:vm';
import { fromMarkdown } from 'mdast-util-from-markdown';
import { createChat } from '../../samples/realtime-voice-intelligence/lib/llm.js';

const locales = ['', '.en-US'];
const tutorials = locales.map(locale => `documentation/4-tutorials/ai/stream-a-model-response${locale}.md`);
const references = locales.map(locale => `documentation/3-api/ai/language-model${locale}.md`);
references.push('skills/aiui-dev/references/apis/ai.md');

function example(path) {
  const source = readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
  return fromMarkdown(source).children.find(node =>
    node.type === 'code' && node.value.includes('.promptStreaming(')).value;
}

// An empty read resolves without waiting. A pending Promise lets a cancelled
// read deliver its result after the next request has already started.
function stream(...chunks) {
  return {
    reads: 0,
    cancels: 0,
    async read() {
      this.reads++;
      if (chunks.length === 0) return { done: true };
      const value = await chunks.shift();
      if (value instanceof Error) throw value;
      return { done: false, value };
    },
    cancel() { this.cancels++; },
  };
}

function session(...streams) {
  return {
    destroyed: 0,
    promptStreaming() {
      assert.ok(streams.length, 'unexpected prompt');
      return streams.shift();
    },
    destroy() { this.destroyed++; },
  };
}

function tutorial(path, ...sessions) {
  const script = example(path).split('<script setup>')[1].split('</script>')[0];
  const renders = [], errors = [], delays = [];
  const page = runInNewContext(script.replace('export default', 'const page =') + '\npage', {
    LanguageModel: { availability: async () => 'available', create: () => sessions.shift() },
    setTimeout(resolve, ms) { delays.push(ms); setImmediate().then(resolve); },
    console: { error: error => errors.push(error) },
  });
  page.setData = ({ answer }) => renders.push(answer);
  return { page, renders, errors, delays };
}

for (const path of tutorials) {
  test(`${path} waits on empty reads and renders only text`, async () => {
    const reply = stream(...Array(20).fill(undefined), 'a', '', 'b', 'c');
    const model = session(reply);
    const { page, renders, errors, delays } = tutorial(path, model);
    const pending = page.generate();
    await setImmediate();
    assert.equal(reply.reads, 1, 'wait for the timer before polling again');
    await pending;
    page.onUnload();
    assert.deepEqual(errors, []);
    assert.deepEqual(delays, Array(21).fill(50));
    assert.deepEqual(renders, ['a', 'ab', 'abc']);
    assert.equal(reply.reads, 25);
    assert.equal(reply.cancels, 0);
    assert.equal(model.destroyed, 1);
  });

  test(`${path} unloads during the poll delay without reading again`, async () => {
    const reply = stream(undefined, 'late');
    const model = session(reply);
    const { page, renders, errors } = tutorial(path, model);
    const pending = page.generate();
    await setImmediate();
    page.onUnload();
    await pending;
    assert.deepEqual(errors, []);
    assert.deepEqual(renders, []);
    assert.equal(reply.reads, 1);
    assert.equal(reply.cancels, 1);
    assert.equal(model.destroyed, 1);
  });

  test(`${path} ignores late results and stops before destroying`, async () => {
    let release;
    const old = stream(new Promise(resolve => { release = resolve; }));
    const first = session(old);
    const next = stream('new', new Error('failed'));
    const second = session(next);
    const { page, renders, errors } = tutorial(path, first, second);
    const pending = page.generate();
    await setImmediate();
    assert.equal(old.reads, 1);
    const order = [];
    old.cancel = () => order.push('cancel');
    first.destroy = () => order.push('destroy');
    page.stop();
    page.stop();
    const current = page.generate();
    release('late');
    await Promise.all([pending, current]);
    page.onUnload();
    assert.deepEqual(renders, ['new']);
    assert.equal(errors.length, 1);
    assert.equal(errors[0].message, 'failed');
    assert.deepEqual(order, ['cancel', 'destroy']);
    assert.equal(next.cancels, 0);
    assert.equal(second.destroyed, 1);
  });
}

for (const path of references) {
  test(`${path} keeps cancellation local to one reply`, async () => {
    let release;
    const old = stream(new Promise(resolve => { release = resolve; }));
    const next = stream(undefined, 'a', '', 'b');
    const failed = stream(new Error('failed'));
    const output = [], delays = [];
    const startReply = runInNewContext(example(path).split('\ntry {')[0] + '\nstartReply', {
      session: session(old, next, failed),
      setTimeout(resolve, ms) { delays.push(ms); setImmediate().then(resolve); },
      console: { log: text => output.push(text) },
    });
    const first = startReply('first');
    first.cancel();
    const second = startReply('second');
    await setImmediate();
    assert.equal(next.reads, 1);
    first.cancel();
    release('late');
    await Promise.all([first.finished, second.finished]);
    const third = startReply('third');
    second.cancel();
    await assert.rejects(third.finished, /failed/);
    third.cancel();
    assert.deepEqual(output, ['a', 'b']);
    assert.deepEqual(delays, [50, 50]);
    assert.deepEqual([old.cancels, next.cancels, failed.cancels], [1, 0, 0]);
  });
}

test('voice chat isolates pending reads and queued turns across restarts', async t => {
  let release;
  const old = stream(new Promise(resolve => { release = resolve; }));
  const first = session(old);
  const failed = stream(new Error('failed'));
  const next = stream(undefined, 'a', 'b');
  const interrupted = stream('partial');
  const second = session(failed, interrupted, next);
  const sessions = [first, second];
  globalThis.LanguageModel = { availability: async () => 'available', create: () => sessions.shift() };
  t.after(() => { delete globalThis.LanguageModel; });
  const chat = createChat();
  const output = [];
  const onDelta = text => output.push(text);
  await Promise.all([chat.start('first'), chat.start('first')]);
  const pending = chat.ask('old', { onDelta });
  const queued = chat.ask('queued');
  await setImmediate();
  assert.equal(old.reads, 1);
  chat.destroy();
  chat.destroy();
  await chat.start('second');
  const failure = chat.ask('failure');
  const renderFailure = chat.ask('interrupted', { onDelta() { throw new Error('render'); } });
  const success = chat.ask('next', { onDelta });
  release('late');
  await Promise.all([pending, queued, assert.rejects(failure, /failed/), assert.rejects(renderFailure, /render/)]);
  assert.equal(await success, 'ab');
  chat.destroy();
  assert.deepEqual(output, ['a', 'ab']);
  assert.deepEqual([old.cancels, failed.cancels, interrupted.cancels, next.cancels], [1, 0, 1, 0]);
  assert.deepEqual([first.destroyed, second.destroyed], [1, 1]);
});

test('a late model session is destroyed without replacing the restarted chat', async t => {
  let release;
  const old = session();
  const current = session(stream('new'));
  const sessions = [new Promise(resolve => { release = resolve; }), current];
  globalThis.LanguageModel = { availability: async () => 'available', create: () => sessions.shift() };
  t.after(() => { delete globalThis.LanguageModel; });
  const chat = createChat();
  const opening = chat.start('old');
  await setImmediate();
  chat.destroy();
  await chat.start('new');
  release(old);
  await opening;
  assert.deepEqual([old.destroyed, current.destroyed], [1, 0]);
  assert.equal(await chat.ask('current'), 'new');
  chat.destroy();
});
