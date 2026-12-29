/** Static WXML checks for template content, tap bindings and named fragments. */
import assert from 'node:assert/strict';
import path from 'node:path';
import { readWorkspace } from './workspace.js';

/**
 * Find the tap handler for a button with the requested visible label. The
 * lightweight tag walk supports a handler on the button or a wrapping node
 * and ignores > inside quoted attributes; it is not a full template parser.
 * @returns {string | null} Bound handler name, if a matching button exists.
 */
export function boundButtonHandler(source, label) {
  const normalize = value => value.replace(/\s+/g, ' ').trim().toLowerCase();
  const wanted = normalize(label);
  const escaped = wanted.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const wordMatch = /^[a-z0-9 ]+$/.test(wanted) ? new RegExp(`(?:^|[^a-z0-9])${escaped}(?=$|[^a-z0-9])`) : null;

  const matchesLabel = text => {
    const actual = normalize(text);
    return actual === wanted || (wordMatch ? wordMatch.test(actual) : actual.includes(wanted));
  };

  const stack = [];
  const tags = /<(?:"[^"]*"|'[^']*'|[^'">])*>/g;
  let previous = 0;

  for (const match of source.matchAll(tags)) {
    const text = source.slice(previous, match.index);
    for (const node of stack) {
      if (node.tag === 'button') node.text += text;
    }

    const token = match[0];
    const close = token.match(/^<\/([A-Za-z][\w-]*)\s*>/);
    if (close) {
      while (stack.length) {
        const node = stack.pop();
        if (node.tag === 'button' && matchesLabel(node.text) && node.handler) {
          return node.handler;
        }
        if (node.tag === close[1].toLowerCase()) break;
      }
      previous = match.index + token.length;
      continue;
    }

    const open = token.match(/^<([A-Za-z][\w-]*)\b/);
    if (open && !/\/\s*>$/.test(token)) {
      const ownHandler = token.match(/\b(?:bind|catch)tap\s*=\s*(["'])([A-Za-z_$][\w$]*)\1/i)?.[2];
      const ancestorHandler = [...stack].reverse().find(node => node.handler)?.handler;
      stack.push({ tag: open[1].toLowerCase(), text: '', handler: ownHandler || ancestorHandler });
    }
    previous = match.index + token.length;
  }
  return null;
}

export function checkTemplate(source, check) {
  if (check.attributes) {
    const template = source.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '').replace(/<!--[\s\S]*?-->/g, '');
    const nodes = [...template.matchAll(/<([a-z][\w-]*)\b((?:"[^"]*"|'[^']*'|[^'">])*)>/g)];
    if (!nodes.some(match => {
      if (check.tag && match[1] !== check.tag) return false;
      const attributes = Object.fromEntries([...match[2].matchAll(/([\w:-]+)\s*=\s*(["'])(.*?)\2/g)].map(attr => [attr[1], attr[3]]));
      return Object.entries(check.attributes).every(([name, value]) => attributes[name] === value);
    })) return false;
  }
  if (check.tag && !new RegExp(`<${check.tag}(?=[\\s/>])`).test(source)) return false;
  if (check.text && !source.includes(check.text)) return false;
  if (check.binding) {
    const bindings = [...source.matchAll(/\{\{([^}]*)\}\}/g)];
    if (!bindings.some(match => new RegExp(`\\b${check.binding}\\b`).test(match[1]))) return false;
  }
  if (check.event && !new RegExp(`(?:bind|catch)tap=["']${check.event}["']`).test(source)) return false;
  return !check.eventLabel || Boolean(boundButtonHandler(source, check.eventLabel));
}

// Only the flat, unconditional fragment requested by the exercise. Consume the
// full token stream so a commented example or a shadowing declaration cannot pass.
function fragmentTags(source) {
  const clean = source.replace(/<!--[\s\S]*?-->/g, '').trim();
  const token = /<([a-z]+)((?:\s+[\w:-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/>|>)|<\/([a-z]+)\s*>|(\{\{\s*label\s*\}\})/y;
  const result = [];
  const stack = [];
  for (let i = 0; i < clean.length;) {
    if (/\s/.test(clean[i])) { i++; continue; }
    token.lastIndex = i;
    const match = token.exec(clean);
    assert(match, 'Expected static fragment markup');
    i = token.lastIndex;
    const [, name, attrs, end, close, binding] = match;
    if (close) {
      assert(stack.pop() === close, 'Unbalanced tags');
      continue;
    }
    const fields = Object.create(null);
    for (const [, key, , value] of (attrs || '').matchAll(/([\w:-]+)\s*=\s*(["'])([\s\S]*?)\2/g)) {
      assert(!Object.hasOwn(fields, key), 'Duplicate attribute');
      fields[key] = value;
    }
    result.push({ name: binding ? 'label' : name, depth: stack.length, fields });
    if (end === '>') stack.push(name);
  }
  assert(!stack.length, 'Unclosed tag');
  return result;
}

export async function checkNamedFragment(check, workspace) {
  const lib = fragmentTags(await readWorkspace(workspace, check.templatePath));
  assert(lib.map(t => t.name + t.depth).join() === 'template0,text1,label2'
    && lib[0].fields.name === 'tripLabel' && Object.keys(lib[0].fields).length === 1
    && Object.keys(lib[1].fields).every(key => key === 'class' || key === 'id'),
    'Expected a top-level tripLabel definition displaying its local label');
  const nodes = fragmentTags(await readWorkspace(workspace, check.path));
  const ref = nodes.find(node => node.name === 'import');
  const call = nodes.find(node => node.name === 'template');
  assert(nodes.length === 2 && ref?.depth === 0 && call?.depth === 0
    && Object.keys(ref.fields).length === 1 && Object.keys(call.fields).length === 2
    && call.fields.is === 'tripLabel', 'Expected a top-level import and an unconditional tripLabel call');
  const src = ref.fields.src?.trim();
  assert(src && !src.startsWith('//') && !/[\\:?#]/.test(src), 'Invalid package import');
  const target = src.startsWith('/') ? src.slice(1) : path.posix.join(path.posix.dirname(check.path), src);
  assert(path.posix.normalize(target) === check.templatePath, 'Import resolves to the wrong fragment');
  const data = call.fields.data?.match(/^\s*\{\{\s*([\s\S]+?)\s*\}\}\s*$/)?.[1] || '';
  const members = data.startsWith('{') && data.endsWith('}') ? data.slice(1, -1).trim() : data;
  assert(data === 'trip' || /^(?:\.\.\.\s*trip|(?:label|'label'|"label")\s*:\s*trip\s*\.\s*label)\s*,?$/.test(members),
    'Pass trip.label into the local label field');
  return true;
}
