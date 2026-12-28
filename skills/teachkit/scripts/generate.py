"""Fixed Create worker. Deny ambient access before reading any SDK text. Never execute it."""
import ctypes
import errno
import json
import re
import sys


def restrict():
    if sys.platform == 'darwin':
        error = ctypes.c_char_p()
        if ctypes.CDLL(None).sandbox_init(b'(version 1)(deny default)', 0, ctypes.byref(error)):
            raise RuntimeError
    elif sys.platform == 'linux':
        # Default deny, even if the interpreter gains a new way of opening files.
        api = ctypes.CDLL('libseccomp.so.2')
        api.seccomp_init.restype = ctypes.c_void_p
        policy = ctypes.c_void_p(api.seccomp_init(0x00050000 | errno.EPERM))  # SCMP_ACT_ERRNO
        if not policy:
            raise RuntimeError
        for name in ('read write close exit exit_group brk mmap mmap2 mprotect mremap munmap madvise '
                     'futex futex_time64 rt_sigreturn rt_sigaction rt_sigprocmask sigaltstack '
                     'getpid gettid clock_gettime getrandom lseek').split():
            number = api.seccomp_syscall_resolve_name(name.encode())
            if number >= 0 and api.seccomp_rule_add(policy, 0x7fff0000, number, 0):  # SCMP_ACT_ALLOW
                raise RuntimeError
        if api.seccomp_load(policy):
            raise RuntimeError
    else:
        raise RuntimeError
    for marker in ('skill', 'checks', 'history'):
        try:
            open('../' + marker, 'rb')
        except PermissionError:
            continue
        raise RuntimeError


def generate(data):
    name, source = data['name'], data['source']
    if 'symbol' in data:
        symbol, suffix = data['symbol'], data['suffix']
        if not all(symbol in text for text in (source, data['api'], data['example'])):
            raise ValueError
        skill = f"""---
name: {name}
description: Develop and review code using {symbol} and its documented behavior.
---

# {symbol}

Read the [API contract](./references/api.md) before implementing or changing a call.
Start with the [example](./assets/example{suffix}). Check failure and cleanup behavior against a local test before deployment.
"""
        return dict(skill=skill, reference=data['api'], sample=data['example'], verified=[symbol])

    manifest = json.loads(data['manifest'])
    package, version = manifest['name'], manifest['version']
    exported = re.findall(r'^export\s+(?:async\s+)?(?:class|function|const)\s+(\w+)', source, re.M)
    sections = re.split('^## ', data['docs'], flags=re.M)
    reference = next(s[4:].strip() for s in sections if s.startswith('API\n'))
    usage = next(s for s in sections if s.startswith('Usage\n'))
    sample = re.search(r'\x60{3}(?:js|javascript)\n(.*?)\x60{3}', usage, re.S)[1]
    methods = re.findall(r'^### .+?\.(\w+)\(', reference, re.M)
    verified = [method for method in methods if ' ' + method + '(' in source]
    if not (manifest['description'] and version and verified and package in sample
            and any(symbol in sample for symbol in exported)):
        raise ValueError
    description = json.dumps('Develop and review integrations using ' + package + '. ' + manifest['description'])
    skill = f"""---
name: {name}
description: {description}
---

# {package} {version}

Use [the API reference](./references/api.md) to choose a method and check its parameters, credentials, success conditions and failure handling.
Start with [the usage example](./assets/example.mjs). Supply environment variables from the server. Test with local substitutes before any authorized live request.

The source exports {', '.join(exported)}. Documented calls found in source include {', '.join(verified)}.

For other versions, verify the installed package before relying on these contracts.
"""
    return dict(skill=skill, reference=f'# {package} API\n\n{reference}\n', sample=sample,
                package=package, version=version, exported=exported, verified=verified)


if __name__ == '__main__':
    try:
        restrict()
    except (OSError, AttributeError, RuntimeError):
        sys.exit(3)
    print(json.dumps(dict(deniedReads=3, **generate(json.load(sys.stdin)))))
