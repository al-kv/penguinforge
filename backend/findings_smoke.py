#!/usr/bin/env python3
"""Ночной смоук-тест AI-черновиков Находок: setup + check в одноразовой песочнице."""
import os
import sys
import json
from datetime import datetime

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app import app
from extensions import db
from models import User, UserSandbox
from routes.findings import _read, _runnability, _detect_sandbox, _as_script, _quest_for, FINDINGS_DIR
from routes.sandbox import create_sandbox_dynamic, copy_script_to_pod, exec_in_pod, sc_delete_pod

MAX_PER_RUN = int(os.environ.get('SMOKE_MAX', '5'))
STATUS_PATH = os.environ.get('FINDINGS_STATUS', os.path.join(FINDINGS_DIR, '.checks.json'))


def load_status():
    try:
        with open(STATUS_PATH, 'r', encoding='utf-8') as f:
            return json.load(f) or {}
    except Exception:
        return {}


def save_status(st):
    try:
        tmp = STATUS_PATH + '.tmp'
        with open(tmp, 'w', encoding='utf-8') as f:
            json.dump(st, f, ensure_ascii=False, indent=2)
        os.replace(tmp, STATUS_PATH)
    except Exception as e:
        print('WARN: не удалось сохранить статусы:', e)


def build_scenario(parsed):
    setup = parsed.get('action_cmd') or parsed.get('break_cmd') or ''
    check = parsed.get('check_cmd') or ''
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
    return scenario_data, scripts


def smoke_one(user, filename, parsed):
    scenario_data, scripts = build_scenario(parsed)
    name = parsed.get('name') or filename[:-5]
    quest = _quest_for(name, parsed, scenario_data)
    result = create_sandbox_dynamic(
        user_id=user.id,
        scenario_name=name,
        scenario_data=scenario_data,
        quest_id=quest.id,
    )
    session_id = result['session_id']
    ns = 'sandboxes'
    pod = 'sandbox-' + session_id
    try:
        if not copy_script_to_pod(pod, ns, 'check.sh', scripts['check.sh']):
            return 'broken', 'не удалось скопировать check.sh'
        rc, out = exec_in_pod(pod, ns, ['/tmp/check.sh'], timeout=90)
        if rc != 0:
            return 'ok', 'setup развернулся, check вернул "не пройдено" (ожидаемо)'
        return 'warn', 'check проходит до исправления — сценарий возможно тривиален'
    finally:
        try:
            sc_delete_pod(ns, pod)
        except Exception:
            pass
        try:
            sb = db.session.query(UserSandbox).filter_by(session_id=session_id).first()
            if sb:
                db.session.delete(sb)
                db.session.commit()
        except Exception:
            db.session.rollback()


def main():
    with app.app_context():
        user = db.session.query(User).first()
        if not user:
            print('нет пользователей в базе — нечего использовать для проверки')
            return
        status = load_status()
        done = 0
        for n in sorted(os.listdir(FINDINGS_DIR)):
            if done >= MAX_PER_RUN:
                break
            if not n.endswith('.yaml'):
                continue
            if status.get(n, {}).get('status') in ('ok', 'warn', 'broken'):
                continue
            loaded = _read(n)
            if not loaded:
                continue
            parsed = loaded[2]
            runnable, reason = _runnability(parsed)
            if not runnable:
                status[n] = {'status': 'blocked', 'note': reason,
                             'checked_at': datetime.utcnow().isoformat() + 'Z'}
                continue
            det = _detect_sandbox(parsed)
            if det['sandbox_type'] in ('docker', 'k8s') or det['requires_systemd']:
                status[n] = {'status': 'manual', 'note': 'тяжёлый — проверяется вручную',
                             'checked_at': datetime.utcnow().isoformat() + 'Z'}
                continue
            try:
                st, note = smoke_one(user, n, parsed)
            except Exception as e:
                st, note = 'broken', 'ошибка: ' + str(e)
            status[n] = {'status': st, 'note': note,
                         'checked_at': datetime.utcnow().isoformat() + 'Z'}
            save_status(status)
            print(n, st, note)
            done += 1
        save_status(status)


if __name__ == '__main__':
    main()
