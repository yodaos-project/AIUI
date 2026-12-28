import { readFileSync } from 'node:fs';
import { hash } from '../skills/teachkit/scripts/teachkit.mjs';
import { evaluate } from './evaluate.mjs';

// An intentionally limited, repeatable retrieval probe. No task IDs, tests or old outputs.
export function selectGuide(prompt, entry) {
  const devices = prompt.match(/\bRokid(?:Glasses\d+| Color)\b/gi) || [];
  for (const line of entry.split('\n')) {
    const link = line.match(/\(\.\/(references\/design\/[\w-]+\.md)\)/);
    if (link && devices.some(name => line.toLowerCase().includes(name.toLowerCase()))) return link[1];
  }
}

// Read only the simple indented scalar subset used by the guide's token table.
function tokens(guide) {
  const values = new Map(), scope = [];
  for (const line of guide.split('\n---\n')[0].split('\n')) {
    const match = line.match(/^( *)([\w-]+):(?: +("[^"]*"|[^ #]+))?/);
    if (!match) continue;
    scope.length = match[1].length / 2;
    scope.push(match[2]);
    if (match[3]) values.set(scope.join('.'), match[3].replaceAll('"', ''));
  }
  function read(key, depth = 0) {
    if (depth > 5 || !values.has(key)) throw new Error('Missing or cyclic design token');
    return values.get(key).replace(/\{([\w.-]+)\}/g, (_, ref) => read(ref, depth + 1));
  }
  return read;
}

// A fixed stand-in for a developer consuming the guide. Only a few common roles are supported.
// Keep this policy identical for both revisions and both splits.
export function stylePage(source, guide) {
  const get = tokens(guide);
  function type(name, color) {
    const key = 'typography.' + name + '.';
    return 'font-family:' + get(key + 'fontFamily') + ';font-weight:' + get(key + 'fontWeight')
      + ';font-size:' + get(key + 'fontSize') + ';color:' + get('colors.' + color);
  }
  const css = [];
  const template = source.match(/<page\b[^>]*>([\s\S]*?)<\/page>/)?.[1] || '';
  for (const [, tag, cls] of template.matchAll(/<(\w+)\b[^>]*?\bclass="([\w-]+)"/g)) {
    const rule = body => css.push('.' + cls + ' { ' + body + '; }');
    if (tag === 'button') {
      const button = key => get('components.button.' + key);
      rule('min-height:' + button('minHeight') + ';background-color:' + button('backgroundColor')
        + ';border:' + button('borderWidth') + ' solid ' + button('borderColor')
        + ';border-radius:' + button('rounded') + ';padding:' + button('padding') + ';' + type('label', 'ink-primary'));
    } else if (/^(canvas|page|root|screen)$/.test(cls)) {
      const box = key => get('components.app-canvas.' + key);
      rule('width:' + box('width') + ';height:' + box('height') + ';background-color:' + box('backgroundColor')
        + ';padding:' + box('safeInsetY') + ' ' + box('safeInsetX'));
    } else if (tag === 'text') {
      if (/^(title|headline)$/.test(cls)) rule(type('display', 'ink-primary'));
      else if (/^(reading|value|metric)$/.test(cls)) rule(type('data', 'ink'));
      else if (/^(meta(data)?|caption)$/.test(cls)) rule(type('caption', 'ink-secondary'));
      else rule(type('body', 'ink-primary'));
    }
  }
  return source.replace('</style>', css.join('\n') + '\n</style>');
}

function policy(config) {
  return (messages, step) => {
    const path = 'pages/index/index.ink';
    const results = messages.filter(m => m.role === 'tool').map(m => JSON.parse(m.content).value);
    if (step === 0) return [['read_skill', { path: 'SKILL.md' }], ['read_workspace', { path }]];
    const guide = selectGuide(messages[1].content, results[0].content);
    if (step === 1 && guide === config.design.guide) return [['read_skill', { path: guide }]];
    if (step === 2 && results[2]?.path === guide && guide) {
      return [['write_workspace', { path, content: stylePage(results[1].content, results[2].content) }], ['validate_workspace']];
    }
    if (step === 1) return [['validate_workspace']];
    return [];
  };
}

export async function improve(config) {
  const { train, holdout } = config.design;
  const report = await evaluate(config, { tasks: [...train, ...holdout].join(','), mode: 'on-demand' }, policy(config));
  const split = ids => Object.fromEntries(Object.entries(report.arms).map(([name, arm]) => {
    const rows = arm.results.filter(r => ids.includes(r.task.split('-')[0]));
    return [name, { total: rows.length, readGuide: rows.filter(r => r.designRead).length,
      requiredPassed: rows.reduce((total, r) => total + (r.required?.passed || 0), 0),
      requiredTotal: rows.reduce((total, r) => total + (r.required?.total || 0), 0),
      resolved: rows.filter(r => r.resolved).length, publicPassed: rows.filter(r => r.public?.valid).length }];
  }));
  return { ...report, policy: hash(readFileSync(import.meta.filename)), train: split(train), holdout: split(holdout), blind: false };
}
