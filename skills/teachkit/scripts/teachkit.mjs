#!/usr/bin/env node
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

export const hash = data => createHash('sha256').update(data).digest('hex');
export const json = file => JSON.parse(readFileSync(file, 'utf8'));

export function git(repo, ...args) {
  try {
    return execFileSync('git', ['--no-optional-locks', '-C', repo, ...args], {
      encoding: 'utf8', maxBuffer: 64 * 1024 ** 2, stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch {
    throw new Error('Git read failed. Check repository, local revisions and paths.');
  }
}

export async function temporary(run) {
  const dir = mkdtempSync(join(tmpdir(), 'teachkit-'));
  try { return await run(dir); }
  finally { rmSync(dir, { recursive: true, force: true }); }
}

// Materialize tracked text files at a pinned commit. Do not follow links or copy local outputs.
export function snapshot(revision, folder, destination) {
  const entries = git('.', 'ls-tree', '-r', '-z', revision, '--', folder + '/').split('\0').filter(Boolean);
  if (!entries.length) throw new Error('Empty Git snapshot');
  for (const entry of entries) {
    const [mode, file] = entry.split('\t');
    if (!mode.startsWith('100') || !file?.startsWith(folder + '/')) throw new Error('Expected regular files');
    const target = join(destination, file.slice(folder.length + 1));
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, git('.', 'show', revision + ':' + file), { flag: 'wx' });
  }
}

export async function learn(config, args, adapter) {
  const cases = new Map();
  for (const item of config.feedback) {
    if (!item.key || !item.source || !item.gap || !item.revision) throw new Error('Incomplete feedback evidence');
    const old = cases.get(item.key);
    if (old && (old.probe !== item.probe || old.revision !== item.revision)) throw new Error('Conflicting probes for one gap');
    if (old) {
      if (!old.sources.some(s => JSON.stringify(s) === JSON.stringify(item.source))) old.sources.push(item.source);
    } else cases.set(item.key, { ...item, sources: [item.source] });
  }
  const selected = [...cases.values()].filter(c => !args.case || c.key === args.case);
  if (!selected.length) throw new Error('Unknown feedback case');
  const results = [];
  for (const item of selected) {
    const revision = item.revision === 'baseline' ? config.baseline : item.revision;
    if (!/^[a-f0-9]{40}$/.test(revision) || git('.', 'rev-parse', '--verify', revision + '^{commit}').trim() !== revision) {
      throw new Error('Missing pinned reproduction');
    }
    const evidence = await adapter.reproduce(item, revision);
    results.push({ key: item.key, sources: item.sources, revision, gap: item.gap, ...evidence });
  }
  return { results, passed: results.every(r => r.reproduced && r.fixed) };
}

async function main([command, ...argv]) {
  const modes = {
    sync: ['repo', 'identity', 'from', 'to', 'confirm'],
    learn: ['case'],
    evaluate: ['tasks', 'mode', 'provider', 'model', 'max-steps', 'device'],
    improve: [], create: ['out'],
  };
  if (!Object.hasOwn(modes, command)) throw new Error('Use sync, learn, evaluate, improve or create');
  const options = Object.fromEntries(modes[command].map(k => [k, { type: 'string' }]));
  const { values: args } = parseArgs({ args: argv, options });
  const config = json('.teachkit/config.json');
  const state = '.teachkit/state.json';
  let result;
  if (command === 'sync') result = (await import('./sync.mjs')).sync(config, args, state);
  else if (command === 'create') result = (await import('./create.mjs')).create(config, args);
  else {
    const adapter = await import(pathToFileURL(resolve(config.adapters[command])));
    result = command === 'learn' ? await learn(config, args, adapter) : await adapter[command](config, args);
  }
  console.log(JSON.stringify({ command, baseline: config.baseline, ...result }, null, 2));
  if (result.passed === false) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).catch(error => {
    // Do not print Git stderr, provider responses, local paths or stack traces.
    console.error(error.code ? 'TeachKit failed (' + error.code + ')' : error.message);
    process.exitCode = 2;
  });
}
