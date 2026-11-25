from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from extensions import db, cache
from models import IncidentQuest, InvestigationResult, User, UserSandbox
from datetime import datetime, timedelta
from sqlalchemy.sql import func
from sqlalchemy import select
import uuid
from routes.sandbox import create_sandbox_dynamic, exec_in_pod, copy_script_to_pod

bp = Blueprint('investigations', __name__, url_prefix='/api/investigations')


def _quest_is_valid(q: IncidentQuest) -> bool:
    """Квест считается валидным, если в scenario_data есть check.sh."""
    sd = q.scenario_data or {}
    scripts = sd.get('scripts') if isinstance(sd, dict) else None
    if not isinstance(scripts, dict):
        return False
    return bool(scripts.get('check.sh'))


@bp.route('', methods=['GET'])
@jwt_required()
def list_quests():
    user_id = get_jwt_identity()
    completed_q = select(InvestigationResult.quest_id).where(InvestigationResult.user_id == user_id)
    # Берём с запасом, потом отсеиваем битые — иначе 20 слотов уйдут на мусор.
    candidates = IncidentQuest.query.filter(
        ~IncidentQuest.id.in_(completed_q)
    ).order_by(IncidentQuest.created_at.desc()).limit(50).all()

    quests = [q for q in candidates if _quest_is_valid(q)][:20]

    return jsonify([{
        'id': q.id,
        'title': q.title,
        'story': q.story,
        'difficulty': q.difficulty,
        'themes': q.themes,
        'created_at': q.created_at.isoformat() if q.created_at else None
    } for q in quests]), 200


@bp.route('/<quest_id>', methods=['GET'])
@jwt_required()
def get_quest(quest_id):
    quest = IncidentQuest.query.get_or_404(quest_id)
    return jsonify({
        'id': quest.id,
        'title': quest.title,
        'story': quest.story,
        'difficulty': quest.difficulty,
        'themes': quest.themes,
        'description': quest.scenario_data.get('scripts', {}).get('description.md', '')
    }), 200


@bp.route('/<quest_id>/start', methods=['POST'])
@jwt_required()
def start_investigation(quest_id):
    user_id = get_jwt_identity()
    quest = IncidentQuest.query.get_or_404(quest_id)

    if InvestigationResult.query.filter_by(user_id=user_id, quest_id=quest_id).first():
        return jsonify({'error': 'Вы уже проходили это расследование'}), 400

    try:
        result = create_sandbox_dynamic(
            user_id=user_id,
            scenario_name=f"quest-{quest_id}",
            scenario_data=quest.scenario_data,
            quest_id=quest_id
        )
        return jsonify(result), 200
    except RuntimeError as e:
        if 'лимит' in str(e).lower():
            return jsonify({'error': str(e)}), 429
        return jsonify({'error': str(e)}), 500
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@bp.route('/<quest_id>/complete', methods=['POST'])
@jwt_required()
def complete_investigation(quest_id):
    user_id = get_jwt_identity()
    quest = IncidentQuest.query.get_or_404(quest_id)
    data = request.get_json() or {}

    sandbox = (UserSandbox.query.filter_by(user_id=user_id, quest_id=quest_id)
               .order_by(UserSandbox.created_at.desc())
               .with_for_update()
               .first())
    if not sandbox:
        return jsonify({'error': 'Нет активной песочницы для этого квеста'}), 400

    # Запрет повторного завершения квеста
    existing_result = InvestigationResult.query.filter_by(user_id=user_id, quest_id=quest_id).first()
    if existing_result:
        return jsonify({'error': 'Вы уже завершали это расследование'}), 400

    # Если XP за песочницу уже начислены (страховка)
    if sandbox.xp_awarded:
        return jsonify({'error': 'XP за этот квест уже начислены'}), 400

    # Перекопируем check.sh из БД перед проверкой (защита от подмены студентом).
    _sd = quest.scenario_data or {}
    _scripts = _sd.get('scripts') if isinstance(_sd, dict) else None
    if not isinstance(_scripts, dict) or not _scripts.get('check.sh'):
        return jsonify({'error': 'Некорректный сценарий квеста'}), 500
    if not copy_script_to_pod(sandbox.container_id, sandbox.namespace, 'check.sh', _scripts['check.sh']):
        return jsonify({'error': 'Не удалось подготовить проверку'}), 500
    exit_code, output = exec_in_pod(sandbox.container_id, sandbox.namespace, ['/tmp/check.sh'])
    success = (exit_code == 0)
    time_spent = data.get('time_spent_seconds', 0)

    base_points = 100 if quest.difficulty == 'senior' else 80 if quest.difficulty == 'middle' else 60
    points = base_points if success else 0

    result = InvestigationResult(
        id=str(uuid.uuid4()),
        user_id=user_id,
        quest_id=quest_id,
        success=success,
        time_spent_seconds=time_spent,
        points=points
    )
    db.session.add(result)

    user = db.session.get(User, user_id)
    if success and not sandbox.xp_awarded:
        user.xp += points
        sandbox.xp_awarded = True
    db.session.commit()

    cache.delete('invest_leaderboard')

    return jsonify({
        'message': 'Расследование завершено!',
        'success': success,
        'points': points,
        'total_xp': user.xp,
        'output': output[:500] if not success else ''
    }), 200

@bp.route('/leaderboard', methods=['GET'])
@jwt_required()
@cache.cached(timeout=1800, key_prefix='invest_leaderboard')
def leaderboard():
    today = datetime.utcnow().date()
    week_start = today - timedelta(days=today.weekday())

    results = db.session.query(
        InvestigationResult.user_id,
        func.sum(InvestigationResult.points).label('total_points'),
        func.count(InvestigationResult.id).label('completed')
    ).filter(
        InvestigationResult.created_at >= week_start
    ).group_by(InvestigationResult.user_id)\
     .order_by(func.sum(InvestigationResult.points).desc())\
     .limit(10).all()

    leaderboard = []
    for row in results:
        user = db.session.get(User, row.user_id)
        leaderboard.append({
            'username': user.username if user else 'unknown',
            'points': row.total_points,
            'completed': row.completed
        })

    return jsonify({
        'week_start': week_start.isoformat(),
        'leaders': leaderboard
    }), 200
