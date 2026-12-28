"""Shared Git, path and configuration boundaries. No benchmark runtime imports."""
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys


class Problem(Exception):
    """An actionable, public error. Never include raw paths, arguments or traces."""


def require(ok, message):
    if not ok:
        raise Problem(message)


def digest(value):
    if not isinstance(value, (bytes, str)):
        value = json.dumps(value, separators=(',', ':'), ensure_ascii=False)
    return hashlib.sha256(value if isinstance(value, bytes) else value.encode()).hexdigest()


def read_json(file):
    try:
        # Explicit external inputs can live under a system alias such as macOS /var.
        # Keep repository-relative files and the input file itself link-free.
        path = Path(file)
        if path.is_absolute():
            file = path.parent.resolve(strict=True) / path.name
        return json.loads(sys.stdin.buffer.read() if file == '-' else regular(file).read_bytes())
    except (ValueError, OSError):
        raise Problem('Expected readable JSON') from None


def git(*args, repo='.', binary=False):
    result = subprocess.run(['git', '--no-optional-locks', '-C', repo, *args],
                            stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
    require(result.returncode == 0, 'Git read failed. Check checkout, local revisions and paths')
    return result.stdout if binary else result.stdout.decode('utf-8', 'replace')


def revision(ref, repo='.'):
    require(ref and re.fullmatch(r'[\w][\w./~-]*', ref), 'Supply a local revision')
    return git('rev-parse', '--verify', '--end-of-options', ref + '^{commit}', repo=repo).strip()


def tracked(*paths):
    return list(filter(None, git('ls-files', '-z', '--', *paths).split('\0')))


def public(file):
    blocked = r'node_modules|results|history|checks|task\.json|scenario-solutions\.json|.*\.(grade|infer)\.json'
    require(isinstance(file, str) and all(re.fullmatch(r'[\w@-][\w.@-]*', part, re.ASCII)
            and not re.fullmatch(blocked, part, re.I) for part in file.split('/')),
            'Expected a public project-relative path')
    return file


def regular(file):
    path = Path(file)
    require(not any(p.is_symlink() for p in [path, *path.parents]) and path.is_file(),
            'Expected a regular file without symbolic links')
    return path


def skills(saved):
    require(not ('skills' in saved and 'skill' in saved), 'Use skills or legacy skill, not both')
    if 'skills' not in saved and 'skill' not in saved:
        return [public(str(Path(p).parent.as_posix())) for p in tracked('skills/*/SKILL.md')
                if re.fullmatch('skills/[^/]+/SKILL.md', p) and p != 'skills/teachkit/SKILL.md']
    paths = saved.get('skills', [saved.get('skill')])
    require(isinstance(paths, list) and paths, 'Expected a nonempty skills array')
    paths = list(map(public, paths))
    require(len(paths) == len(set(paths)) and 'skills/teachkit' not in paths
            and not any(a.startswith(b + '/') for a in paths for b in paths),
            'Use distinct, non-overlapping developer Skill directories')
    return paths


def project(command, args):
    require(not git('rev-parse', '--show-prefix').strip(), 'Run from the Git project root')
    file = Path('.teachkit/config.json')
    saved = read_json(file) if file.exists() else {}
    require(isinstance(saved, dict), 'Expected a project configuration object')
    config = {'skills': skills(saved), 'benchmark': saved.get('benchmark')}
    if command not in ('init', 'info'):
        config['baseline'] = revision(args.get('baseline') or saved.get('baseline') or 'HEAD')
    if command in ('evaluate', 'improve'):
        choices = config['skills']
        require(choices, 'Set skills in .teachkit/config.json')
        skill = args.get('skill', choices[0] if len(choices) == 1 else None)
        require(skill in choices, 'Select one listed Skill with --skill and its project-relative path')
        config['skill'] = skill
    return config
