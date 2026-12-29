/** Bounded checks for the public 0.22 exercises. See release-022.test.js for the accepted subsets. */
import { readdir } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadLogic } from './behavior.js';
import { readWorkspace } from './workspace.js';

function requireThat(ok, message) {
  if (!ok) throw new Error(message);
}

// Compare unedited fixture files byte-for-byte. An added file outside the
// public edit list is a regression even when it is not read by the Page.
export async function checkScope(workspace, fixture, editable) {
  async function visit(dir) {
    const entries = await readdir(path.join(workspace, dir), { withFileTypes: true });
    for (const file of entries) {
      const key = path.posix.join(dir, file.name);
      if (file.isDirectory()) await visit(key);
      else {
        requireThat(file.isFile(), 'Expected a regular project file');
        if (!editable.includes(key)) {
          requireThat(await readWorkspace(workspace, key) === await readWorkspace(fixture, key), `Unexpected edit to ${key}`);
        }
      }
    }
  }
  await visit('');
  for (const key of await readdir(fixture, { recursive: true, withFileTypes: true })) {
    if (key.isFile()) {
      const relative = path.relative(fixture, path.join(key.parentPath ?? key.path, key.name));
      if (!editable.includes(relative)) await readWorkspace(workspace, relative);
    }
  }
  return true;
}

// Only the flat, unconditional fragment requested by the exercise. Consume the
// full token stream so a commented example or a shadowing declaration cannot pass.
function tags(source) {
  const clean = source.replace(/<!--[\s\S]*?-->/g, '').trim();
  const token = /<([a-z]+)((?:\s+[\w:-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/>|>)|<\/([a-z]+)\s*>|(\{\{\s*label\s*\}\})/y;
  const result = [];
  const stack = [];
  for (let i = 0; i < clean.length;) {
    if (/\s/.test(clean[i])) { i++; continue; }
    token.lastIndex = i;
    const match = token.exec(clean);
    requireThat(match, 'Expected static fragment markup');
    i = token.lastIndex;
    const [, name, attrs, end, close, binding] = match;
    if (close) {
      requireThat(stack.pop() === close, 'Unbalanced tags');
      continue;
    }
    const fields = Object.create(null);
    for (const [, key, , value] of (attrs || '').matchAll(/([\w:-]+)\s*=\s*(["'])([\s\S]*?)\2/g)) {
      requireThat(!Object.hasOwn(fields, key), 'Duplicate attribute');
      fields[key] = value;
    }
    result.push({ name: binding ? 'label' : name, depth: stack.length, fields });
    if (end === '>') stack.push(name);
  }
  requireThat(!stack.length, 'Unclosed tag');
  return result;
}

export async function checkFragment(check, workspace) {
  const lib = tags(await readWorkspace(workspace, check.templatePath));
  requireThat(lib.map(t => t.name + t.depth).join() === 'template0,text1,label2'
    && lib[0].fields.name === 'tripLabel' && Object.keys(lib[0].fields).length === 1
    && Object.keys(lib[1].fields).every(key => key === 'class' || key === 'id'),
  'Expected a top-level tripLabel definition displaying its local label');
  const nodes = tags(await readWorkspace(workspace, check.path));
  const ref = nodes.find(node => node.name === 'import');
  const call = nodes.find(node => node.name === 'template');
  requireThat(nodes.length === 2 && ref?.depth === 0 && call?.depth === 0
    && Object.keys(ref.fields).length === 1 && Object.keys(call.fields).length === 2
    && call.fields.is === 'tripLabel', 'Expected a top-level import and an unconditional tripLabel call');
  const src = ref.fields.src?.trim();
  requireThat(src && !src.startsWith('//') && !/[\\:?#]/.test(src), 'Invalid package import');
  const target = src.startsWith('/') ? src.slice(1) : path.posix.join(path.posix.dirname(check.path), src);
  requireThat(path.posix.normalize(target) === check.templatePath, 'Import resolves to the wrong fragment');
  const data = call.fields.data?.match(/^\s*\{\{\s*([\s\S]+?)\s*\}\}\s*$/)?.[1] || '';
  const members = data.startsWith('{') && data.endsWith('}') ? data.slice(1, -1).trim() : data;
  requireThat(data === 'trip' || /^(?:\.\.\.\s*trip|(?:label|'label'|"label")\s*:\s*trip\s*\.\s*label)\s*,?$/.test(members),
    'Pass trip.label into the local label field');
  return true;
}

// Evaluate the linear px/vw subset symbolically. Verifying coefficients checks
// every viewport width without rewarding a few hand-picked breakpoints.
function linear(source) {
  let i = 0;
  const skip = () => { while (/\s/.test(source[i] || '')) i++; };
  function eat(token) {
    skip();
    if (!source.startsWith(token, i)) return false;
    i += token.length;
    return true;
  }
  function atom() {
    skip();
    if (eat('calc(') || eat('(')) {
      const value = sum();
      requireThat(eat(')'), 'Unclosed calculation');
      return value;
    }
    const match = /^([+-]?(?:\d*\.\d+|\d+))(px|vw)?/.exec(source.slice(i));
    requireThat(match, 'Expected a number, px length or vw length');
    i += match[0].length;
    const value = Number(match[1]);
    requireThat(Number.isFinite(value), 'Nonfinite number');
    return match[2] ? { px: match[2] === 'px' ? value : 0, vw: match[2] === 'vw' ? value : 0 } : value;
  }
  function product() {
    let left = atom();
    while (eat('*') || eat('/')) {
      const op = source[i - 1];
      let right = atom();
      if (op === '*' && typeof left === 'number') [left, right] = [right, left];
      requireThat(typeof right === 'number' && (op !== '/' || right !== 0), 'Invalid factor or divisor');
      const factor = op === '/' ? 1 / right : right;
      left = typeof left === 'number' ? left * factor : { px: left.px * factor, vw: left.vw * factor };
    }
    return left;
  }
  function sum() {
    let left = product();
    while (eat('+') || eat('-')) {
      requireThat(/\s/.test(source[i - 2]) && /\s/.test(source[i] || ''), 'Binary + and - need spaces');
      const sign = source[i - 1] === '+' ? 1 : -1;
      const right = product();
      requireThat(typeof left === typeof right, 'Cannot add a number to a length');
      left = typeof left === 'number' ? left + sign * right
        : { px: left.px + sign * right.px, vw: left.vw + sign * right.vw };
    }
    return left;
  }
  const value = sum();
  skip();
  requireThat(i === source.length && typeof value === 'object', 'Expected a complete length expression');
  return value;
}

export function checkWidth(source) {
  const rule = source.replace(/\/\*[\s\S]*?\*\//g, ' ').trim()
    .match(/^\.card\s*\{\s*width\s*:\s*clamp\(([^,;{}]+),([^,;{}]+),([^,;{}]+)\)\s*;?\s*\}$/i);
  requireThat(rule && source.length <= 4096 && /\bcalc\(/i.test(rule[2]), 'Expected one .card width using clamp and calc');
  const expected = [[120, 0], [-16, 50], [300, 0]];
  for (const [index, arg] of rule.slice(1).entries()) {
    const { px, vw } = linear(arg.trim().toLowerCase());
    requireThat(Math.abs(px - expected[index][0]) < 1e-7 && Math.abs(vw - expected[index][1]) < 1e-7,
      `Unexpected clamp argument ${index + 1}`);
  }
  return true;
}

// Use real ESM syntax and import attributes. Run out of process for timeout
// enforcement, with only synthetic media modules and no filesystem imports.
export function checkMedia(source, mode) {
  const script = fileURLToPath(new URL('./media-module.js', import.meta.url));
  const result = spawnSync(process.execPath, ['--no-warnings', '--experimental-vm-modules', script, mode], {
    input: source, encoding: 'utf8', timeout: 3000, env: {},
  });
  requireThat(result.status === 0, result.error?.message || result.stderr?.trim().slice(0, 300) || 'Module did not finish');
  return true;
}

export function checkInput(config) {
  const data = config.schema?.data;
  requireThat(config.navigationBarTitleText === 'Trip' && config.disableScroll === true, 'Preserve title and scroll setting');
  requireThat(data?.type === 'object' && data.properties?.city?.type === 'string'
    && data.properties?.distance?.type === 'number' && Array.isArray(data.required)
    && data.required.length === 1 && data.required[0] === 'city', 'Expected required city and optional numeric distance in schema.data');
  return true; // Every route also goes through checkPageDescription.
}

export async function checkSession(check, workspace, manifest) {
  requireThat(manifest?.permissions?.length === 2, 'Use only the two requested capabilities');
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
  requireThat(!events.length, 'Wait for the tap');
  for (const [value, expected] of [
    [{ metadata: { title: 'Overlook' } }, 'Overlook'], [null, 'None'],
    [{ metadata: null }, 'None'], [{ metadata: { title: null } }, 'None'],
    [{ metadata: { title: 'Low tide' } }, 'Low tide'], ['denied', 'Unavailable'], ['error', 'Unavailable'],
  ]) {
    outcome = value;
    events = [];
    logic.setData({ track: 'Previous' });
    const result = logic.call('refresh');
    requireThat(typeof result?.then === 'function', 'Return a promise for the refresh');
    await result;
    const state = JSON.parse(logic.snapshot());
    requireThat(state.data.track === expected && state.patches.at(-1)?.track === expected, `Expected track ${expected}`);
    const order = events.filter((item, i) => !i || item !== 'close' || events[i - 1] !== 'close');
    requireThat(order.join() === (value === 'denied' ? 'request' : 'request,read,settle,close'),
      `Unexpected session operations: ${events.join()}`);
  }
  return true;
}
