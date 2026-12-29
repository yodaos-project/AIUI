import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { posix } from 'node:path';
import { test } from 'node:test';
import GithubSlugger from 'github-slugger';
import { fromMarkdown } from 'mdast-util-from-markdown';
import { toString } from 'mdast-util-to-string';

// Only explicit markers on ATX headings belong in the index. Keep 1 and 1.0 distinct.
const marker = /^<!-- aiui-stability: (module|member)=(0|1|1\.0|1\.1|1\.2|2|3) -->$/;

function markedTargets(files) {
  const targets = new Map();
  for (const file of files) {
    const source = readFileSync(file, 'utf8');
    if (!source.includes('<!-- aiui-stability:')) continue;
    const lines = source.split(/\r?\n/);
    const slugger = new GithubSlugger();
    let ordinal = 0;
    for (const node of fromMarkdown(source).children) {
      if (node.type !== 'heading') continue;
      // Unmarked headings also affect duplicate anchors, e.g. #environment-1.
      const slug = slugger.slug(toString(node));
      const line = node.position.start.line;
      const match = marker.exec(lines[line]);
      if (!match || !lines[line - 1].startsWith('#') || lines[line + 1] !== '') continue;
      const key = node.depth === 1 ? file : `${file}#${slug}`;
      assert(!targets.has(key), `Duplicate stability target: ${key}`);
      // Pair translations by marked heading order, even when the slugs differ.
      targets.set(key, {
        file: file.replace(/\.en-US\.md$/, '.md'),
        ordinal: ordinal++,
        kind: match[1],
        level: match[2],
      });
    }
  }
  return targets;
}

function checkIndex(files, english) {
  const index = english ? 'documentation/3-api/stability.en-US.md' : 'documentation/3-api/stability.md';
  const source = readFileSync(index, 'utf8');
  const targets = markedTargets(files.filter(file => file.endsWith('.en-US.md') === english));
  // Use the localized names in the guide's own level definitions.
  const names = new Map();
  for (const [, level, name] of source.matchAll(/^\| ([\d.]+) \| \*\*([^*]+?)\.?\*\*/gm)) {
    names.set(level, name);
  }

  const rows = [];
  let kind = 'module';
  for (const line of source.split(/\r?\n/)) {
    if (line.startsWith('### ')) {
      kind = /^### (单独标注的成员|Individually rated members)$/.test(line) ? 'member' : 'module';
    }
    if (!line.startsWith('| [')) continue;
    const row = /^\| \[.+?\]\(([^)]+)\) \| ([^|]+) \| .+ \|$/.exec(line);
    assert(row, `${index}: malformed stability row: ${line}`);
    const key = posix.join(posix.dirname(index), decodeURIComponent(row[1]));
    const target = targets.get(key);
    assert(target, `${index}: unmarked or repeated target: ${key}`);
    assert.equal(target.kind, kind, key);
    assert(names.has(target.level), `${index}: missing definition for ${target.level}`);
    assert.equal(row[2], `**${target.level} — ${names.get(target.level)}**`, key);
    targets.delete(key);
    rows.push(target);
  }
  assert(rows.length > 0, `${index}: no stability entries`);
  assert.deepEqual([...targets.keys()], [], `${index}: missing stability entries`);
  return rows;
}

test('both stability indexes match every marked heading and its localized level', () => {
  const files = execFileSync('git', ['ls-files', '-z', 'documentation/*.md'], { encoding: 'utf8' });
  const paths = files.split('\0').filter(Boolean);
  assert.deepEqual(checkIndex(paths, false), checkIndex(paths, true));
});
