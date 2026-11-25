import shlex

OPTION_SYNONYMS = {
    '--ignore-case': '-i', '-i': '--ignore-case',
    '--recursive': '-r', '-r': '--recursive',
    '--verbose': '-v', '-v': '--verbose',
    '--help': '-h', '-h': '--help',
    '--all': '-a', '-a': '--all',
    '--long': '-l', '-l': '--long',
}

def canonicalize_command(cmd: str) -> str:
    """Приводит команду к каноническому виду: сортирует флаги, заменяет синонимы."""
    if not cmd:
        return ""
    parts = shlex.split(cmd.strip().lower())
    if not parts:
        return cmd
    command = parts[0]
    args = parts[1:]

    flags = []
    params = []
    i = 0
    while i < len(args):
        arg = args[i]
        if arg.startswith('-'):
            norm = OPTION_SYNONYMS.get(arg, arg)
            # Если флаг составной (например, -la), сортируем буквы внутри
            if norm.startswith('-') and not norm.startswith('--') and len(norm) > 2:
                norm = '-' + ''.join(sorted(norm[1:]))
            flags.append(norm)
            i += 1
        else:
            params.append(arg)
            i += 1

    flags.sort()
    return ' '.join([command] + flags + params)
