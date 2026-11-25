from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required, get_jwt_identity
from datetime import date, datetime
from extensions import db
from sqlalchemy.orm.attributes import flag_modified
from models import ProductionDay, User
import random
import os
def _read_file(path, max_bytes=2048):
    try:
        with open(path, 'r') as f:
            return f.read(max_bytes).strip()
    except Exception:
        return None
bp = Blueprint('production_day', __name__, url_prefix='/api/production-day')


def _read_title(scenario_dir):
    try:
        with open(os.path.join(scenario_dir, 'title'), 'r') as f:
            return f.read().strip()
    except Exception:
        return scenario_dir.split('/')[-1]


@bp.route('/start', methods=['POST'])
@jwt_required()
def start_production_day():
    user_id = get_jwt_identity()
    today = date.today()

    existing = ProductionDay.query.filter_by(user_id=user_id, date=today).first()
    if existing:
        if existing.is_completed:
            return jsonify({'error': 'Вы уже завершили Production Day сегодня'}), 400
        return jsonify({'session_id': existing.id, 'scenarios': existing.scenarios}), 200

    # Собираем все chaos-сценарии (все уровни)
    chaos_dirs = []
    base_path = os.path.join(os.path.dirname(__file__), '..', 'scenarios', 'chaos')
    for level in ['junior', 'middle', 'senior']:
        level_path = os.path.join(base_path, level)
        if os.path.exists(level_path):
            for d in os.listdir(level_path):
                full_dir = os.path.join(level_path, d)
                if os.path.isdir(full_dir) and os.path.exists(os.path.join(full_dir, 'check.sh')):
                    chaos_dirs.append((f"{level}/{d}", full_dir))

    selected = random.sample(chaos_dirs, min(8, len(chaos_dirs)))

    # Формируем список сценарриев с флагом completed
    scenarios = []
    for scenario_path, full_dir in selected:
    # Читаем UUID из файла id
        sid = _read_file(os.path.join(full_dir, 'id'))
        if not sid:
            sid = os.path.basename(full_dir)   # fallback
        name = os.path.basename(full_dir)      # имя папки
        title = _read_title(full_dir)
        # Читаем description.md для отображения на фронте
        desc = _read_file(os.path.join(full_dir, 'description.md'), max_bytes=2048) or ''
        scenarios.append({
            'id': sid,
            'name': name,
            'title': title,
            'description': desc,
            'completed': False
        })

    pd = ProductionDay(
        user_id=user_id,
        date=today,
        scenarios=scenarios,
        started_at=datetime.utcnow()
    )
    db.session.add(pd)
    db.session.commit()

    return jsonify({
        'session_id': pd.id,
        'scenarios': scenarios,
        'message': f'Рабочий день начался! Инцидентов: {len(scenarios)}. Время — 60 минут.',
        'time_limit_minutes': 60
    }), 201


@bp.route('/<session_id>/complete', methods=['POST'])
@jwt_required()
def complete_production_day(session_id):
    user_id = get_jwt_identity()
    pd = ProductionDay.query.filter_by(id=session_id, user_id=user_id).first_or_404()

    if pd.is_completed:
        return jsonify({'error': 'День уже завершён'}), 400

    # Проверка, что XP за этот день ещё не начислялись
    if pd.xp_awarded:
        return jsonify({'error': 'XP за этот день уже начислены'}), 400

    pd.finished_at = datetime.utcnow()
    pd.is_completed = True
    if pd.started_at:
        pd.time_spent_minutes = int((pd.finished_at - pd.started_at).total_seconds() / 60)
    flag_modified(pd, 'scenarios')
    completed_count = sum(1 for s in pd.scenarios if s.get('completed', False))
    total = len(pd.scenarios) if pd.scenarios else 0
    pd.score = int((completed_count / total) * 100) if total > 0 else 0

    user = db.session.get(User, user_id)
    xp_gain = 250 + (pd.score * 4) if user else 0
    if user:
        user.xp += xp_gain
        pd.xp_awarded = True

    db.session.commit()
    return jsonify({
        'message': 'Рабочий день завершён!',
        'score': pd.score,
        'xp_earned': xp_gain,
        'time_spent_minutes': pd.time_spent_minutes,
        'rating': 'Senior' if pd.score >= 85 else 'Middle' if pd.score >= 60 else 'Junior'
    }), 200
