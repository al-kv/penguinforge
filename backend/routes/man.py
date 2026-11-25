from flask import Blueprint, request, jsonify, current_app
from flask_jwt_extended import jwt_required
from extensions import cache
import subprocess
import os
import re

# Множество встроенных команд bash (можно дополнить при необходимости)
BUILTINS = {
    'alias', 'bg', 'bind', 'break', 'builtin', 'caller', 'cd', 'command',
    'compgen', 'complete', 'compopt', 'continue', 'declare', 'dirs', 'disown',
    'echo', 'enable', 'eval', 'exec', 'exit', 'export', 'false', 'fc', 'fg',
    'getopts', 'hash', 'help', 'history', 'jobs', 'kill', 'let', 'local',
    'logout', 'mapfile', 'popd', 'printf', 'pushd', 'pwd', 'read', 'readarray',
    'readonly', 'return', 'set', 'shift', 'shopt', 'source', 'suspend', 'test',
    'times', 'trap', 'true', 'type', 'typeset', 'ulimit', 'umask', 'unalias',
    'unset', 'wait'
}

bp = Blueprint('man', __name__, url_prefix='/api/man')

# ====================== ПОИСК ======================
@bp.route('/search')
@jwt_required()
@cache.cached(timeout=1800, key_prefix=lambda: f"man_search_{request.args}")
def search():
    q = request.args.get('q', '').strip().lower()
    if not q or len(q) < 2:
        return jsonify({'results': [], 'total': 0, 'page': 1, 'limit': 30})

    try:
        result = subprocess.run(['apropos', '-s', '1,8', '-l', q],
                                capture_output=True, text=True, timeout=5)
        lines = [line.strip() for line in result.stdout.splitlines() if line.strip()]

        # Словарь для группировки: имя команды -> (секция, числовой номер)
        cmd_map = {}
        for line in lines:
            match = re.match(r'^([^(]+)\s*\((\d+[a-zA-Z]?)\)', line)
            if not match:
                continue
            cmd_name = match.group(1).strip()
            section = match.group(2).strip()

            # Исключаем варианты с суффиксами 32/64 (например, chown32)
            if cmd_name.lower().endswith(('32', '64')):
                continue

            # Извлекаем числовую часть секции (например, "3p" -> 3)
            section_num_str = ''.join(ch for ch in section if ch.isdigit())
            if not section_num_str:
                continue
            section_num = int(section_num_str)

            if cmd_name not in cmd_map:
                cmd_map[cmd_name] = (section, section_num)
            else:
                current_num = cmd_map[cmd_name][1]
                # Приоритет 1: если текущая секция не 1, а новая — 1
                if section_num == 1 and current_num != 1:
                    cmd_map[cmd_name] = (section, section_num)
                # Если текущая секция не 1 и новая меньше текущей
                elif section_num < current_num and current_num != 1:
                    cmd_map[cmd_name] = (section, section_num)

        # Формируем результат: список строк "имя (секция)"
        valid_results = [f"{name} ({sec})" for name, (sec, _) in cmd_map.items()]

        return jsonify({
            'results': valid_results,
            'total': len(valid_results),
            'page': 1,
            'limit': 30,
            'pages': 1 if valid_results else 0
        })
    except Exception as e:
        current_app.logger.error(f"Search error '{q}': {e}")
        return jsonify({'results': [], 'total': 0, 'page': 1, 'limit': 30})


# ====================== ПОЛНЫЙ MAN ======================
@bp.route('/<command>')
@jwt_required()
@cache.cached(timeout=86400, key_prefix=lambda: f"man_{request.view_args['command']}")
def get_man(command: str):
    command = command.strip().lower().split()[0]
    if not command:
        return jsonify({'error': 'empty command'}), 400

    # Разрешаем только буквы, цифры, дефис и подчёркивание
    if not re.match(r'^[a-z0-9_-]+$', command):
        return jsonify({'error': 'Invalid command name'}), 400

    env = os.environ.copy()
    env['LANG'] = 'C.UTF-8'
    env['LC_ALL'] = 'C.UTF-8'

    try:
        # Пытаемся получить man-страницу (для внешних команд)
        result = subprocess.run(['man', command], capture_output=True, text=True, timeout=7, env=env)
        if result.returncode == 0:
            # Очищаем форматирование
            clean = subprocess.run(['col', '-b'], input=result.stdout, capture_output=True, text=True, timeout=4)
            content = clean.stdout.strip()
            return jsonify({
                'command': command,
                'section': 'auto',
                'content': content,
                'format': 'text',
                'source': 'man',
                'lang': 'en'
            })
    except Exception as e:
        current_app.logger.error(f"Man error {command}: {e}")

    # Если man не найден, проверяем, не встроенная ли это команда
    if command in BUILTINS:
        explanation = (
            f"'{command}' — это встроенная команда оболочки (shell builtin).\n\n"
            "Встроенные команды являются частью самой оболочки и не имеют отдельных man-страниц. "
            "Чтобы получить справку, введите в терминале `help {command}` или обратитесь к `man bash` (раздел «SHELL BUILTIN COMMANDS»)."
        )
        return jsonify({
            'command': command,
            'content': explanation,
            'format': 'text',
            'source': 'builtin',
            'lang': 'ru'
        })

    # Страницы нет — это не ошибка для пользователя, а понятное объяснение
    explanation = (
        f"Man-страница для команды '{command}' недоступна в базе справочника.\n\n"
        f"Что можно сделать:\n"
        f"  • в песочнице выполните `{command} --help`;\n"
        f"  • либо откройте официальную документацию инструмента.\n\n"
        f"Справочник PenguinForge покрывает базовые команды Linux. "
        f"Инструменты вроде docker, kubectl, systemctl описаны в их собственной документации."
    )
    return jsonify({
        'command': command,
        'section': 'none',
        'content': explanation,
        'format': 'text',
        'source': 'unavailable',
        'lang': 'ru',
    })
