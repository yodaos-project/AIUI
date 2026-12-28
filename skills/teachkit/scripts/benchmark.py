"""Load one configured native benchmark only for Learn, Evaluate and Improve."""
from contextlib import contextmanager, redirect_stdout
import importlib.util
import io
import json
from pathlib import Path
import re
import shutil
import subprocess
import sys

from core import public, read_json, require
from setup_bench import ACCOUNTING, DESIGN, EVALUATE, PY_NAMES, entry_path, inventory


class Node:
    """One optional local Node process per command. Only the selected adapter runs."""

    def __init__(self, entry):
        require(shutil.which('node'), 'This project benchmark needs Node.js. Install the project runtime')
        driver = Path(__file__).parents[1] / 'adapters/node.mjs'
        self.child = subprocess.Popen(['node', driver, entry], stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                                      stderr=subprocess.DEVNULL, text=True, encoding='utf-8')

    def send(self, obj):
        self.child.stdin.write(json.dumps(obj, allow_nan=False) + '\n')
        self.child.stdin.flush()

    def call(self, name, *args, check=None):
        self.send(dict(name=name, args=args))
        while True:
            response = json.loads(self.child.stdout.readline())
            if response.get('check'):
                try:
                    check()
                except Exception:
                    self.send(dict(ok=False))
                else:
                    self.send(dict(ok=True))
                continue
            require(not response.get('failed'), 'Project benchmark operation failed')
            return response.get('value')

    def close(self):
        self.child.stdin.close()
        try:
            self.child.wait(timeout=3)
        except subprocess.TimeoutExpired:
            self.child.kill()
            self.child.wait()
        self.child.stdout.close()


class Python:
    def __init__(self, entry):
        sys.path.insert(0, str(Path.cwd()))
        spec = importlib.util.spec_from_file_location('project_benchmark', entry)
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        self.exports = {PY_NAMES.get(key, key): value for key, value in vars(module).items()}

    def call(self, name, *args, check=None):
        if name == 'describe':
            return dict(hooks=[k for k, v in self.exports.items() if callable(v)],
                        version=self.exports.get('GRADING_VERSION'), catalog=self.exports.get('catalog'))
        if name == 'benchmark':
            policy = self.exports['designPolicy'] if args[1] else None
            runner = self.exports[name](args[0], policy)
            self.attempt = runner['attempt']
            return dict(enabled=runner['enabled'], meta=runner['meta'])
        if name == 'attempt':
            return self.attempt(dict(args[0], checkInputs=check))
        return self.exports[name](*args)

    def close(self):
        sys.path.pop(0)


class Benchmark:
    def __init__(self, entry, driver):
        self.entry = entry
        self.call = driver.call
        meta = self.call('describe')
        self.hooks = set(meta['hooks'])
        self.version = meta.get('version')
        self.tracked = meta.get('catalog') == 'tracked' and 'tasks' not in self.hooks
        self.names_only = False
        self.rows = None

    def has(self, hook):
        return hook in self.hooks

    def tasks(self):
        if self.rows is None:
            self.rows = self.discover() if self.tracked else self.call('tasks')
            require(self.rows, 'No tracked tasks or test names found')
            ids = [item['id'] for item in self.rows]
            require(len(set(ids)) == len(ids) and all(re.fullmatch(r'[\w-]+', i) for i in ids),
                    'Unknown or duplicate task id')
        return self.rows

    def discover(self):
        manifests, tests, _ = inventory()
        rows = []
        for path in manifests:
            directory = public(str(Path(path).parent.as_posix()))
            task = read_json(path)
            require(isinstance(task.get('description'), str), 'Expected a public description')
            rows.append(dict(id=task['id'], description=task['description'], directory=directory))
        if not rows:
            self.names_only = True
            for path in tests:
                description = re.sub(r'^(?:bench/)?tests?/', '', path.rsplit('.', 1)[0])
                rows.append(dict(id=re.sub(r'[./_]', '-', path), description=re.sub(r'[\W_]+', ' ', description)))
        return rows

    def validate(self, command, args):
        if command == 'learn' and not {'input', 'problem'} & args.keys():
            require(self.has('replay'), 'Use a problem or connect historical replay')
            return
        required = [] if self.tracked else ['tasks']
        if command != 'learn':
            if self.tracked:
                self.tasks()
                require(not self.names_only, 'Evaluation needs tasks with public workspaces')
            required.extend(EVALUATE)
            if args.get('provider'):
                required.extend(ACCOUNTING)
        if command == 'improve':
            required.extend(['designPolicy'] if 'train' in args else DESIGN)
        missing = [key for key in required if (self.version is None if key == 'GRADING_VERSION' else not self.has(key))]
        require(not missing, 'Ask TeachKit to connect missing benchmark exports. ' + ', '.join(missing))


@contextmanager
def open_benchmark(config, command, args):
    entry = entry_path(config)
    require(entry and Path(entry).is_file(), 'Run init to generate the project benchmark entry')
    with redirect_stdout(io.StringIO()):
        driver = Python(entry) if entry.endswith('.py') else Node(entry)
        try:
            benchmark = Benchmark(entry, driver)
            benchmark.validate(command, args)
            yield benchmark
        finally:
            driver.close()
