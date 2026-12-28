import { existsSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { git, hash, json } from './teachkit.mjs';

function identify(repo, expected) {
  const remote = git(repo, 'remote', 'get-url', 'origin').trim()
    .replace(/^git@([^:]+):/, '$1/').replace(/^https:\/\//, '').replace(/\.git$/, '');
  if (!expected || remote !== expected) throw new Error('Unexpected source identity');
  return hash(remote);
}

function revision(repo, ref) {
  if (!ref || !/^[\w][\w./-]*$/.test(ref)) throw new Error('Supply a local version or commit');
  return git(repo, 'rev-parse', '--verify', '--end-of-options', ref + '^{commit}').trim();
}

function location(baseline, file, terms) {
  const current = existsSync(file) ? readFileSync(file, 'utf8') : null;
  const wasTracked = git('.', 'ls-tree', baseline, '--', file).trim();
  const prior = wasTracked ? git('.', 'show', baseline + ':' + file) : null;
  const status = current === null ? 'missing' : prior === null ? 'new' : current === prior ? 'unchanged' : 'modified';
  const match = source => terms.filter(term => source?.includes(term));
  return { file, status, before: match(prior), after: match(current), digest: current === null ? null : hash(current) };
}

function areaFor(file) {
  if (/examples?|samples?/i.test(file)) return 'examples';
  if (/docs?\/|\.mdx?\b/i.test(file)) return 'docs';
  if (/api|bindings?|\.d\.ts\b|\.idl\b/i.test(file)) return 'api';
  if (/\.(?:[cm]?[jt]sx?|rs|kt|java|swift|cpp|h)\b/i.test(file)) return 'source';
  return 'other';
}

function changeSet(repo, from, to, { baseline, sync: { rules } }) {
  const changes = format => git(repo, 'diff', '--no-ext-diff', '--no-textconv', '--find-renames', ...format, from, to, '--');
  const groups = Object.fromEntries(['source', 'api', 'docs', 'examples', 'other'].map(name =>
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
  const evidence = rules.map(rule => ({ ...rule, hits: Object.create(null) }));
  for (const file of diff.split(/^diff --git /m).slice(1)) {
    const [header, ...lines] = file.split('\n');
    const area = areaFor(header);
    let hunk = false;
    for (const line of lines) {
      if (line.startsWith('@@')) hunk = true;
      if (!hunk || !/^[+-]/.test(line)) continue;
      const side = line[0] === '+' ? 'added' : 'removed';
      for (const { terms, hits } of evidence) for (const term of terms) {
        if (!line.includes(term)) continue;
        const counts = hits[term] ??= { added: 0, removed: 0, areas: {} };
        counts[side]++;
        counts.areas[area] = (counts.areas[area] || 0) + 1;
      }
    }
  }
  // Only reviewed, public labels and repository-local targets leave the comparison.
  const impacts = evidence.filter(rule => Object.keys(rule.hits).length).map(rule => ({
    ...rule, evidence: location(baseline, rule.evidence, rule.terms),
    targets: rule.targets.map(file => location(baseline, file, rule.terms)),
  }));
  return { groups, impacts };
}

export function sync(config, args, state) {
  const repo = args.repo || '.';
  const identity = identify(repo, args.identity || config.sync.identity);
  const previous = existsSync(state) ? json(state) : null;
  const to = revision(repo, args.to);
  if (previous && (identity !== previous.identity || (args.from && previous.commit !== to))) {
    throw new Error('Use the confirmed source and omit --from');
  }
  const from = revision(repo, previous?.commit ?? args.from);
  if (from === to) return { status: 'unchanged', from, to };
  const proposal = { identity, from, to, ...changeSet(repo, from, to, config) };
  const review = hash(JSON.stringify(proposal));
  if (!args.confirm) return { status: 'review', ...proposal, review };
  if (args.confirm !== review) throw new Error('Review changed or confirmation invalid');
  if (proposal.impacts.some(rule => !rule.evidence.digest || rule.targets.some(target => !target.digest))) {
    throw new Error('Review targets missing');
  }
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
