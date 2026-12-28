import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { runInNewContext } from 'node:vm';
import { git, json, snapshot, temporary } from '../skills/teachkit/scripts/teachkit.mjs';
import { prepare } from '../bench/src/workspace.js';
import { grade } from '../bench/src/grader.js';
import { executeTool } from '../bench/src/agent-tools.js';
import { getTask } from '../bench/src/schema.js';

async function empty(taskId, revision) {
  return temporary(async dir => {
    // Use the actual old task and runner. The reference implementation never enters infer.
    const task = await getTask(taskId);
    const old = JSON.parse(git('.', 'show', revision + ':bench/tasks/' + task.category + '/' + task.id + '/task.json'));
    snapshot(revision, 'bench/src', join(dir, 'src'));
    writeFileSync(join(dir, 'package.json'), '{"type":"module"}');
    const { grade: oldGrade } = await import(pathToFileURL(join(dir, 'src/grader.js')));
    const file = 'pages/index/index.ink';
    const source = json('bench/tests/fixtures/scenario-solutions.json')[task.id].files[file];
    const removed = source.replace('<text wx:if="{{empty}}">No results</text>', '');
    if (source === removed) throw new Error('Mutation did not apply');
    const results = {};
    for (const [variant, code] of Object.entries({ control: source, removed })) {
      const workspace = join(dir, variant);
      await prepare(task, workspace);
      writeFileSync(join(workspace, file), code);
      const validation = await executeTool('validate_workspace', {}, { workspace });
      const before = await oldGrade(old, workspace);
      const after = await grade(task, workspace);
      results[variant] = {
        publicValid: validation.valid, before: before.resolved, after: after.resolved,
        versions: [before.gradingVersion, after.gradingVersion],
      };
    }
    return {
      results, reproduced: results.control.before && results.removed.before,
      fixed: results.control.publicValid && results.removed.publicValid
        && results.control.after && !results.removed.after,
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

export async function reproduce(item, revision) {
  if (item.probe === 'empty') return empty(item.source.task, revision);
  if (item.probe === 'audio') {
    // Keep the documentation regression distinct from resolving the entire issue.
    const docs = await audio(revision, audioFiles);
    const relatedSkill = await audio(revision, ['skills/aiui-dev/references/apis/media.md']);
    return {
      scope: 'Web Audio documentation (both locales)',
      ...docs, relatedSkill, issueFixed: docs.fixed && relatedSkill.fixed,
    };
  }
  throw new Error('Unknown feedback probe');
}
