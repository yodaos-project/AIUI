import { existsSync, lstatSync, mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { git, hash, json, publicPath, revision, workingFile } from './teachkit.mjs';

function identify(repo, expected) {
  if (!expected && repo === '.') {
    // A single local repository can be identified without a remote or a machine path.
    return hash(git(repo, 'rev-list', '--max-parents=0', 'HEAD').trim().split('\n').sort().join('\n'));
  }
  const remote = git(repo, 'remote', 'get-url', 'origin').trim()
    .replace(/^git@([^:]+):/, '$1/').replace(/^https:\/\//, '').replace(/\.git$/, '');
  if (!expected || remote !== expected) throw new Error('Unexpected source identity');
  return hash(remote);
}

function reviewScope({ skills, baseline }, args) {
  const evidence = args.evidence ? publicPath(args.evidence) : null;
  let targets;
  if (args.targets) targets = args.targets.split(',').map(publicPath);
  else {
    const folders = skills.map(path => path + '/');
    if (!folders.length) throw new Error('Provide review targets or a developer Skill');
    const current = git('.', 'ls-files', '-z', '--', ...folders).split('\0');
    if (folders.some(folder => !current.includes(folder + 'SKILL.md'))) throw new Error('Missing tracked Skill entry');
    targets = [...new Set([
      ...git('.', 'ls-tree', '-rz', '--name-only', baseline, '--', ...folders).split('\0'),
      ...current,
    ].filter(file => /\.(md|mdx)$/i.test(file)).map(publicPath))];
  }
  // Only public local references supply labels. Never copy identifiers from the upstream diff.
  const terms = new Set(args.terms ? args.terms.split(',') : []);
  if (!args.terms) {
    for (const file of evidence ? [evidence] : targets) {
      if (!existsSync(file)) continue;
      for (const match of workingFile(file).matchAll(/`([A-Za-z][\w.-]{2,79})(?:\([^`\n]*\))?`/g)) terms.add(match[1]);
    }
  }
  if (![...terms].every(term => /^[a-zA-Z_][\w.-]{0,79}$/.test(term))) throw new Error('Expected public identifier terms');
  return { terms: [...terms], evidence, targets };
}

function location(baseline, file, terms) {
  const current = existsSync(file) ? workingFile(file) : null;
  const wasTracked = git('.', 'ls-tree', baseline, '--', file).trim();
  const prior = wasTracked ? git('.', 'show', baseline + ':' + file) : null;
  const status = current === null ? 'missing' : prior === null ? 'new' : current === prior ? 'unchanged' : 'modified';
  const match = source => terms.filter(term => source?.includes(term));
  return { file, status, before: match(prior), after: match(current), digest: current === null ? null : hash(current) };
}

function areaFor(file) {
  if (/(?:^|\/)(?:tests?|specs?)\/|\.(?:test|spec)\./i.test(file)) return 'tests';
  if (/examples?|samples?/i.test(file)) return 'examples';
  if (/docs?\/|\.mdx?\b/i.test(file)) return 'docs';
  if (/api|bindings?|\.d\.ts\b|\.idl\b/i.test(file)) return 'api';
  if (/(?:^|\/)(src|source|lib)\/|\.(?:[cm]?[jt]sx?|rs|kt|java|swift|c|cc|cpp|cxx|h|hpp|go|py|rb|cs|dart|zig|m|mm|lua|php|sh)\b/i.test(file)) return 'source';
  return 'other';
}

function changeSet(repo, from, to, baseline, rule) {
  const changes = format => git(repo, 'diff', '--no-ext-diff', '--no-textconv', '--find-renames', ...format, from, to, '--');
  const groups = Object.fromEntries(['source', 'api', 'docs', 'examples', 'tests', 'other'].map(name =>
    [name, { files: 0, removed: 0, added: 0 }]));
  // Let Git count binary files, renames and type changes instead of counting patch headers.
  const stats = changes(['--numstat', '-z']).split('\0');
  for (let i = 0; i < stats.length - 1; i++) {
    const [, added, removed, name] = stats[i].match(/^([\d-]+)\t([\d-]+)\t([\s\S]*)$/);
    if (!name) i += 2; // A rename has separate old and new names after an empty field.
    const group = groups[areaFor(name || stats[i])];
    group.files++;
    group.added += Number(added) || 0;
    group.removed += Number(removed) || 0;
  }
  const diff = changes(['-U0']);
  const hits = Object.create(null);
  for (const file of diff.split(/^diff --git /m).slice(1)) {
    const [header, ...lines] = file.split('\n');
    const area = areaFor(header);
    let hunk = false;
    for (const line of lines) {
      if (line.startsWith('@@')) hunk = true;
      if (!hunk || !/^[+-]/.test(line)) continue;
      const side = line[0] === '+' ? 'added' : 'removed';
      for (const term of rule.terms) {
        if (!line.includes(term)) continue;
        const counts = hits[term] ??= { added: 0, removed: 0, areas: {} };
        counts[side]++;
        counts.areas[area] = (counts.areas[area] || 0) + 1;
      }
    }
  }
  // Only reviewed, public labels and repository-local targets leave the comparison.
  const impacts = Object.keys(hits).length ? [{
    hits,
    evidence: rule.evidence ? location(baseline, rule.evidence, Object.keys(hits)) : null,
    targets: rule.targets.map(file => location(baseline, file, Object.keys(hits))),
  }] : [];
  return { groups, impacts };
}

export function sync(config, args) {
  const state = '.teachkit/state.json';
  const repo = args.repo || '.';
  const identity = identify(repo, args.identity);
  const previous = existsSync(state) ? json(state) : null;
  const to = revision(repo, args.to || 'HEAD');
  if (previous && (identity !== previous.identity || (args.from && previous.commit !== to))) {
    throw new Error('Use the confirmed source and omit --from');
  }
  const from = revision(repo, previous?.commit ?? args.from);
  if (from === to) return { status: 'unchanged', from, to };
  const scope = reviewScope(config, args);
  const proposal = { identity, from, to, project: config.baseline, scope: hash(JSON.stringify(scope)),
    termCount: scope.terms.length, ...changeSet(repo, from, to, config.baseline, scope) };
  const review = hash(JSON.stringify(proposal));
  if (!args.confirm) return { status: 'review', ...proposal, review };
  if (args.confirm !== review) throw new Error('Review changed or confirmation invalid');
  if (proposal.impacts.some(rule => (rule.evidence && !rule.evidence.digest) || rule.targets.some(target => !target.digest))) {
    throw new Error('Review targets missing');
  }
  mkdirSync('.teachkit', { recursive: true });
  if (lstatSync('.teachkit').isSymbolicLink()) throw new Error('Invalid state directory');
  const lock = state + '.lock';
  writeFileSync(lock, JSON.stringify({ identity, commit: to, review }, null, 2) + '\n', { flag: 'wx' });
  try {
    if (JSON.stringify(previous) !== JSON.stringify(existsSync(state) ? json(state) : null)) {
      throw new Error('Confirmed state changed during review');
    }
    renameSync(lock, state);
  } finally { rmSync(lock, { force: true }); }
  return { status: 'confirmed', from, to, review };
}
