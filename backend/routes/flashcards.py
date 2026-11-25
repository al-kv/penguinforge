from flask import Blueprint, request, jsonify, current_app
from flask_jwt_extended import jwt_required, get_jwt_identity
from datetime import datetime
from extensions import db, cache
from models import Flashcard, FlashcardProgress, User, LinuxCommand
from constants import LEVEL_THRESHOLDS
import uuid
import random
from sqlalchemy import or_, text

bp = Blueprint('flashcards', __name__, url_prefix='/api/flashcards')

# ================== СУЩЕСТВУЮЩИЙ РОУТ (получение карточек) ==================
@bp.route('/', methods=['GET'])
@jwt_required()
def get_flashcards():
    user_id = get_jwt_identity()

    cache_key = f"flashcards_user_{user_id}"
    cached = cache.get(cache_key)
    if cached:
        return jsonify(cached), 200

    sql_new = text("""
        SELECT f.id, f.command_id, f.question, f.answer
        FROM flashcards f
        LEFT JOIN flashcard_progress fp
            ON fp.flashcard_id = f.id AND fp.user_id = :user_id
        WHERE fp.id IS NULL
        LIMIT 20
    """)
    result_new = db.session.execute(sql_new, {'user_id': user_id})
    new_cards = [dict(row._mapping) for row in result_new]

    sql_due = text("""
        SELECT f.id, f.command_id, f.question, f.answer
        FROM flashcards f
        JOIN flashcard_progress fp ON fp.flashcard_id = f.id
        WHERE fp.user_id = :user_id AND fp.next_review <= :now
        LIMIT 20
    """)
    result_due = db.session.execute(sql_due, {'user_id': user_id, 'now': datetime.utcnow()})
    due_cards = [dict(row._mapping) for row in result_due]

    combined = []
    seen = set()
    for card in new_cards + due_cards:
        if card['id'] not in seen:
            combined.append(card)
            seen.add(card['id'])
        if len(combined) >= 20:
            break

    cache.set(cache_key, combined, timeout=300)
    return jsonify(combined), 200


# ================== ОБНОВЛЁННЫЙ РОУТ /due ==================
@bp.route('/due', methods=['GET'])
@jwt_required()
def get_due_flashcards():
    user_id = get_jwt_identity()
    limit = request.args.get('limit', default=20, type=int)
    difficulty = request.args.get('difficulty')
    category = request.args.get('category')
    skip_reviewed = request.args.get('skip_reviewed', '').lower() == 'true'

    user = db.session.get(User, user_id)
    if not user:
        return jsonify({'error': 'User not found'}), 404

    # Доступные сложности по уровню пользователя
    allowed_difficulties = ['beginner']
    if user.xp >= LEVEL_THRESHOLDS['middle']:
        allowed_difficulties.append('intermediate')
    if user.xp >= LEVEL_THRESHOLDS['senior']:
        allowed_difficulties.append('advanced')
    if difficulty:
        allowed_difficulties = [difficulty]

    # Фильтр по командам (для всего запроса)
    command_filter = [LinuxCommand.difficulty.in_(allowed_difficulties)]
    if category:
        command_filter.append(LinuxCommand.category == category)

    # ===== ОБЩЕЕ КОЛИЧЕСТВО КАРТОЧЕК ПО ФИЛЬТРАМ (для total) =====
    total = Flashcard.query.join(LinuxCommand).filter(*command_filter).count()

    # ===== ФОРМИРОВАНИЕ НАЗВАНИЯ КОЛОДЫ (deck_name) =====
    level_map = {'beginner': 'Junior', 'intermediate': 'Middle', 'advanced': 'Senior'}
    if category:
        # Если указана категория, используем её и уровень (первый из allowed)
        level_name = level_map.get(allowed_difficulties[0], '')
        deck_name = f"{category} ({level_name})" if level_name else category
    else:
        # Без категории – просто по уровню
        if len(allowed_difficulties) == 1:
            level_name = level_map.get(allowed_difficulties[0], '')
            deck_name = f"Linux {level_name}" if level_name else "Linux"
        else:
            # Если несколько уровней (например, для Middle), можно назвать "Linux (Mixed)"
            deck_name = "Linux (Mixed)"

    # ===== ВЫБОРКА КАРТОЧЕК =====
    if skip_reviewed:
        # Только новые карточки (без due)
        subq = db.session.query(FlashcardProgress.flashcard_id).filter_by(user_id=user_id)
        cards = db.session.query(Flashcard).join(LinuxCommand).filter(
            ~Flashcard.id.in_(subq),
            *command_filter
        ).limit(limit).all()
        # В этом режиме due не участвуют, поэтому random.shuffle не нужен
    else:
        # Обычный режим: due + новые
        # 1. Due карточки
        due = db.session.query(Flashcard).join(FlashcardProgress).join(LinuxCommand).filter(
            FlashcardProgress.user_id == user_id,
            FlashcardProgress.next_review <= datetime.utcnow(),
            *command_filter
        ).all()

        # 2. Сколько новых можно добрать до лимита
        remaining = max(0, limit - len(due))
        new = []
        if remaining > 0:
            subq = db.session.query(FlashcardProgress.flashcard_id).filter_by(user_id=user_id)
            new = db.session.query(Flashcard).join(LinuxCommand).filter(
                ~Flashcard.id.in_(subq),
                *command_filter
            ).limit(remaining).all()
            random.shuffle(new)

        cards = due + new

    current_app.logger.info(f"User {user_id} fetched {len(cards)} cards (skip_reviewed={skip_reviewed})")

    # Добавляем примеры команд
    examples_map = {}
    if cards:
        command_ids = list(set(c.command_id for c in cards))
        commands = LinuxCommand.query.filter(LinuxCommand.id.in_(command_ids)).all()
        examples_map = {cmd.id: cmd.examples for cmd in commands}

    # Возвращаем объект с deck_name, total, cards
    return jsonify({
        'deck_name': deck_name,
        'total': total,
        'cards': [{
            'id': c.id,
            'question': c.question,
            'answer': c.answer,
            'command_id': c.command_id,
            'examples': examples_map.get(c.command_id, [])
        } for c in cards]
    }), 200


# ================== СУЩЕСТВУЮЩИЙ РОУТ /review ==================
@bp.route('/<flashcard_id>/review', methods=['POST'])
@jwt_required()
def review_flashcard(flashcard_id):
    user_id = get_jwt_identity()
    data = request.get_json()
    quality = data.get('quality', 3)

    flashcard = db.session.get(Flashcard, flashcard_id)
    if not flashcard:
        return jsonify({'error': 'Flashcard not found'}), 404

    progress = FlashcardProgress.query.filter_by(
        user_id=user_id,
        flashcard_id=flashcard_id
    ).first()

    if not progress:
        progress = FlashcardProgress(
            id=str(uuid.uuid4()),
            user_id=user_id,
            flashcard_id=flashcard_id,
            interval=1,
            ease_factor=2.5,
            repetitions=0,
            next_review=None,
            last_review=None
        )
        db.session.add(progress)

    progress.update_sm2(quality)
    db.session.commit()

    # Инвалидация кэша для старого роута
    cache.delete(f"flashcards_user_{user_id}")

    return jsonify({
        'message': 'Flashcard reviewed',
        'next_review': progress.next_review.isoformat() if progress.next_review else None
    }), 200


# ================== СУЩЕСТВУЮЩИЙ РОУТ /stats ==================
@bp.route('/stats', methods=['GET'])
@jwt_required()
def get_stats():
    user_id = get_jwt_identity()

    total = FlashcardProgress.query.filter_by(user_id=user_id).count()
    learned = FlashcardProgress.query.filter_by(
        user_id=user_id
    ).filter(FlashcardProgress.repetitions >= 5).count()

    return jsonify({
        'total_reviewed': total,
        'total_learned': learned,
        'percentage': (learned / total * 100) if total > 0 else 0
    }), 200
