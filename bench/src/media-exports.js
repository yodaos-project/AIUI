import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// Use real ESM syntax and import attributes. Run out of process for timeout
// enforcement, with only synthetic media modules and no filesystem imports.
export function checkMediaExports(source, mode) {
  const script = fileURLToPath(new URL('./media-module.js', import.meta.url));
  const result = spawnSync(process.execPath, ['--no-warnings', '--experimental-vm-modules', script, mode], {
    input: source, encoding: 'utf8', timeout: 3000, env: {},
  });
  if (result.status !== 0) {
    throw new Error(result.error?.message || result.stderr?.trim().slice(0, 300) || 'Module did not finish');
  }
  return true;
}
