#!/usr/bin/env python3
"""TeachKit CLI. Only benchmark workflows load trusted project code."""
import argparse
import json
import sys

sys.dont_write_bytecode = True

from core import Problem, project
from setup_bench import init, info
from benchmark import open_benchmark
from sync import sync
from create import create
from learn import learn
from evaluate import evaluate, improve


class Parser(argparse.ArgumentParser):
    def error(self, message):
        # argparse can echo unknown values, including issue content.
        raise Problem('Invalid arguments. Use --help to inspect the available options')


def options():
    parser = Parser(description=__doc__, allow_abbrev=False)
    commands = parser.add_subparsers(dest='command', required=True)
    for name, names in {
        'info': '', 'init': '', 'sync': 'repo identity from to terms evidence targets confirm',
        'learn': 'case problem input omit', 'evaluate': 'skill tasks mode provider model max-steps device',
        'improve': 'skill train holdout', 'create': 'package input confirm out',
    }.items():
        command = commands.add_parser(name, allow_abbrev=False)
        if name == 'init':
            command.add_argument('--dry-run', action='store_true', dest='dry-run')
        if name not in ('info', 'init'):
            command.add_argument('--baseline')
        for key in names.split():
            command.add_argument('--' + key, dest=key)
    return {k: v for k, v in vars(parser.parse_args()).items() if v is not None}


def main():
    args = options()
    command = args.pop('command')
    config = project(command, args)
    report = {'command': command}
    if 'baseline' in config:
        report['baseline'] = config['baseline']
    if command in ('learn', 'evaluate', 'improve'):
        with open_benchmark(config, command, args) as bench:
            report['benchmark'] = bench.entry
            result = {'learn': learn, 'evaluate': evaluate, 'improve': improve}[command](config, args, bench)
    else:
        result = {'sync': sync, 'create': create, 'init': init, 'info': info}[command](config, args)
    report.update(result)
    print(json.dumps(report, indent=2, allow_nan=False))
    return 1 if result.get('passed') is False else 0


if __name__ == '__main__':
    try:
        sys.exit(main())
    except Problem as error:
        print(error, file=sys.stderr)
        sys.exit(2)
    except Exception:
        print('TeachKit failed. Check the input and project setup.', file=sys.stderr)
        sys.exit(2)
