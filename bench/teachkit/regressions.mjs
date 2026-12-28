import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { runInNewContext } from 'node:vm';
import { prepare } from '../src/workspace.js';
import { grade } from '../src/grader.js';
import { executeTool } from '../src/agent-tools.js';
import { getTask } from '../src/schema.js';

// Materialize the historical AIUI grader only for the local regression run.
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
  const dir = mkdtempSync(join(tmpdir(), 'aiui-regression-'));
  try { return await run(dir); }
  finally { rmSync(dir, { recursive: true, force: true }); }
}

// Materialize tracked text files at a pinned commit. Do not follow links or copy local outputs.
function snapshot(revision, folder, destination) {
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

// Permanent evidence lives with the benchmark. Use the reviewed scenario pair and
// mutate only a unique text fragment. No issue content is evaluated as source code.
export async function verify({ task: id, baseline, omit, emptyMessage = false }) {
  const task = await getTask(id);
  const solution = JSON.parse(readFileSync('bench/tests/fixtures/scenario-solutions.json', 'utf8'))[task.id];
  if (!solution) return null;
  const control = solution.files;
  const removed = { ...control };
  if (emptyMessage) {
    const file = 'pages/index/index.ink';
    const message = '<text wx:if="{{empty}}">No results</text>';
    if (!control[file].includes(message)) throw new Error('Empty message fixture changed');
    removed[file] = control[file].replace(message, '');
  } else if (omit) {
    if (!/^[\p{L}\p{N} ,.!?_-]{1,120}$/u.test(omit)) throw new Error('Expected a short literal text omission');
    const matches = Object.entries(control).filter(([, code]) => code.includes(omit));
    if (matches.length !== 1 || matches[0][1].split(omit).length !== 2) throw new Error('Omission must match once');
    const [file, code] = matches[0];
    removed[file] = code.replace(omit, '');
  } else {
    const { path, from, to } = solution.negative;
    removed[path] = control[path].replace(from, to);
    if (removed[path] === control[path]) throw new Error('Mutation did not apply');
  }
  const regression = { ...control };
  const about = task.grading.regression.find(check => ['about-action', 'preserve-about'].includes(check.id));
  if (!about || !control[about.path]) throw new Error('Missing regression control');
  regression[about.path] = control[about.path].replace(/this\.setData\(\{\s*info:\s*["']AIUI["']\s*\}\);/, 'this.setData({info:"broken"});');
  if (regression[about.path] === control[about.path]) throw new Error('Regression mutation did not apply');

  return temporary(async dir => {
    const old = JSON.parse(git('.', 'show', baseline + ':bench/tasks/' + task.category + '/' + task.id + '/task.json'));
    snapshot(baseline, 'bench/src', join(dir, 'src'));
    writeFileSync(join(dir, 'package.json'), '{"type":"module"}');
    const { grade: oldGrade } = await import(pathToFileURL(join(dir, 'src/grader.js')));
    const results = {};
    for (const [variant, files] of Object.entries({ control, removed, regression })) {
      const workspace = join(dir, variant);
      await prepare(task, workspace);
      for (const [file, code] of Object.entries(files)) {
        mkdirSync(dirname(join(workspace, file)), { recursive: true });
        writeFileSync(join(workspace, file), code);
      }
      const validation = await executeTool('validate_workspace', {}, { workspace });
      const before = await oldGrade(old, workspace);
      const after = await grade(task, workspace);
      const failed = group => after[group].checks.some(check => check.passed === false);
      results[variant] = {
        publicValid: validation.valid, before: before.resolved, after: after.resolved,
        versions: [before.gradingVersion, after.gradingVersion],
        requiredFailure: failed('required'), regressionFailure: failed('regression'),
        aboutFailure: after.regression.checks.some(check => check.id === about.id && check.passed === false),
      };
    }
    const good = results.control, bad = results.removed, guard = results.regression;
    return {
      results, reproduced: good.before && bad.before,
      // A benchmark may encode a domain requirement as a preservation check.
      fixed: good.publicValid && good.after && bad.publicValid && !bad.after && !bad.aboutFailure
        && (bad.requiredFailure || bad.regressionFailure) && guard.publicValid && !guard.after && guard.aboutFailure,
    };
  });
}

// Execute only the reviewed JS example, never an issue body or a submitted model trace.
export async function microphone(markdown, mode) {
  const page = markdown.includes('async startMicrophoneAnalysis()');
  const code = markdown.split('\x60\x60\x60javascript\n').slice(1).map(block => block.split('\x60\x60\x60')[0])
    .find(block => block.includes(page ? 'async startMicrophoneAnalysis()' : 'await navigator.mediaDevices.getUserMedia({ audio: true })')
      && block.includes('context.resume()'));
  if (!code) throw new Error('Microphone example missing');
  const calls = { stopped: 0, closed: 0, timers: 0, cleared: 0, rejected: false };
  const stream = { getTracks: () => [{ stop() { calls.stopped++; } }] };
  class AudioContext {
    createMediaStreamSource() { return { connect() {}, disconnect() {} }; }
    createAnalyser() { return { fftSize: 8, getFloatTimeDomainData() {} }; }
    async resume() { if (mode === 'reject') throw new Error('resume rejected'); }
    async close() { calls.closed++; }
  }
  const env = {
    AudioContext, navigator: { mediaDevices: { async getUserMedia() { return stream; } } },
    setInterval() { return ++calls.timers; },
    clearInterval(id) { if (id) calls.cleared++; },
  };
  const agent = runInNewContext(page ? '(' + code.replace('export default ', '').trim().replace(/;$/, '') + ')'
    : '(async () => {' + code + '})', env, { timeout: 300 });
  try {
    const started = page ? agent.startMicrophoneAnalysis() : agent();
    if (mode === 'cancel') await agent.onUnload();
    await started;
  } catch (error) {
    if (error.message !== 'resume rejected') throw error;
    calls.rejected = true;
  }
  if (page) await agent.onUnload();
  return calls;
}

export const audioFiles = ['documentation/3-api/media/web-audio.md', 'documentation/3-api/media/web-audio.en-US.md'];

async function audio(revision, files) {
  const results = [];
  for (const file of files) {
    for (const mode of ['resolve', 'reject']) {
      const before = await microphone(git('.', 'show', revision + ':' + file), mode);
      const after = await microphone(readFileSync(file, 'utf8'), mode);
      results.push({ file, mode, before, after });
    }
  }
  return {
    results,
    reproduced: results.every(({ mode, before }) => mode === 'reject'
      ? before.rejected && !before.stopped && !before.closed : before.stopped === 1 && before.closed === 1),
    fixed: results.every(({ mode, after, file }) => after.rejected === (mode === 'reject')
      && after.stopped === 1 && after.closed === 1 && after.cleared === after.timers
      && after.timers === Number(mode === 'resolve' && file.startsWith('documentation/'))),
  };
}

export async function replay(key) {
  const results = [];
  if (!key || key === '056') {
    const revision = 'a7b138c646be4aa1d17ab30fabafee7457f5f666';
    const task = '056-filter-results';
    results.push({ key: '056', revision, source: { kind: 'internal-reproduction', task },
      ...await verify({ task, baseline: revision, emptyMessage: true }) });
  }
  if (!key || key === '166') {
    const revision = '8cbf7e6387575cb557f888075e828d31d911779a';
    const docs = await audio(revision, audioFiles);
    const relatedSkill = await audio(revision, ['skills/aiui-dev/references/apis/media.md']);
    results.push({ key: '166', revision,
      source: { kind: 'public-issue', url: 'https://github.com/yodaos-project/AIUI/issues/166' },
      scope: 'Web Audio documentation (both locales)',
      ...docs, relatedSkill, issueFixed: docs.fixed && relatedSkill.fixed,
    });
  }
  return results;
}
