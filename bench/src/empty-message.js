// Classify the branch instead of counting unrelated text in the populated state.
// Never execute template code. Unsupported guards require manual verification.
function trueWhenEmpty(value, { flag, list }) {
  const expr = value.match(/^\s*\{\{([^{}]+)\}\}\s*$/)?.[1].replace(/\s+/g, '');
  const length = list + '.length';
  if (!expr) return null;
  if ([flag, length + '==0', length + '===0', '!' + length].includes(expr)) return true;
  if (['!' + flag, length, length + '>0'].includes(expr)) return false;
  return null;
}

// Keep numbers separate from text. A bound length can supply a count but
// cannot serve as the entire empty-state message.
function messageParts(text, data) {
  return text.split(/\{\{([^{}]*)\}\}/g).map((part, index) => {
    if (index % 2 === 0) return part;
    const key = part.trim();
    const length = key.match(/^([A-Za-z_$][\w$]*)\s*\.\s*length$/);
    if (length && Array.isArray(data[length[1]])) return data[length[1]].length;
    const value = data[key];
    return typeof value === 'string' || typeof value === 'number' ? value : null;
  });
}

const normalize = text => text.normalize('NFKC').toLowerCase().replace(/\s+/gu, '');

// Only whole clauses matching a task-declared count format make a claim about
// list size. Other numbers may be part of a query, a model name or a retry delay.
function countsAgree(parts, formats, size) {
  // Leave a placeholder for unsupported expressions without evaluating them.
  const copy = parts.map(part => part ?? '\uFFFC').join('');
  for (const clause of copy.split(/[.,;!?。，；！？]/u)) {
    const text = normalize(clause);
    const token = text.match(/\d+|\uFFFC/u)?.[0];
    if (!token || !formats.has(text.replace(token, '{count}'))) continue;
    if (token === '\uFFFC') return null;
    if (Number(token) !== size) return false;
  }
  return true;
}

/**
 * Check visible empty-state text outside repeated items against the live list.
 * Unsupported conditions or count bindings require manual verification.
 */
export function hasEmptyMessage(source, data, fields) {
  const clean = source.replace(/<!--[\s\S]*?-->|<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '');
  const page = clean.match(/<page\b[^>]*>([\s\S]*?)<\/page>/i)?.[1];
  if (!page || !Array.isArray(data[fields.list])) return false;
  const empty = data[fields.list].length === 0;
  const formats = new Set((fields.countFormats || []).map(normalize));
  const stack = [{ visible: true, emptyBranch: false }];
  let found = false;
  for (const match of page.matchAll(/<\/?([\w-]+)\b((?:"[^"]*"|'[^']*'|[^'">])*)>|([^<]+)/g)) {
    const [, tag, attrs, text] = match;
    const parent = stack.at(-1);
    if (text) {
      if (!parent.visible || !parent.emptyBranch || !['text', 'view'].includes(parent.tag)) continue;
      const parts = messageParts(text, data);
      if (!parts.some(part => typeof part === 'string' && part.trim())) continue;
      found = true;
      if (formats.size) {
        const valid = countsAgree(parts, formats, data[fields.list].length);
        if (valid !== true) return valid;
      }
      continue;
    }
    if (match[0].startsWith('</')) {
      if (stack.length === 1 || stack.pop().tag !== tag) return null;
      continue;
    }
    const node = { tag, visible: parent.visible, emptyBranch: parent.emptyBranch };
    const attributes = new Map([...attrs.matchAll(/([\w:-]+)(?:\s*=\s*(["'])(.*?)\2)?/g)]
      .filter(([, key]) => /^(?:(?:ink|wx):(?:if|elif|else|for)|hidden|style)$/.test(key))
      .map(([, key, , value]) => [key.replace(/^(ink|wx):/, ''), value]));
    if (attributes.has('for') || /(?:display:\s*none|visibility:\s*hidden)/i.test(attributes.get('style'))) node.visible = false;
    if (attributes.has('elif')) return null;
    if (attributes.has('else')) {
      if (parent.lastIf === undefined) return null;
      node.emptyBranch ||= !parent.lastIf;
      node.visible &&= empty !== parent.lastIf;
    }
    delete parent.lastIf;
    for (const key of ['if', 'hidden']) {
      if (!attributes.has(key)) continue;
      const value = attributes.get(key);
      if (key === 'hidden' && !value) { node.visible = false; continue; }
      const positive = trueWhenEmpty(value || '', fields);
      if (positive === null) return null;
      if (key === 'if') parent.lastIf = positive;
      const visibleWhenEmpty = key === 'if' ? positive : !positive;
      node.emptyBranch ||= visibleWhenEmpty;
      node.visible &&= empty === visibleWhenEmpty;
    }
    if (!/\/\s*$/.test(attrs)) stack.push(node);
  }
  return stack.length === 1 ? found : null;
}
