import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';

test('the shared article index covers both locales exactly once', () => {
  const dir = new URL('../../articles/', import.meta.url);
  const { articles } = JSON.parse(readFileSync(new URL('index.json', dir), 'utf8'));
  assert.ok(Array.isArray(articles));

  const files = [];
  for (const { slug, publishedAt, category, featured } of articles) {
    assert.equal(typeof slug, 'string');
    assert.ok(slug.length > 0);
    assert.doesNotMatch(slug, /\.(?:md|en-US|zh-CN)$/i);
    assert.match(publishedAt, /^(?!0000)\d{4}-\d{2}-\d{2}$/);
    const date = new Date(publishedAt);
    assert.ok(!Number.isNaN(date.getTime()) && date.toISOString().startsWith(publishedAt),
      `Invalid publication date for ${slug}: ${publishedAt}`);
    if (category !== undefined) assert.equal(typeof category, 'string');
    if (featured !== undefined) assert.equal(typeof featured, 'boolean');
    files.push(`${slug}.md`, `${slug}.en-US.md`);
  }

  assert.ok(articles.filter(article => article.featured).length <= 1, 'Multiple featured articles');
  assert.deepEqual(files.sort(), readdirSync(dir).filter(name => name.endsWith('.md')).sort());
});
