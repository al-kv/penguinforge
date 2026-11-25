from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required, get_jwt_identity
from datetime import date, datetime, timedelta
from extensions import db
from models import DailyChallenge, User, update_path_progress
from pathlib import Path
import random
import os
def read_file(path):
    try:
        with open(path, 'r', encoding='utf-8') as f:
            return f.read().strip()
    except Exception:
        return None

bp = Blueprint('daily_challenge', __name__, url_prefix='/api/daily')


@bp.route('', methods=['GET'])
@jwt_required()
def get_today_challenge():
    """Возвращает или создаёт задание дня"""
    user_id = get_jwt_identity()
    today = date.today()
    challenge = DailyChallenge.query.filter_by(user_id=user_id, date=today).first()
    if not challenge:
        challenge = generate_daily_challenge(user_id, today)
    if not challenge:
        return jsonify({'error': 'Не удалось создать задание'}), 500

    return jsonify({
        'id': challenge.id,
        'type': challenge.item_type,
        'item_id': challenge.item_id,
        'xp_reward': challenge.xp_earned,
        'is_completed': challenge.is_completed
    }), 200


@bp.route('/complete', methods=['POST'])
@jwt_required()
def complete_daily_challenge():
    """Отметить задание выполненным, начислить XP, обновить стрик"""
    user_id = get_jwt_identity()
    data = request.get_json() or {}
    challenge_id = data.get('challenge_id')

    challenge = DailyChallenge.query.filter_by(id=challenge_id, user_id=user_id).first_or_404()
    if challenge.is_completed:
        return jsonify({'message': 'Уже выполнено'}), 200

    challenge.is_completed = True
    challenge.completed_at = datetime.utcnow()

    user = db.session.get(User, user_id)
    if not user:
        return jsonify({'error': 'User not found'}), 404

    user.xp += challenge.xp_earned

    today = date.today()
    if user.last_challenge_date == today - timedelta(days=1):
        user.current_streak += 1
    elif user.last_challenge_date != today:
        user.current_streak = 1
    if user.current_streak > user.longest_streak:
        user.longest_streak = user.current_streak
    user.last_challenge_date = today

    # Обновляем прогресс пути
    try:
        update_path_progress(user_id=user_id, item_type=challenge.item_type, item_id=challenge.item_id)
    except Exception:
        pass

    db.session.commit()
    return jsonify({
        'message': f'Отлично! +{challenge.xp_earned} XP',
        'xp_earned': challenge.xp_earned,
        'current_streak': user.current_streak,
        'longest_streak': user.longest_streak,
        'new_total_xp': user.xp
    }), 200


def generate_daily_challenge(user_id, today):
    """Создаёт задание дня со стабильным UUID сценария"""
    import os
    from pathlib import Path

    # Собираем список всех lab-сценариев (id и title)
    scenarios = []
    root_dir = Path(__file__).resolve().parent.parent / 'scenarios' / 'lab'
    for dirpath, dirnames, filenames in os.walk(root_dir):
        if 'title' in filenames and 'check.sh' in filenames:
            scenario_dir = Path(dirpath)
            sid = read_file(scenario_dir / 'id')          # UUID
            if not sid:
                sid = scenario_dir.name                   # fallback
            title = read_file(scenario_dir / 'title') or scenario_dir.name
            scenarios.append({'id': sid, 'title': title})

    if not scenarios:
        # Если папки пусты – fallback на старый список (временно)
        possible_labs = ["navigation-ls", "files-cp", "permissions-chmod", "package-apt",
                         "process-ps", "users-useradd", "logging-journalctl", "archive-tar"]
        chosen_id = random.choice(possible_labs)
    else:
        chosen = random.choice(scenarios)
        chosen_id = chosen['id']

    challenge = DailyChallenge(
        date=today,
        user_id=user_id,
        item_type="lab",
        item_id=chosen_id,
        xp_earned=80
    )
    db.session.add(challenge)
    db.session.commit()
    return challenge
