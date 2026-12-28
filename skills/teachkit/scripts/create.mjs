import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve, sep } from 'node:path';
import { git, hash } from './teachkit.mjs';

// This function is the entire child program. No imports from the project or SDK execution.
async function generate() {
  const fs = await import('node:fs');
  for (const scope of ['fs.read', 'fs.write', 'child', 'worker', 'net']) {
    if (process.permission.has(scope)) throw new Error('Unexpected permission');
  }
  for (const name of ['skill', 'checks', 'history']) {
    try { fs.readFileSync('../' + name); throw new Error('Isolation failed'); }
    catch (e) { if (e.code !== 'ERR_ACCESS_DENIED') throw e; }
  }
  let input = '';
  for await (const chunk of process.stdin.setEncoding('utf8')) input += chunk;
  const { name, manifest, source, docs, api, example } = JSON.parse(input);
  const { name: pkg, version, description } = JSON.parse(manifest);
  const exported = [...source.matchAll(/^export\s+(?:async\s+)?(?:class|function|const)\s+(\w+)/gm)].map(m => m[1]);
  const sections = docs.split(/^## /m);
  const section = title => sections.find(s => s.startsWith(title + '\n'))?.slice(title.length).trim();
  const reference = section(api);
  const sample = section(example)?.match(/\x60{3}(?:js|javascript)\n([\s\S]*?)\x60{3}/)?.[1];
  const methods = [...reference.matchAll(/^### .+?\.(\w+)\(/gm)].map(m => m[1]);
  const verified = methods.filter(method => source.includes(' ' + method + '('));
  if (!description || !version || !verified.length || !sample?.includes(pkg)
    || !exported.some(symbol => sample.includes(symbol))) throw new Error('Missing public evidence');
  const skill = [
    '---', 'name: ' + name,
    'description: ' + JSON.stringify('Develop and review integrations using ' + pkg + '. ' + description),
    '---', '', '# ' + pkg + ' ' + version, '',
    'Use [the API reference](./references/api.md) to choose a method and check its parameters, credentials, success conditions and failure handling.',
    'Start with [the usage example](./assets/example.mjs). Supply environment variables from the server. Test with local substitutes before any authorized live request.', '',
    'The source exports ' + exported.join(', ') + '. Documented calls found in source include ' + verified.join(', ') + '.', '',
    'For other versions, verify the installed package before relying on these contracts.', '',
  ].join('\n');
  process.stdout.write(JSON.stringify({ skill, reference: '# ' + pkg + ' API\n\n' + reference + '\n',
    sample, package: pkg, version, exported, verified }));
}

function publicBlob(revision, file, pin) {
  if (!/^[\w./-]+$/.test(file) || file.split('/').some(s => !s || s === '..' || s === '.')
    || !/^[a-f0-9]{40}$/.test(pin)) throw new Error('Invalid public input');
  const entry = git('.', 'ls-tree', revision, '--', file);
  if (!entry.startsWith('100') || !entry.includes(' blob ' + pin + '\t')) throw new Error('Unreviewed public input');
  return git('.', 'cat-file', 'blob', pin);
}

export function create({ baseline, create: spec }, { out }) {
  if (!out || basename(out) !== spec.name || !/^[a-z0-9-]+$/.test(spec.name)) throw new Error('Supply a fresh external Skill directory named ' + spec.name);
  const parent = realpathSync(dirname(resolve(out)));
  const root = realpathSync('.');
  if (parent === root || parent.startsWith(root + sep)) throw new Error('Use an external destination');
  const { name, api, example, packageRoot, files } = spec;
  const input = { name, api, example };
  for (const role of ['manifest', 'source', 'docs']) {
    const [file, pin] = files[role];
    input[role] = publicBlob(baseline, packageRoot + '/' + file, pin);
  }
  const license = publicBlob(baseline, ...spec.license);
  const dir = mkdtempSync(join(tmpdir(), 'teachkit-create-'));
  try {
    const cwd = join(dir, 'empty');
    mkdirSync(cwd);
    for (const marker of ['skill', 'checks', 'history']) writeFileSync(join(dir, marker), 'sentinel');
    const child = spawnSync(process.execPath, ['--permission', '--input-type=module', '--eval', 'await (' + generate + ')()'],
      { cwd, env: {}, input: JSON.stringify(input), encoding: 'utf8', timeout: 10000 });
    if (child.status !== 0) throw new Error('Isolated creation failed. Check Node permission support and public SDK inputs.');
    const { skill, reference, sample, ...summary } = JSON.parse(child.stdout);
    const output = { 'SKILL.md': skill, 'references/api.md': reference, 'assets/example.mjs': sample, LICENSE: license };
    mkdirSync(out);
    mkdirSync(join(out, 'references'));
    mkdirSync(join(out, 'assets'));
    for (const [file, data] of Object.entries(output)) writeFileSync(join(out, file), data, { flag: 'wx' });
    return { ...summary, inputs: files, digest: hash(JSON.stringify(output)), deniedReads: 3, modelEvaluation: 'not-run' };
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
