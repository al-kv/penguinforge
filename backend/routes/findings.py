import json
import os
import uuid
from datetime import datetime

from flask import Blueprint, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity

try:
    import yaml
except Exception:
    yaml = None

from extensions import db
from models import IncidentQuest

try:
    from routes.sandbox import create_sandbox_dynamic
except Exception:
    create_sandbox_dynamic = None

findings_bp = Blueprint('findings', __name__, url_prefix='/api/findings')
FINDINGS_DIR = os.environ.get('FINDINGS_DIR', '/app/generated_primitives')
CHECKS_FILE = os.path.join(FINDINGS_DIR, '.checks.json')


def _check_statuses():
    try:
        with open(CHECKS_FILE, 'r', encoding='utf-8') as cf:
            data = json.load(cf)
        return data if isinstance(data, dict) else {}
    except Exception:
        return {}

PROMPT_FIX = r"""printf '%s\n' 'PS1="sandbox:\w\$ "' >> /root/.bashrc 2>/dev/null || true
printf '%s\n' 'PS1="sandbox:\w\$ "' >> /etc/bash.bashrc 2>/dev/null || true
"""


def _safe_name(filename):
    return (
        isinstance(filename, str)
        and filename.endswith('.yaml')
        and os.path.basename(filename) == filename
    )


def _read(filename):
    if not _safe_name(filename):
        return None
    path = os.path.join(FINDINGS_DIR, filename)
    if not os.path.isfile(path):
        return None
    with open(path, 'r', encoding='utf-8', errors='ignore') as f:
        raw = f.read()
    parsed = {}
    if yaml is not None:
        try:
            parsed = yaml.safe_load(raw) or {}
        except Exception:
            parsed = {}
    if not isinstance(parsed, dict):
        parsed = {}
    return path, raw, parsed


_BLOCKERS = (
    ('wget', 'нужен интернет (wget)'),
    ('curl ', 'нужен интернет (curl)'),
    ('git clone', 'нужен git и интернет'),
    ('pip install', 'нужна установка пакетов'),
    ('npm install', 'нужна установка пакетов'),
    ('apt-get install', 'нужна установка пакетов'),
    ('apt install', 'нужна установка пакетов'),
    ('helm ', 'нужен helm'),
    ('ansible-playbook', 'нужен ansible'),
    ('docker pull', 'нужен доступ к registry'),
    ('example.com', 'ссылка-заглушка в командах'),
    ('/path/to/', 'ссылка-заглушка в командах'),
)

_CHECK_INTERACTIVE = ('-it ', '-- /bin/bash', ' nano', ' vi ', ' read ')


def _runnability(parsed):
    """Можно ли запустить черновик в текущих песочницах (без сети и внешних тулзов)."""
    setup = ' '.join(
        str(parsed.get(k) or '') for k in ('action_cmd', 'break_cmd')
    ).lower()
    check = str(parsed.get('check_cmd') or '').lower()
    for needle, reason in _BLOCKERS:
        if needle in setup:
            return False, reason
    for needle in _CHECK_INTERACTIVE:
        if needle in check:
            return False, 'проверка требует интерактивного ввода'
    if not setup.strip() or not check.strip():
        return False, 'нет команд запуска или проверки'
    return True, ''


def _to_item(filename, path, parsed):
    runnable, reason = _runnability(parsed)
    themes = parsed.get('themes') or []
    if isinstance(themes, str):
        themes = [themes]
    _st = _check_statuses().get(filename) or {}
    return {
        'id': filename[:-5],
        'filename': filename,
        'title': parsed.get('name') or filename[:-5],
        'description': parsed.get('description') or '',
        'level': parsed.get('level') or 'unknown',
        'themes': themes,
        'size': os.path.getsize(path),
        'created_at': datetime.utcfromtimestamp(os.path.getmtime(path)).isoformat() + 'Z',
        'runnable': runnable,
        'reason': reason,
        'check_status': _st.get('status') or '',
        'check_note': _st.get('note') or '',
    }


def _detect_sandbox(parsed):
    text = ' '.join(
        str(parsed.get(k) or '')
        for k in ('action_cmd', 'break_cmd', 'check_cmd', 'fix_cmd')
    )
    if 'systemctl' in text or '/etc/systemd' in text:
        return {'sandbox_type': None, 'requires_systemd': True}
    if 'kubectl' in text:
        return {'sandbox_type': 'k8s', 'requires_systemd': False}
    if 'docker ' in text:
        return {'sandbox_type': 'docker', 'requires_systemd': False}
    if 'terraform' in text:
        return {'sandbox_type': 'terraform', 'requires_systemd': False}
    return {'sandbox_type': None, 'requires_systemd': False}


def _as_script(cmd):
    """Скрипты из черновиков часто без shebang — добавляем, иначе exec падает."""
    cmd = str(cmd or '')
    return cmd if cmd.startswith('#!') else '#!/bin/bash\n' + cmd


def _difficulty(level):
    l = (level or '').lower()
    if l in ('junior', 'beginner'):
        return 'junior'
    if l in ('senior', 'advanced'):
        return 'senior'
    return 'middle'


def _quest_for(name, parsed, scenario_data):
    quest = IncidentQuest.query.filter_by(title=name).first()
    if quest:
        quest.scenario_data = scenario_data
        db.session.commit()
        return quest
    quest = IncidentQuest(
        id=str(uuid.uuid4()),
        title=name,
        story=parsed.get('description') or name,
        scenario_data=scenario_data,
        difficulty=_difficulty(parsed.get('level')),
        themes=parsed.get('themes') or [],
        used=False,
    )
    db.session.add(quest)
    db.session.commit()
    return quest


@findings_bp.route('', methods=['GET'])
@jwt_required()
def list_findings():
    if not os.path.isdir(FINDINGS_DIR):
        return jsonify([]), 200
    items = []
    for name in sorted(os.listdir(FINDINGS_DIR)):
        if not name.endswith('.yaml'):
            continue
        loaded = _read(name)
        if not loaded:
            continue
        items.append(_to_item(name, loaded[0], loaded[2]))
    items.sort(key=lambda x: x['created_at'], reverse=True)
    return jsonify(items), 200


@findings_bp.route('/<filename>', methods=['GET'])
@jwt_required()
def get_finding(filename):
    loaded = _read(filename)
    if not loaded:
        return jsonify({'error': 'Черновик не найден'}), 404
    item = _to_item(filename, loaded[0], loaded[2])
    item['yaml'] = loaded[1]
    item['action_cmd'] = (loaded[2].get('action_cmd') or '')
    item['check_cmd'] = loaded[2].get('check_cmd')
    return jsonify(item), 200


@findings_bp.route('/<filename>/start', methods=['POST'])
@jwt_required()
def start_finding(filename):
    if create_sandbox_dynamic is None:
        return jsonify({'error': 'Механизм песочниц недоступен'}), 501
    loaded = _read(filename)
    if not loaded:
        return jsonify({'error': 'Черновик не найден'}), 404
    parsed = loaded[2]
    runnable, reason = _runnability(parsed)
    if not runnable:
        return jsonify({'error': 'Этот сценарий пока нельзя запустить: ' + reason}), 400
    setup = (parsed.get('action_cmd') or parsed.get('break_cmd') or '')
    check = parsed.get('check_cmd')
    if not setup or not check:
        return jsonify({'error': 'В черновике нет action_cmd/check_cmd'}), 400
    name = parsed.get('name') or filename[:-4]
    scripts = {'setup.sh': _as_script(setup), 'check.sh': _as_script(check)}
    if parsed.get('fix_cmd'):
        scripts['fix.sh'] = _as_script(parsed['fix_cmd'])
    det = _detect_sandbox(parsed)
    scenario_data = {
        'scripts': scripts,
        'type': 'rws',
        'run_setup': True,
        'sandbox_type': det['sandbox_type'],
        'requires_systemd': det['requires_systemd'],
        'required_capabilities': [],
    }
    heavy = bool(det['sandbox_type']) or det['requires_systemd']
    quest = _quest_for(name, parsed, scenario_data) if heavy else None
    try:
        result = create_sandbox_dynamic(
            user_id=get_jwt_identity(),
            scenario_name=name,
            scenario_data=scenario_data,
            quest_id=quest.id if quest else None,
        )
    except Exception as e:
        return jsonify({'error': str(e)}), 500
    result['scenario_name'] = name
    if quest:
        result['quest_id'] = quest.id
        result['quest_title'] = quest.title
    return jsonify(result), 201
