// Optional transport for trusted ES module benchmarks. Python owns workflow decisions.
import { readSync, writeSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const bench = await import(pathToFileURL(resolve(process.argv[2])));
let runner;
const tasks = new Map();

// checkInputs is synchronous for existing Node runners. Block until Python has
// checked the prepared workspace, before the runner can contact any provider.
function receive() {
  const buffer = Buffer.alloc(16384);
  const chunks = [];
  for (;;) {
    const size = readSync(0, buffer);
    if (!size) process.exit(0);
    chunks.push(Buffer.from(buffer.subarray(0, size)));
    if (buffer[size - 1] === 10) return JSON.parse(Buffer.concat(chunks).toString());
  }
}

function send(message) {
  const bytes = Buffer.from(JSON.stringify(message) + '\n');
  for (let offset = 0; offset < bytes.length;) offset += writeSync(1, bytes, offset);
}

async function call(name, args) {
  switch (name) {
    case 'describe':
      return { hooks: Object.keys(bench).filter(k => typeof bench[k] === 'function'),
        version: bench.GRADING_VERSION, catalog: bench.catalog };
    case 'tasks':
      return (await bench.tasks()).map(task => {
        const { directory, ...metadata } = task;
        tasks.set(task.id, task);
        return { id: task.id, description: task.description, directory,
          digest: createHash('sha256').update(JSON.stringify(metadata)).digest('hex') };
      });
    case 'designTasks':
      return bench.designTasks(tasks.size ? [...tasks.values()] : args[0]);
    case 'benchmark':
      runner = await bench.benchmark(args[0], args[1] ? bench.designPolicy : undefined);
      return { enabled: runner.enabled, meta: runner.meta };
    case 'attempt': {
      const [request] = args;
      return runner.attempt({ ...request, task: tasks.get(request.task.id) ?? request.task,
        checkInputs() {
          send({ check: true });
          if (!receive().ok) throw new Error('Workspace mismatch');
        } });
    }
    default:
      return bench[name](...args);
  }
}

for (;;) {
  const { name, args } = receive();
  try {
    send({ value: await call(name, args) });
  } catch {
    send({ failed: true });
  }
}
