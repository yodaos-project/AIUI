#!/usr/bin/env node
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

export const hash = data => createHash('sha256').update(data).digest('hex');
export function json(file) {
  const text = readFileSync(file === '-' ? 0 : file, 'utf8');
  try { return JSON.parse(text); } catch { throw new Error('Expected valid JSON'); }
}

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

// Reject repository escapes and hidden or generated inputs before reading them.
export function publicPath(file) {
  if (typeof file !== 'string' || file.split('/').some(part => !/^[\w@-][\w.@-]*$/.test(part))
    || /(^|\/)(?:node_modules|results|history|checks|task\.json|scenario-solutions\.json|.*\.(?:grade|infer)\.json)(?:\/|$)/i.test(file)) {
    throw new Error('Expected a public project-relative path');
  }
  return file;
}

export function workingFile(file) {
  publicPath(file);
  const parts = file.split('/');
  for (let i = 1; i <= parts.length; i++) {
    const path = parts.slice(0, i).join('/');
    if (lstatSync(path).isSymbolicLink()) throw new Error('Links are not public inputs');
  }
  return readFileSync(file, 'utf8');
}

export function revision(repo, ref) {
  if (!ref || !/^[\w][\w./~-]*$/.test(ref)) throw new Error('Supply a local revision');
  return git(repo, 'rev-parse', '--verify', '--end-of-options', ref + '^{commit}').trim();
}

function project(command, args) {
  const file = '.teachkit/config.json';
  const saved = existsSync(file) ? json(file) : {};
  const baseline = revision('.', args.baseline || saved.baseline || 'HEAD');
  let skill = saved.skill;
  if (!skill && !['learn', 'create'].includes(command)) {
    const entries = git('.', 'ls-files', '-z', '--', 'skills/*/SKILL.md').split('\0')
      .filter(path => /^skills\/[^/]+\/SKILL\.md$/.test(path) && path !== 'skills/teachkit/SKILL.md');
    if (entries.length === 1) skill = dirname(entries[0]);
  }
  if (skill) publicPath(skill);
  if (!skill && ['evaluate', 'improve'].includes(command)) throw new Error('Set skill in .teachkit/config.json');
  return { baseline, skill };
}

async function main([command, ...argv]) {
  const modes = {
    sync: ['repo', 'identity', 'from', 'to', 'terms', 'evidence', 'targets', 'confirm'],
    learn: ['case', 'problem', 'input', 'omit'],
    evaluate: ['tasks', 'mode', 'provider', 'model', 'max-steps', 'device'],
    improve: ['train', 'holdout'],
    create: ['package', 'input', 'confirm', 'out'],
  };
  if (!Object.hasOwn(modes, command)) throw new Error('Use sync, learn, evaluate, improve or create');
  const options = Object.fromEntries(['baseline', ...modes[command]].map(k => [k, { type: 'string' }]));
  const { values: args } = parseArgs({ args: argv, options });
  const config = project(command, args);
  const workflow = await import('./' + command + '.mjs');
  let bench;
  if (['learn', 'evaluate', 'improve'].includes(command)) {
    if (!existsSync('bench/teachkit.mjs')) throw new Error('This command needs the project benchmark bridge at bench/teachkit.mjs');
    bench = await import(pathToFileURL(resolve('bench/teachkit.mjs')));
  }
  const result = await workflow[command](config, args, bench);
  console.log(JSON.stringify({ command, baseline: config.baseline, ...result }, null, 2));
  if (result.passed === false) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).catch(error => {
    // Do not print Git stderr, provider responses, local paths or stack traces.
    const safe = error.constructor === Error && /^[a-z0-9 .,/()-]+$/i.test(error.message)
      && !/(^|[ (])\//.test(error.message);
    console.error(safe ? error.message : 'TeachKit failed. Check the input and project setup.');
    process.exitCode = 2;
  });
}
