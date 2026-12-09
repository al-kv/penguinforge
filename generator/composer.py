#!/usr/bin/env python3
import argparse, os, random, yaml, sys
import shlex
from jinja2 import Environment, FileSystemLoader

TEMPLATES_DIR = os.path.join(os.path.dirname(__file__), 'templates')
PRIMITIVES_DIR = os.path.join(os.path.dirname(__file__), 'primitives')
PRIMITIVES_PUBLIC_DIR = os.path.join(os.path.dirname(__file__), 'primitives_public')

def safe_format(text, params):
    if not text or not params:
        return text
    import re as _re
    def _repl(m):
        k = m.group(1)
        return str(params[k]) if k in params else m.group(0)
    return _re.sub(r'\{([A-Za-z_][A-Za-z0-9_]*)\}', _repl, text)


TOOL_BLOCKERS = (
    ('ansible-galaxy', 'ansible-galaxy и интернет'),
    ('apt-get install', 'apt и интернет'),
    ('apt install', 'apt и интернет'),
    ('yum install', 'yum и интернет'),
    ('dnf install', 'dnf и интернет'),
    ('pip install', 'pip и интернет'),
    ('pip3 install', 'pip и интернет'),
    ('npm install', 'npm и интернет'),
    ('git clone', 'git и интернет'),
)

def _external_net(text):
    import re as _re
    for m in _re.finditer(r'(?:wget|curl)\b[^\n]*?["\']?(https?://)([^\s"\'|&>]+)', text, _re.I):
        host = m.group(2).split('/')[0].split(':')[0]
        if host not in ('localhost', '127.0.0.1', '[::1]', '::1'):
            return True
    return False

def check_offline(primitive, name):
    for field in ('setup_cmd', 'break_cmd', 'check_cmd', 'fix_cmd', 'solve_cmd', 'action_cmd'):
        text = str(primitive.get(field) or '')
        low = text.lower()
        for needle, reason in TOOL_BLOCKERS:
            if needle in low:
                raise ValueError(f"Примитив {name}.{field}: {reason} — замени на локальные файлы/mocks")
        if _external_net(text):
            raise ValueError(f"Примитив {name}.{field}: внешний curl/wget — замени на mock на localhost")

def load_primitive(name):
    # Защита от path traversal: имя — только безопасные символы, без "..".
    import re as _re
    if (not isinstance(name, str) or '..' in name
            or not _re.match(r'^[A-Za-z0-9_.-]{1,128}$', name)):
        raise ValueError(f"Недопустимое имя примитива: {name!r}")
    search_dirs = [
        PRIMITIVES_DIR,
        PRIMITIVES_PUBLIC_DIR,
        os.path.join(os.path.dirname(__file__), 'user_primitives'),
        os.path.join(os.path.dirname(__file__), 'generated_primitives')
    ]
    for d in search_dirs:
        path = os.path.join(d, f"{name}.yaml")
        real = os.path.realpath(path)
        if not real.startswith(os.path.realpath(d) + os.sep):
            continue
        if os.path.exists(path):
            with open(path, 'r') as f:
                return yaml.safe_load(f)
    raise FileNotFoundError(f"Примитив {name} не найден")


def describe_params(primitive, params):
    pdefs = primitive.get('params') or {}
    if not pdefs:
        return ''
    lines = [f"- `{k}` = `{params[k]}`" for k in pdefs if k in params]
    if not lines:
        return ''
    return "\n\n**Параметры (используй ровно эти значения):**\n" + "\n".join(lines)

def generate_scenario(primitive_name, output_dir):
    primitive = load_primitive(primitive_name)
    check_offline(primitive, primitive_name)
    params = {}
    for pname, pinfo in primitive.get('params', {}).items():
        params[pname] = random.choice(pinfo['options'])

    check_cmd = safe_format(primitive['check_cmd'], params)
    mocks = primitive.get('mocks', [])
    description_text = safe_format(primitive['description'], params)

    scenario_type = primitive.get('type', 'chaos')
    setup_cmd = primitive.get('setup_cmd', '')

    if scenario_type == 'lab':
        break_cmd = ''
        setup_cmd = safe_format(setup_cmd, params)
        solve_cmd = safe_format(primitive.get('solve_cmd', 'true'), params)
    else:
        break_cmd = safe_format(primitive['break_cmd'], params)
        solve_cmd = ''

    sandbox_type = primitive.get('sandbox_type', None)
    scenario_id_prefix = ''
    if sandbox_type == 'k8s':
        scenario_id_prefix = 'k8s-'
    elif sandbox_type == 'docker':
        scenario_id_prefix = 'docker-'
    elif sandbox_type == 'terraform':
        scenario_id_prefix = 'terraform-'

    scenario_dir = os.path.join(output_dir, primitive_name)
    os.makedirs(scenario_dir, exist_ok=True)
    env = Environment(loader=FileSystemLoader(TEMPLATES_DIR))
    files = {
        'break.sh': 'break.sh.j2',
        'check.sh': 'check.sh.j2',
        'description.md': 'description.md.j2',
    }

    if scenario_type == 'lab':
        files['setup.sh'] = 'setup.sh.j2'
        del files['break.sh']
        with open(os.path.join(scenario_dir, 'solve.sh'), 'w') as f:
            f.write(f"#!/bin/bash\nset -e\n{solve_cmd}\n")
        os.chmod(os.path.join(scenario_dir, 'solve.sh'), 0o755)

    for filename, tpl_name in files.items():
        template = env.get_template(tpl_name)
        content = template.render(
            primitive=primitive,
            params=params,
            break_cmd=break_cmd,
            check_cmd=check_cmd,
            description=description_text,
            hint=primitive.get('hint', ''),
            type=scenario_type,
            setup_cmd=setup_cmd,
            mocks=mocks,
        )
        path = os.path.join(scenario_dir, filename)
        with open(path, 'w') as f:
            f.write(content)
        if filename.endswith('.sh'):
            os.chmod(path, 0o755)

    with open(os.path.join(scenario_dir, 'id'), 'w') as f:
        f.write(f"{scenario_id_prefix}gen_{primitive_name}_{random.randint(1000,9999)}\n")
    with open(os.path.join(scenario_dir, 'title'), 'w') as f:
        f.write(description_text + '\n')
    with open(os.path.join(scenario_dir, 'difficulty'), 'w') as f:
        f.write(primitive.get('level', 'junior') + '\n')

    fix_cmd = safe_format(primitive.get('fix_cmd', ''), params)
    with open(os.path.join(scenario_dir, 'fix.sh'), 'w') as f:
        f.write(f"#!/bin/bash\n{fix_cmd}\n")
    os.chmod(os.path.join(scenario_dir, 'fix.sh'), 0o755)

    metadata = {
        'sandbox_type': sandbox_type,
        'required_capabilities': primitive.get('required_capabilities', []),
        'privileged': primitive.get('privileged', False),
        'requires_systemd': primitive.get('requires_systemd', False),
        'difficulty_rank': primitive.get('difficulty_rank', 3),
    }
    with open(os.path.join(scenario_dir, 'metadata.yaml'), 'w') as f:
        yaml.dump(metadata, f)

    print(f"Сценарий создан: {scenario_dir}")
    return scenario_dir

def generate_multi_scenario(primitive_names, output_dir):
    if not primitive_names:
        print("Ошибка: список примитивов пуст.")
        sys.exit(1)

    primitives = [load_primitive(name) for name in primitive_names]
    for _p, _n in zip(primitives, primitive_names):
        check_offline(_p, _n)

    lab_primitives, chaos_primitives = [], []
    for prim in primitives:
        if prim.get('type') == 'lab':
            lab_primitives.append(prim)
        else:
            chaos_primitives.append(prim)

    caps, privileged, requires_systemd, sandbox_type = set(), False, False, None
    all_params = {}
    check_scripts, descriptions = [], []

    setup_cmds, solve_cmds = [], []
    for prim in lab_primitives:
        params = {pname: random.choice(pinfo['options']) for pname, pinfo in prim.get('params', {}).items()}
        all_params.update(params)
        setup_cmds.append(safe_format(prim.get('setup_cmd', ''), params))
        solve_cmds.append(safe_format(prim.get('solve_cmd', 'true'), params))
        check_scripts.append(safe_format(prim['check_cmd'], params))
        descriptions.append(safe_format(prim['description'], params) + describe_params(prim, params))
        caps.update(prim.get('required_capabilities', []))
        privileged = privileged or prim.get('privileged', False)
        requires_systemd = requires_systemd or prim.get('requires_systemd', False)
        st = prim.get('sandbox_type')
        if st: sandbox_type = st

    break_cmds, fix_cmds = [], []
    for prim in chaos_primitives:
        params = {pname: random.choice(pinfo['options']) for pname, pinfo in prim.get('params', {}).items()}
        all_params.update(params)
        break_cmds.append(safe_format(prim.get('break_cmd', ''), params))
        fix_cmds.append(safe_format(prim.get('fix_cmd', ''), params))
        check_scripts.append(safe_format(prim['check_cmd'], params))
        descriptions.append(safe_format(prim['description'], params) + describe_params(prim, params))
        caps.update(prim.get('required_capabilities', []))
        privileged = privileged or prim.get('privileged', False)
        requires_systemd = requires_systemd or prim.get('requires_systemd', False)
        st = prim.get('sandbox_type')
        if st: sandbox_type = st

    has_lab = bool(setup_cmds or solve_cmds)
    has_chaos = bool(break_cmds or fix_cmds)

    if has_lab and has_chaos:
        # Mixed: setup labs + break chaos → в break.sh (инициализация при создании пода)
        #        fix chaos + solve labs → в fix.sh (эталонное решение)
        # Файл setup.sh НЕ создаётся — backend вызовет break.sh для chaos-типа
        scenario_type = 'chaos'
        combined_setup = ''
        combined_solve = ''
        combined_break = (
            '#!/bin/bash\n'
            + '\n'.join('(\n' + c + '\n) || true\n' for c in setup_cmds)
            + '\n'.join('(\n' + c + '\n) || true\n' for c in break_cmds)
        )
        combined_fix = (
            '#!/bin/bash\nset -e\n'
            + '\n'.join(fix_cmds)
            + '\n'
            + '\n'.join(solve_cmds)
        )
    elif has_chaos:
        scenario_type = 'chaos'
        combined_setup = ''
        combined_solve = ''
        combined_break = '#!/bin/bash\n' + '\n'.join('(\n' + c + '\n) || true\n' for c in break_cmds)
        combined_fix = '#!/bin/bash\nset -e\n' + '\n'.join(fix_cmds)
    elif has_lab:
        scenario_type = 'lab'
        combined_setup = '#!/bin/bash\nset -e\n' + '\n'.join(setup_cmds)
        combined_solve = '#!/bin/bash\nset -e\n' + '\n'.join(solve_cmds)
        combined_break = ''
        combined_fix = ''
    else:
        scenario_type = 'lab'
        combined_setup = ''
        combined_solve = ''
        combined_break = ''
        combined_fix = ''

    combined_check = '#!/bin/bash\n' + '\n'.join(
        f'echo "Проверка {i+1}"\n'
        f'(\n{check}\n)\n'
        f'RC=$?\n'
        f'echo "--- RC: $RC"\n'
        f'if [ $RC -ne 0 ]; then echo "ОШИБКА: проверка {i+1} не пройдена"; exit 1; fi\n'
        for i, (desc, check) in enumerate(zip(descriptions, check_scripts))
    )

    n = len(descriptions)
    if n == 1:
        combined_description = descriptions[0]
    elif n == 2:
        combined_description = (
            '🚨 **Двойной инцидент на сервере web-prod1**\n\n'
            'Мониторинг зафиксировал две проблемы одновременно. '
            'Пользователи жалуются на 500-е, дежурный поднял алерт. '
            'Реши обе задачи — верни прод в строй.\n\n'
            '**Порядок:** изучи симптомы, потом чини. '
            'Каждая задача проверяется независимо, зачёт — когда обе решены.\n\n'
            '---\n\n'
            '### 🎯 Задача 1\n' + descriptions[0] + '\n\n'
            '### 🎯 Задача 2\n' + descriptions[1]
        )
    else:
        intro = (
            f'🚨 **Инцидент на сервере web-prod1**\n\n'
            f'Мониторинг зафиксировал {n} проблем одновременно.\n\n'
            f'**Всего задач:** {n}\n\n---\n\n'
        )
        combined_description = intro + '\n\n'.join(
            f'### 🎯 Задача {i+1}\n{desc}' for i, desc in enumerate(descriptions)
        )

    scenario_dir = os.path.join(output_dir, 'scenario')
    os.makedirs(scenario_dir, exist_ok=True)

    is_rws = any(p.get('type') == 'rws' for p in primitives)

    if is_rws:
        steps = []
        for prim in primitives:
            params = {pname: random.choice(pinfo['options']) for pname, pinfo in prim.get('params', {}).items()}
            steps.append({
                'description': safe_format(prim.get('description', ''), params),
                'check_cmd': safe_format(prim.get('check_cmd', ''), params)
            })

        # Сбор моков из всех примитивов
        mocks = []
        for prim in primitives:
            for m in prim.get('mocks', []):
                if m not in mocks:
                    mocks.append(m)

        env = Environment(loader=FileSystemLoader(TEMPLATES_DIR))
        template_vars = {
            'primitive': primitives[0],
            'params': all_params,
            'description': combined_description,
            'steps': steps,
            'mocks': mocks,
        }

        files_content = {
            'setup.sh': env.get_template('rws_setup.sh.j2').render(template_vars),
            'check.sh': env.get_template('rws_check.sh.j2').render(template_vars),
            'description.md': env.get_template('rws_description.md.j2').render(template_vars),
        }

        for filename, content in files_content.items():
            path = os.path.join(scenario_dir, filename)
            with open(path, 'w') as f:
                f.write(content)
            if filename.endswith('.sh'):
                os.chmod(path, 0o755)

        with open(os.path.join(scenario_dir, 'id'), 'w') as f:
            f.write(f"rws_multi_{random.randint(1000,9999)}\n")
        with open(os.path.join(scenario_dir, 'title'), 'w') as f:
            f.write('Real-World Simulation: ' + ', '.join(primitive_names) + '\n')
        with open(os.path.join(scenario_dir, 'difficulty'), 'w') as f:
            levels = [p.get('level', 'junior') for p in primitives]
            max_level = max(levels, key=lambda l: ['beginner','junior','intermediate','middle','advanced','senior'].index(l))
            f.write(max_level + '\n')

        ranks = [p.get('difficulty_rank', 3) for p in primitives]
        combined_rank = min(5, max(ranks) + 1) if ranks else 3

        metadata = {
            'sandbox_type': sandbox_type,
            'required_capabilities': list(caps),
            'privileged': privileged,
            'requires_systemd': requires_systemd,
            'difficulty_rank': combined_rank,
        }
        with open(os.path.join(scenario_dir, 'metadata.yaml'), 'w') as f:
            yaml.dump(metadata, f)

        print(f"Мульти-сценарий (RWS) создан: {scenario_dir} (rank={combined_rank})")
        return scenario_dir

    # Старая логика для lab/chaos
    files = {
        'check.sh': combined_check,
        'fix.sh': combined_fix,
        'description.md': combined_description,
    }

    if scenario_type == 'lab':
        files['setup.sh'] = combined_setup
        files['solve.sh'] = combined_solve
    else:
        files['break.sh'] = combined_break

    for filename, content in files.items():
        path = os.path.join(scenario_dir, filename)
        with open(path, 'w') as f:
            f.write(content)
        if filename.endswith('.sh'):
            os.chmod(path, 0o755)

    scenario_id_prefix = ''
    if sandbox_type == 'k8s':
        scenario_id_prefix = 'k8s-'
    elif sandbox_type == 'docker':
        scenario_id_prefix = 'docker-'
    elif sandbox_type == 'terraform':
        scenario_id_prefix = 'terraform-'

    with open(os.path.join(scenario_dir, 'id'), 'w') as f:
        f.write(f"{scenario_id_prefix}gen_multi_{random.randint(1000,9999)}\n")
    with open(os.path.join(scenario_dir, 'title'), 'w') as f:
        f.write('Комбинированный сценарий: ' + ', '.join(primitive_names) + '\n')
    with open(os.path.join(scenario_dir, 'difficulty'), 'w') as f:
        levels = [p.get('level', 'junior') for p in primitives]
        max_level = max(levels, key=lambda l: ['beginner','junior','intermediate','middle','advanced','senior'].index(l))
        f.write(max_level + '\n')

    # Формула: сложность склейки = min(5, max(rank всех примитивов) + 1)
    ranks = [p.get('difficulty_rank', 3) for p in primitives]
    combined_rank = min(5, max(ranks) + 1) if ranks else 3

    metadata = {
        'sandbox_type': sandbox_type,
        'required_capabilities': list(caps),
        'privileged': privileged,
        'requires_systemd': requires_systemd,
        'difficulty_rank': combined_rank,
    }
    with open(os.path.join(scenario_dir, 'metadata.yaml'), 'w') as f:
        yaml.dump(metadata, f)

    print(f"Мульти-сценарий создан: {scenario_dir} (rank={combined_rank})")
    return scenario_dir

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--primitive')
    parser.add_argument('--primitives', nargs='+')
    parser.add_argument('--output', default='./generated_scenarios')
    parser.add_argument('--type', default='chaos')
    args = parser.parse_args()
    if args.primitives:
        generate_multi_scenario(args.primitives, args.output)
    elif args.primitive:
        generate_scenario(args.primitive, args.output)
    else:
        print("Укажите --primitive или --primitives")
        sys.exit(1)
