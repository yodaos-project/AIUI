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

/**
 * Find nonempty copy in an empty-state branch, outside repeated items.
 * Return null for unsupported branching. This is a source check, not a renderer.
 */
export function hasEmptyMessage(source, data, fields) {
  const clean = source.replace(/<!--[\s\S]*?-->|<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '');
  const page = clean.match(/<page\b[^>]*>([\s\S]*?)<\/page>/i)?.[1];
  if (!page || !Array.isArray(data[fields.list])) return false;
  const empty = data[fields.list].length === 0;
  const stack = [{ visible: true, emptyBranch: false }];
  let found = false;
  for (const match of page.matchAll(/<\/?([\w-]+)\b((?:"[^"]*"|'[^']*'|[^'">])*)>|([^<]+)/g)) {
    const [, tag, attrs, text] = match;
    const parent = stack.at(-1);
    if (text) {
      if (!parent.visible || !parent.emptyBranch || !['text', 'view'].includes(parent.tag)) continue;
      const copy = text.replace(/\{\{(.*?)\}\}/g, (_, key) => {
        const value = data[key.trim()];
        return typeof value === 'string' ? value : '';
      });
      if (copy.trim()) found = true;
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
