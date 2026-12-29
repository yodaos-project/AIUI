import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { getTask } from '../../src/schema.js';
import { prepare } from '../../src/workspace.js';
import { grade } from '../../src/grader.js';

export async function fixture(id, callback) {
  const base = await mkdtemp(path.join(os.tmpdir(), 'aiui-task-'));
  const workspace = path.join(base, 'workspace');
  try {
    const task = await getTask(id);
    await prepare(task, workspace);
    const put = async (file, content) => {
      await mkdir(path.dirname(path.join(workspace, file)), { recursive: true });
      await writeFile(path.join(workspace, file), content);
    };
    return await callback(task, workspace, put, base);
  } finally { await rm(base, { recursive: true, force: true }); }
}

/** Start with an unresolved fixture, then grade each edit against the same task. */
export function gradedFixture(id, run) {
  return fixture(id, async (task, workspace, put) => {
    const expect = async (resolved, failedCheck) => {
      const result = await grade(task, workspace);
      assert.equal(result.resolved, resolved, JSON.stringify(result));
      if (failedCheck) {
        const checks = [...result.required.checks, ...result.regression.checks];
        assert.ok(checks.some(c => c.id === failedCheck && !c.passed), JSON.stringify(result));
      }
    };
    await expect(false);
    await run({ put, expect, workspace });
  });
}
