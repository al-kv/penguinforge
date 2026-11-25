# routes/commands.py
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from extensions import cache, db
from models import LinuxCommand, User
from constants import LEVEL_THRESHOLDS

bp = Blueprint('commands', __name__, url_prefix='/api')

@bp.route('/commands', defaults={'path': ''}, methods=['GET'])
@bp.route('/commands/', methods=['GET'])
@bp.route('/commands/<path:path>', methods=['GET'])
@jwt_required()
def get_commands(path=''):
    user_id = get_jwt_identity()
    user = db.session.get(User, user_id)
    if not user:
        return jsonify({'error': 'Пользователь не найден'}), 404

    # Определяем доступные сложности (одинаково с /commands/all)
    if user.is_admin:
        allowed_difficulties = ['beginner', 'intermediate', 'advanced']
    else:
        allowed_difficulties = ['beginner']
        if user.xp >= LEVEL_THRESHOLDS['middle']:
            allowed_difficulties.append('intermediate')
        if user.xp >= LEVEL_THRESHOLDS['senior']:
            allowed_difficulties.append('advanced')

    # Пагинация (совместимо с фронтом — по умолчанию отдаём 50)
    page = max(1, request.args.get('page', 1, type=int) or 1)
    limit = min(200, max(1, request.args.get('limit', 50, type=int) or 50))
    offset = (page - 1) * limit

    # Базовый запрос
    query = LinuxCommand.query.filter(LinuxCommand.difficulty.in_(allowed_difficulties))

    category = request.args.get('category')
    if category:
        query = query.filter_by(category=category)

    difficulty_param = request.args.get('difficulty')
    if difficulty_param:
        if difficulty_param not in allowed_difficulties:
            return jsonify({'items': [], 'total': 0, 'page': page, 'limit': limit}), 200
        query = query.filter_by(difficulty=difficulty_param)

    total = query.count()
    commands = query.order_by(LinuxCommand.name).offset(offset).limit(limit).all()

    return jsonify({
        'items': [c.to_dict() for c in commands],
        'total': total,
        'page': page,
        'limit': limit,
        'pages': (total + limit - 1) // limit
    }), 200

@bp.route('/commands/<command_id>', methods=['GET'])
@jwt_required()
@cache.cached(timeout=300)
def get_command(command_id):
    command = db.session.get(LinuxCommand, command_id)
    if not command:
        return jsonify({'error': 'Command not found'}), 404
    return jsonify(command.to_dict()), 200
@bp.route('/commands/all', methods=['GET'])
@jwt_required()
def get_all_commands():
    """Список всех команд с уровневой фильтрацией (та же логика, что в /commands).

    Admin видит всё, остальные — только доступные по XP уровни.
    """
    _uid = get_jwt_identity()
    _u = db.session.get(User, _uid)
    if not _u:
        return jsonify({'error': 'User not found'}), 404

    # Определяем доступные сложности — идентично /commands
    if _u.is_admin:
        allowed_difficulties = ['beginner', 'intermediate', 'advanced']
    else:
        allowed_difficulties = ['beginner']
        if _u.xp >= LEVEL_THRESHOLDS['middle']:
            allowed_difficulties.append('intermediate')
        if _u.xp >= LEVEL_THRESHOLDS['senior']:
            allowed_difficulties.append('advanced')

    category = request.args.get('category')
    difficulty = request.args.get('difficulty')

    query = LinuxCommand.query.filter(LinuxCommand.difficulty.in_(allowed_difficulties))
    if category:
        query = query.filter_by(category=category)
    # Явный difficulty-параметр фильтрует поверх разрешённых уровней
    if difficulty:
        if difficulty not in allowed_difficulties:
            return jsonify([]), 200
        query = query.filter_by(difficulty=difficulty)

    commands = query.all()
    return jsonify([c.to_dict() for c in commands]), 200
