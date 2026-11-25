from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required, get_jwt_identity
from datetime import datetime, timedelta
from sqlalchemy import func, or_, case
from datetime import date
from extensions import db, cache
from models import (
    FlashcardProgress, ExerciseResult, LinuxCommand,
    Flashcard, Exercise,
    UserPathProgress, LearningPath, DailyChallenge, ProductionDay, User,
    WeeklyPlan
)
bp = Blueprint('analytics', __name__, url_prefix='/api/analytics')


# ================== DASHBOARD (для Dashboard.tsx) ==================
@bp.route('/dashboard', methods=['GET'])
@jwt_required()
@cache.cached(timeout=180, key_prefix=lambda: f"dash_{get_jwt_identity()}_{request.query_string.decode()}")
def get_dashboard():
    user_id = get_jwt_identity()

    learned_commands = (
        db.session.query(func.count(func.distinct(Flashcard.command_id)))
        .join(FlashcardProgress, FlashcardProgress.flashcard_id == Flashcard.id)
        .filter(FlashcardProgress.user_id == user_id, FlashcardProgress.repetitions >= 5)
        .scalar() or 0
    )
    total_commands = LinuxCommand.query.count()
    total_exercises = ExerciseResult.query.filter_by(user_id=user_id).count()
    correct_exercises = ExerciseResult.query.filter_by(user_id=user_id, is_correct=True).count()
    accuracy = (correct_exercises / total_exercises * 100) if total_exercises > 0 else 0

    user_progress = UserPathProgress.query.filter_by(user_id=user_id)\
        .join(LearningPath).filter(LearningPath.is_active == True)\
        .order_by(UserPathProgress.percentage.desc()).first()

    current_path = None
    if user_progress:
        current_path = {**user_progress.path.to_dict(), "progress": user_progress.to_dict()}
    else:
        junior_path = LearningPath.query.filter_by(slug="linux-junior-admin").first()
        if junior_path:
            current_path = {**junior_path.to_dict(), "progress": {"percentage": 0}}

    today = date.today()
    user = db.session.get(User, user_id)
    current_streak = user.current_streak if user else 0
    longest_streak = user.longest_streak if user else 0
    today_challenge = DailyChallenge.query.filter_by(user_id=user_id, date=today).first()
    daily_info = {
        'exists': today_challenge is not None,
        'is_completed': today_challenge.is_completed if today_challenge else False,
        'xp_reward': today_challenge.xp_earned if today_challenge else 0
    } if today_challenge else None

    today_production = ProductionDay.query.filter_by(user_id=user_id, date=today).first()
    production_day_status = None
    if today_production:
        production_day_status = {
            'session_id': today_production.id,
            'is_completed': today_production.is_completed,
            'score': today_production.score,
            'scenarios_count': len(today_production.scenarios) if today_production.scenarios else 0
        }

    return jsonify({
        'total_commands': total_commands,
        'learned_commands': learned_commands,
        'learning_progress': round((learned_commands / total_commands * 100), 1) if total_commands > 0 else 0,
        'exercises_completed': total_exercises,
        'accuracy': round(accuracy, 1),
        'current_path': current_path,
        'recommended_action': "Продолжить обучение" if current_path and current_path.get('progress', {}).get('percentage', 0) > 10 else "Начать обучение",
        'daily_challenge': daily_info,
        'streak': {'current': current_streak, 'longest': longest_streak},
        'production_day': production_day_status
    }), 200


# ================== STATS (для Analytics.tsx) ==================
@bp.route('/stats', methods=['GET'])
@jwt_required()
@cache.cached(timeout=180, key_prefix=lambda: f"stats_{get_jwt_identity()}_{request.query_string.decode()}")
def get_stats():
    user_id = get_jwt_identity()

    due_today = FlashcardProgress.query.filter(
        FlashcardProgress.user_id == user_id,
        or_(
            FlashcardProgress.next_review <= datetime.utcnow(),
            FlashcardProgress.next_review.is_(None)
        )
    ).count()

    total_reviews = FlashcardProgress.query.filter_by(user_id=user_id).count()

    avg_ease = db.session.query(func.avg(FlashcardProgress.ease_factor)) \
        .filter_by(user_id=user_id).scalar() or 2.5

    correct_ex = ExerciseResult.query.filter_by(user_id=user_id, is_correct=True).count()
    total_ex = ExerciseResult.query.filter_by(user_id=user_id).count()
    success_rate = (correct_ex / total_ex * 100) if total_ex > 0 else 0

    return jsonify({
        'due_today': due_today,
        'total_reviews': total_reviews,
        'success_rate': round(success_rate, 1),
        'average_ease': round(avg_ease, 2)
    }), 200


# ================== HISTORY ==================
@bp.route('/history', methods=['GET'])
@jwt_required()
@cache.cached(timeout=300, key_prefix=lambda: f"hist_{get_jwt_identity()}_{request.query_string.decode()}")
def get_history():
    user_id = get_jwt_identity()

    results = db.session.query(
        ExerciseResult.is_correct,
        LinuxCommand.name.label('command')
    ).join(
        Exercise, ExerciseResult.exercise_id == Exercise.id
    ).join(
        LinuxCommand, Exercise.command_id == LinuxCommand.id
    ).filter(
        ExerciseResult.user_id == user_id
    ).order_by(ExerciseResult.created_at.desc()).limit(20).all()

    history = [
        {'command': r.command, 'correct': bool(r.is_correct)}
        for r in results
    ]

    return jsonify(history), 200


# ================== PROGRESS ==================
@bp.route('/progress', methods=['GET'])
@jwt_required()
@cache.cached(timeout=300, key_prefix=lambda: f"prog_{get_jwt_identity()}")
def get_progress():
    user_id = get_jwt_identity()
    thirty_days_ago = datetime.utcnow() - timedelta(days=30)

    daily = db.session.query(
        func.date(FlashcardProgress.last_review).label('date'),
        func.count(FlashcardProgress.id).label('count')
    ).filter(
        FlashcardProgress.user_id == user_id,
        FlashcardProgress.last_review >= thirty_days_ago
    ).group_by(func.date(FlashcardProgress.last_review)).all()

    return jsonify({
        'daily_progress': [{'date': str(p[0]), 'count': p[1]} for p in daily]
    }), 200


@bp.route('/categories-progress', methods=['GET'])
@jwt_required()
def get_categories_progress():
    user_id = get_jwt_identity()
    stats = db.session.query(
        LinuxCommand.category,
        func.count(ExerciseResult.id).label('total'),
        func.sum(case((ExerciseResult.is_correct, 1), else_=0)).label('correct')
    ).join(Exercise, ExerciseResult.exercise_id == Exercise.id
    ).join(LinuxCommand, Exercise.command_id == LinuxCommand.id
    ).filter(ExerciseResult.user_id == user_id
    ).group_by(LinuxCommand.category).all()

    result = [{
        'category': s.category,
        'total': s.total,
        'correct': s.correct,
        'percentage': round(s.correct / s.total * 100, 1) if s.total else 0
    } for s in stats]
    return jsonify(result), 200


@bp.route('/weekly-plan', methods=['GET'])
@jwt_required()
def get_weekly_plan():
    user_id = get_jwt_identity()
    plan = WeeklyPlan.query.filter_by(user_id=user_id).order_by(WeeklyPlan.created_at.desc()).first()
    if plan:
        return jsonify(plan.plan_data)
    return jsonify({'text': 'Пока нет данных'})


@bp.route('/weak-themes', methods=['GET'])
@jwt_required()
def weak_themes():
    user_id = get_jwt_identity()
    from collections import Counter
    rows = db.session.query(LinuxCommand.category)\
        .join(Exercise, Exercise.command_id == LinuxCommand.id)\
        .join(ExerciseResult, ExerciseResult.exercise_id == Exercise.id)\
        .filter(ExerciseResult.user_id == user_id,
                ExerciseResult.is_correct == False)\
        .order_by(ExerciseResult.created_at.desc())\
        .limit(50).all()
    top = Counter([r.category for r in rows if r.category]).most_common(3)
    return jsonify([t[0] for t in top])
