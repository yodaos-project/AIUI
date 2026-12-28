import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve, sep } from 'node:path';
import { git, hash, json, publicPath } from './teachkit.mjs';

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
  const { name, manifest, source, docs, api, example, symbol, suffix } = JSON.parse(input);
  // Language-independent path: require the public symbol in all three reviewed files.
  if (symbol) {
    if (![source, api, example].every(text => text.includes(symbol))) throw new Error('Missing public evidence');
    const skill = [
      '---', 'name: ' + name,
      'description: Develop and review code using ' + symbol + ' and its documented behavior.',
      '---', '', '# ' + symbol, '',
      'Read the [API contract](./references/api.md) before implementing or changing a call.',
      'Start with the [example](./assets/example' + suffix + '). Check failure and cleanup behavior against a local test before deployment.', '',
    ].join('\n');
    process.stdout.write(JSON.stringify({ skill, reference: api, sample: example, verified: [symbol] }));
    return;
  }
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

function pin(revision, file) {
  publicPath(file);
  if (/(^|\/)(?:skills|bench|tests?|fixtures|traces?|outputs?|runs?)(?:\/|$)/i.test(file)) {
    throw new Error('Use standalone public inputs');
  }
  const entry = git('.', 'ls-tree', revision, '--', file);
  const blob = entry.match(/^100(?:644|755) blob ([a-f0-9]{40})\t/);
  if (!blob || entry.trimEnd().split('\t')[1] !== file) throw new Error('Unreviewed public input');
  return [file, blob[1]];
}

function selection({ baseline, skills }, args) {
  if (Boolean(args.package) === Boolean(args.input)) throw new Error('Choose a package or a public file selection');
  const spec = args.input && json(args.input);
  let name, symbol, suffix, paths;
  if (args.input) {
    ({ name, symbol } = spec);
    suffix = spec.example?.match(/\.[a-zA-Z0-9]{1,12}$/)?.[0];
    if (!suffix || !/^[A-Za-z_][\w.:]{1,100}$/.test(symbol || '')) throw new Error('Expected a public symbol and example');
    paths = { source: spec.source, api: spec.api, example: spec.example, license: spec.license ?? 'LICENSE' };
  } else {
    const folder = args.package === '.' ? '' : publicPath(args.package) + '/';
    name = folder ? basename(args.package) + '-dev' : 'package-dev';
    suffix = '.mjs';
    paths = { manifest: folder + 'package.json', source: folder + 'index.js', docs: folder + 'README.md', license: 'LICENSE' };
  }
  if (!/^[a-z0-9-]+$/.test(name || '')) throw new Error('Expected a lowercase Skill name');
  const inputs = {};
  for (const [role, file] of Object.entries(paths)) {
    if (skills.some(dir => file?.startsWith(dir + '/'))) throw new Error('Cannot use an existing Skill');
    inputs[role] = pin(baseline, file);
  }
  if (new Set(Object.values(paths)).size !== Object.keys(paths).length) throw new Error('Use distinct inputs');
  return { baseline, name, symbol, suffix, inputs };
}

export function create(config, args) {
  const selected = selection(config, args);
  const review = hash(JSON.stringify(selected));
  const { name, symbol, suffix, inputs } = selected;
  const { out, confirm } = args;
  if (!confirm && !out) return { status: 'review', ...selected, review };
  if (review !== confirm) throw new Error('Review changed or confirmation invalid');
  if (!out || basename(out) !== name) throw new Error('Supply a new external output directory matching the Skill name');
  const parent = realpathSync(dirname(resolve(out)));
  const root = realpathSync('.');
  if (parent === root || parent.startsWith(root + sep)) throw new Error('Use an external destination');
  // Only confirmed blob IDs, never working copies. Keep the license out of the child.
  const read = role => git('.', 'cat-file', 'blob', inputs[role][1]);
  const input = symbol ? { name, symbol, suffix, source: read('source'), api: read('api'), example: read('example') }
    : { name, api: 'API', example: 'Usage', manifest: read('manifest'), source: read('source'), docs: read('docs') };
  const license = read('license');
  const dir = mkdtempSync(join(tmpdir(), 'teachkit-create-'));
  try {
    const cwd = join(dir, 'empty');
    mkdirSync(cwd);
    for (const marker of ['skill', 'checks', 'history']) writeFileSync(join(dir, marker), 'sentinel');
    const child = spawnSync(process.execPath, ['--permission', '--input-type=module', '--eval', 'await (' + generate + ')()'],
      { cwd, env: {}, input: JSON.stringify(input), encoding: 'utf8', timeout: 10000 });
    if (child.status !== 0) throw new Error('Isolated creation failed. Check Node permission support and public SDK inputs.');
    const { skill, reference, sample, ...summary } = JSON.parse(child.stdout);
    const output = { 'SKILL.md': skill, 'references/api.md': reference, ['assets/example' + suffix]: sample, LICENSE: license };
    mkdirSync(out);
    mkdirSync(join(out, 'references'));
    mkdirSync(join(out, 'assets'));
    for (const [file, data] of Object.entries(output)) writeFileSync(join(out, file), data, { flag: 'wx' });
    return { ...summary, inputs, review, digest: hash(JSON.stringify(output)), deniedReads: 3, modelEvaluation: 'not-run' };
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
