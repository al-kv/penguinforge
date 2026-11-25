from flask import Blueprint, request, jsonify, current_app
from flask_jwt_extended import jwt_required, get_jwt_identity
from datetime import datetime, timedelta
from sqlalchemy import func, case, desc, select
from extensions import db
from models import Exercise, ExerciseResult, User, LinuxCommand, update_path_progress
from constants import LEVEL_THRESHOLDS, XP_PER_CORRECT_EXERCISE
from utils.normalize import canonicalize_command
import traceback

bp = Blueprint('exercises', __name__, url_prefix='/api/exercises')


def normalize_answer(answer: str) -> str:
    return canonicalize_command(answer)


@bp.route('', methods=['GET'], strict_slashes=False)
@jwt_required()
def get_exercises():
    try:
        user_id = get_jwt_identity()
        user = db.session.get(User, user_id)
        if not user:
            return jsonify({'error': 'User not found'}), 404

        allowed_difficulties = ['beginner']
        if user.xp >= LEVEL_THRESHOLDS['middle']:
            allowed_difficulties.append('intermediate')
        if user.xp >= LEVEL_THRESHOLDS['senior']:
            allowed_difficulties.append('advanced')

        difficulty_param = request.args.get('difficulty')
        if difficulty_param:
            allowed_difficulties = [difficulty_param]

        category_param = request.args.get('category')

        page = max(1, request.args.get('page', 1, type=int) or 1)
        limit = min(200, max(1, request.args.get('limit', 20, type=int) or 20))
        offset = (page - 1) * limit

        # Базовый запрос с фильтрами (только ID)
        base_stmt = select(Exercise.id).join(
            LinuxCommand, Exercise.command_id == LinuxCommand.id
        ).where(Exercise.difficulty.in_(allowed_difficulties))

        if category_param:
            base_stmt = base_stmt.where(LinuxCommand.category == category_param)

        # Подзапрос для due-упражнений пользователя
        due_subq = select(ExerciseResult.exercise_id).where(
            ExerciseResult.user_id == user_id,
            ExerciseResult.next_due <= datetime.utcnow()
        ).subquery()

        # Запрос с флагом is_due
        stmt = base_stmt.add_columns(
            case(
                (Exercise.id.in_(due_subq), 1),
                else_=0
            ).label('is_due')
        ).order_by(
            desc('is_due'),
            Exercise.created_at.desc()
        ).offset(offset).limit(limit)

        # Получаем ID в правильном порядке
        result = db.session.execute(stmt).all()
        ordered_ids = [row[0] for row in result]

        # Загружаем полные объекты упражнений
        if ordered_ids:
            exercises = db.session.query(Exercise).filter(
                Exercise.id.in_(ordered_ids)
            ).all()
            # Восстанавливаем порядок
            id_to_index = {id_: idx for idx, id_ in enumerate(ordered_ids)}
            exercises.sort(key=lambda ex: id_to_index.get(ex.id, len(ordered_ids)))
        else:
            exercises = []

        # Получаем категории одним запросом
        command_ids = [ex.command_id for ex in exercises]
        commands = LinuxCommand.query.filter(LinuxCommand.id.in_(command_ids)).all()
        category_map = {cmd.id: cmd.category for cmd in commands}

        # Формируем ответ
        items = []
        for ex in exercises:
            hint = (
                ex.hints[0]
                if isinstance(ex.hints, list) and ex.hints
                else ex.hint or 'Нет подсказки'
            )
            items.append({
                'id': ex.id,
                'command_id': ex.command_id,
                'task': ex.task,
                'hint': hint,
                'category': category_map.get(ex.command_id),
                'difficulty': ex.difficulty,
                'type': ex.exercise_type,
                'options': ex.options,
                'doc_link': ex.doc_link
            })

        # Подсчёт общего количества с теми же фильтрами
        count_stmt = select(func.count(Exercise.id)).join(
            LinuxCommand, Exercise.command_id == LinuxCommand.id
        ).where(Exercise.difficulty.in_(allowed_difficulties))
        if category_param:
            count_stmt = count_stmt.where(LinuxCommand.category == category_param)
        total = db.session.execute(count_stmt).scalar()

        return jsonify({
            'items': items,
            'total': total,
            'page': page,
            'limit': limit
        }), 200

    except Exception as e:
        current_app.logger.error(f"Error in get_exercises: {str(e)}\n{traceback.format_exc()}")
        return jsonify({'error': 'Internal server error', 'message': str(e)}), 500


@bp.route('/<exercise_id>/submit', methods=['POST'])
@jwt_required()
def submit_answer(exercise_id):
    user_id = get_jwt_identity()
    user = db.session.get(User, user_id)
    if not user:
        return jsonify({'error': 'User not found'}), 404

    data = request.get_json()
    exercise = db.session.get(Exercise, exercise_id)
    if not exercise:
        return jsonify({'error': 'Exercise not found'}), 404

    is_correct = False
    feedback = None

    if exercise.exercise_type == 'multiple_choice':
        selected = data.get('selected')
        options = exercise.options if isinstance(exercise.options, list) else []
        correct_option = next((opt['text'] for opt in options if opt.get('correct')), None)
        is_correct = (selected == correct_option)
        if not is_correct:
            feedback = {'message': 'Неправильный выбор.', 'correct': correct_option}
    else:
        user_answer = data.get('answer', '').strip()
        normalized_user = normalize_answer(user_answer)
        normalized_expected = normalize_answer(exercise.expected_output) if exercise.expected_output else ''
        is_correct = normalized_user == normalized_expected
        if not is_correct and exercise.alternative_answers:
            alt_answers = exercise.alternative_answers if isinstance(exercise.alternative_answers, list) else []
            for alt in alt_answers:
                if normalize_answer(alt) == normalized_user:
                    is_correct = True
                    break
        if not is_correct:
            feedback = {'message': 'Не совсем правильно.', 'expected': exercise.expected_output}

    result = ExerciseResult(
        user_id=user_id,
        exercise_id=exercise_id,
        user_answer=data.get('selected') or data.get('answer') or '',
        is_correct=is_correct
    )
    db.session.add(result)

    quality = 5 if is_correct else 2
    update_schedule(result, quality)

    if is_correct:
        # XP начисляем ТОЛЬКО за первое успешное прохождение упражнения.
        # ВАЖНО: no_autoflush — без него SQLAlchemy автоматически flush'нет
        # только что добавленный result ПЕРЕД этим запросом, и prior_correct
        # найдёт сам себя → XP никогда не начислится.
        with db.session.no_autoflush:
            prior_correct = ExerciseResult.query.filter_by(
                user_id=user_id, exercise_id=exercise_id, is_correct=True
            ).first()
        if not prior_correct:
            user.xp += XP_PER_CORRECT_EXERCISE
            try:
                update_path_progress(user_id=user_id, item_type="exercise", item_id=exercise_id)
            except Exception as e:
                current_app.logger.warning(f"Failed to update path progress: {e}")

    if user.xp >= LEVEL_THRESHOLDS['senior'] and user.current_level != 'senior':
        user.current_level = 'senior'
    elif user.xp >= LEVEL_THRESHOLDS['middle'] and user.current_level == 'junior':
        user.current_level = 'middle'

    db.session.commit()

    response = {
        'is_correct': is_correct,
        'message': 'Верно!' if is_correct else 'Попробуй ещё раз!',
        'explanation': exercise.explanation if is_correct else None
    }
    if feedback:
        response['feedback'] = feedback

    return jsonify(response), 200


def update_schedule(result, quality):
    now = datetime.utcnow()
    if quality < 3:
        result.consecutive_correct = 0
        result.next_due = now + timedelta(hours=1)
    else:
        result.consecutive_correct = (result.consecutive_correct or 0) + 1
        interval = (
            timedelta(days=1) if result.consecutive_correct == 1 else
            timedelta(days=3) if result.consecutive_correct == 2 else
            timedelta(days=7)
        )
        result.next_due = now + interval
    result.last_shown = now


@bp.route('/<exercise_id>/hint', methods=['GET'])
@jwt_required()
def get_hint(exercise_id):
    exercise = db.session.get(Exercise, exercise_id)
    if not exercise:
        return jsonify({'error': 'Exercise not found'}), 404

    level = request.args.get('level', 0, type=int)
    hints = exercise.hints if isinstance(exercise.hints, list) else []
    if hints and level < len(hints):
        return jsonify({'hint': hints[level]}), 200

    return jsonify({'hint': exercise.hint or 'Подсказка недоступна'}), 200


@bp.route('/categories', methods=['GET'])
def get_categories():
    """Возвращает список категорий с количеством упражнений (для фильтра)"""
    try:
        stats = db.session.query(
            LinuxCommand.category,
            func.count(Exercise.id).label('count')
        ).join(Exercise, Exercise.command_id == LinuxCommand.id
        ).group_by(LinuxCommand.category).all()

        return jsonify([{'key': s.category, 'count': s.count} for s in stats]), 200
    except Exception as e:
        current_app.logger.error(f"Error in get_categories: {e}")
        return jsonify({'error': 'Failed to fetch categories'}), 500
