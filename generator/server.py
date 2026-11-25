import os
import shutil
import subprocess
import tempfile
import random
import yaml
import sys
import re
import time
from flask import Flask, request, jsonify
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
from prometheus_client import Counter, generate_latest, CONTENT_TYPE_LATEST

app = Flask(__name__)
limiter = Limiter(
    get_remote_address,
    app=app,
    default_limits=["10 per minute"],
    storage_uri="memory://"
)

INTERNAL_TOKEN = os.environ.get("INTERNAL_TOKEN", "")


def _require_internal_token():
    if not INTERNAL_TOKEN:
        return ("Server misconfigured: INTERNAL_TOKEN missing", 503)
    import secrets as _secrets
    if not _secrets.compare_digest(request.headers.get("X-Internal-Token") or "", INTERNAL_TOKEN):
        return ("Forbidden", 403)
    return None


generation_errors = Counter('generation_errors_total', 'Generator errors', ['reason'])

PRIMITIVES_DIR = os.path.join(os.path.dirname(__file__), 'primitives')
PRIMITIVES_PUBLIC_DIR = os.path.join(os.path.dirname(__file__), 'primitives-public')
UPLOAD_DIR = os.path.join(os.path.dirname(__file__), 'user_primitives')
GENERATED_PRIMITIVES_DIR = os.path.join(os.path.dirname(__file__), 'generated_primitives')

os.makedirs(PRIMITIVES_DIR, exist_ok=True)
os.makedirs(UPLOAD_DIR, exist_ok=True)
os.makedirs(GENERATED_PRIMITIVES_DIR, exist_ok=True)
HIDDEN_FILE = os.path.join(GENERATED_PRIMITIVES_DIR, 'hidden.txt')

def get_hidden_primitives():
    if not os.path.exists(HIDDEN_FILE):
        return set()
    with open(HIDDEN_FILE) as f:
        return set(line.strip() for line in f if line.strip())

def load_primitives_from_dir(directory, extra_fields=None):
    primitives = []
    if not os.path.exists(directory):
        return primitives
    for f in sorted(os.listdir(directory)):
        if not f.endswith('.yaml'):
            continue
        try:
            with open(os.path.join(directory, f), 'r') as fh:
                data = yaml.safe_load(fh)
            entry = {
                'id': f.replace('.yaml', ''),
                'name': data.get('name', f),
                'description': data.get('description', ''),
                'level': data.get('level', 'junior'),
                'themes': data.get('themes', []),
                'sandbox_type': data.get('sandbox_type'),
                'type': data.get('type', 'chaos'),
                'mocks': data.get('mocks', [])
            }
            if extra_fields:
                entry.update(extra_fields)
            primitives.append(entry)
        except Exception as e:
            app.logger.warning(f"Failed to load primitive {f}: {e}")
    return primitives

def get_all_primitives():
    primitives = []
    primitives += load_primitives_from_dir(PRIMITIVES_DIR)
    primitives += load_primitives_from_dir(PRIMITIVES_PUBLIC_DIR)
    primitives += load_primitives_from_dir(UPLOAD_DIR, extra_fields={'user_uploaded': True})
    primitives += load_primitives_from_dir(GENERATED_PRIMITIVES_DIR, extra_fields={'generated': True})
    hidden = get_hidden_primitives()
    primitives = [p for p in primitives if p['id'] not in hidden]
    return primitives

@app.route('/primitives', methods=['GET'])
def list_primitives():
    _auth = _require_internal_token()
    if _auth is not None:
        return jsonify({'error': _auth[0]}), _auth[1]

    primitives = get_all_primitives()

    # Фильтры: type=rws|lab|chaos, level=junior|middle|senior
    type_q = (request.args.get('type') or '').strip().lower()
    level_q = (request.args.get('level') or '').strip().lower()
    if type_q:
        primitives = [p for p in primitives if str(p.get('type', '')).lower() == type_q]
    if level_q:
        primitives = [p for p in primitives if str(p.get('level', '')).lower() == level_q]

    return jsonify(primitives)

@app.route('/metrics')
def metrics():
    return generate_latest(), 200, {'Content-Type': CONTENT_TYPE_LATEST}

@app.route('/generate', methods=['POST'])
@limiter.limit("30 per minute")
def generate():
    _auth = _require_internal_token()
    if _auth is not None:
        return jsonify({'error': _auth[0]}), _auth[1]
    data = request.get_json() or {}
    level = data.get('level', 'junior')
    themes = data.get('themes', [])
    primitive_type = data.get('primitive_type')

    all_primitives = get_all_primitives()

    primitives_param = data.get('primitives')
    primitive_param = data.get('primitive')
    if primitives_param and isinstance(primitives_param, list):
        target_ids = set(primitives_param)
        all_primitives = [p for p in all_primitives if p['id'] in target_ids]
    elif primitive_param:
        target_ids = {primitive_param}
        all_primitives = [p for p in all_primitives if p['id'] in target_ids]
    else:
        filtered = []
        for prim in all_primitives:
            if level and prim.get('level') != level:
                continue
            if themes and not any(t in prim.get('themes', []) for t in themes):
                continue
            if primitive_type and prim.get('type') != primitive_type:
                continue
            filtered.append(prim)
        all_primitives = filtered

    if not all_primitives:
        return jsonify({'error': 'No suitable primitives found'}), 400

    # Определяем количество задач
    if primitives_param or primitive_param:
        count = len(all_primitives)
    else:
        level_targets = {'junior': 1, 'middle': 2, 'senior': 4}
        target_count = level_targets.get(level, 2)

        # --- УМНАЯ СКЛЕЙКА: чтобы не смешивать Docker, Terraform и Systemd ---
        if len(all_primitives) > 1:
            chosen_type = random.choice(all_primitives).get('sandbox_type')
            compatible = [p for p in all_primitives if p.get('sandbox_type') == chosen_type]
            if len(compatible) >= target_count:
                all_primitives = compatible
        # --------------------------------------------------------------------

        count = min(target_count, len(all_primitives))

    selected = random.sample(all_primitives, count) if count else []

    # Собираем список моков и ID
    mocks = []
    for prim in selected:
        for m in prim.get('mocks', []):
            if m not in mocks:
                mocks.append(m)
    primitive_list = [p['id'] for p in selected]

    sandbox_type = selected[0].get('sandbox_type') if selected else None

    scenario_type = data.get('type', 'chaos')
    validate = data.get('validate', False)
    tmpdir = tempfile.mkdtemp(prefix='gen_')

    try:
        composer = os.path.join(os.path.dirname(__file__), 'composer.py')
        cmd = [sys.executable, composer,
               '--primitives'] + primitive_list + ['--output', tmpdir, '--type', scenario_type]
        res = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
        if res.returncode != 0:
            return jsonify({'error': 'Composition failed', 'details': res.stderr}), 500

        scenario_dir = os.path.join(tmpdir, 'scenario')
        if not os.path.isdir(scenario_dir):
            return jsonify({'error': 'Scenario folder not found'}), 500

        if validate:
            validator = os.path.join(os.path.dirname(__file__), 'validator.py')
            val = subprocess.run(
                [sys.executable, validator, scenario_dir],
                capture_output=True, text=True, timeout=180
            )
            if val.returncode != 0:
                generation_errors.labels(reason='validation').inc()
                return jsonify({
                    'error': 'Validation failed',
                    'details': val.stdout + '\n' + val.stderr
                }), 422

            # ВАЖНО: отдаём scripts и description прямо здесь, потому что
            # tmpdir удаляется в finally — quest_generator не сможет
            # прочитать файлы по path после ответа.
            scripts_v = {}
            for fname in ['setup.sh', 'break.sh', 'check.sh', 'fix.sh', 'solve.sh', 'description.md']:
                fpath = os.path.join(scenario_dir, fname)
                if os.path.exists(fpath):
                    with open(fpath, 'r') as _f:
                        scripts_v[fname] = _f.read()

            desc_v = ''
            desc_path = os.path.join(scenario_dir, 'description.md')
            if os.path.exists(desc_path):
                with open(desc_path) as _f:
                    desc_v = _f.read()

            return jsonify({
                'message': 'Generated and validated',
                'path': scenario_dir,
                'sandbox_type': sandbox_type,
                'mocks': mocks,
                'scripts': scripts_v,
                'description': desc_v,
            }), 200

        scripts = {}
        if data.get('include_scripts'):
            for fname in ['setup.sh', 'break.sh', 'check.sh', 'fix.sh', 'description.md']:
                fpath = os.path.join(scenario_dir, fname)
                if os.path.exists(fpath):
                    with open(fpath, 'r') as script_f:
                        scripts[fname] = script_f.read()

        with open(os.path.join(scenario_dir, 'description.md')) as f:
            desc = f.read()
        return jsonify({
            'message': 'Generated',
            'description': desc,
            'path': scenario_dir,
            'sandbox_type': sandbox_type,
            'scripts': scripts if scripts else None,
            'mocks': mocks,
        }), 200

    except Exception as e:
        generation_errors.labels(reason='exception').inc()
        return jsonify({'error': str(e)}), 500
    finally:
        if 'tmpdir' in locals() and os.path.exists(tmpdir):
            shutil.rmtree(tmpdir, ignore_errors=True)
