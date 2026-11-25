import os
from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required, get_jwt_identity
from extensions import db
from models import LearningPath, PathModule, UserPathProgress, update_path_progress
from pathlib import Path


bp = Blueprint('learning_paths', __name__, url_prefix='/api/paths')


@bp.route('', methods=['GET'])
def get_all_paths():
    """Список всех активных учебных путей"""
    paths = LearningPath.query.filter_by(is_active=True).all()
    return jsonify([p.to_dict() for p in paths]), 200


@bp.route('/<slug>', methods=['GET'])
@jwt_required()
def get_path(slug):
    """Детальная информация по пути + прогресс пользователя"""
    user_id = get_jwt_identity()
    path = LearningPath.query.filter_by(slug=slug, is_active=True).first_or_404()
    modules = PathModule.query.filter_by(path_id=path.id).order_by(PathModule.order).all()
    progress = UserPathProgress.query.filter_by(user_id=user_id, path_id=path.id).first()

    return jsonify({
        'path': path.to_dict(),
        'modules': [m.to_dict() for m in modules],
        'user_progress': progress.to_dict() if progress else {'percentage': 0, 'completed_modules': []}
    }), 200


@bp.route('/active', methods=['GET'])
@jwt_required()
def get_active_path():
    """Текущий путь пользователя (самый прогрессирующий)"""
    user_id = get_jwt_identity()
    progress = UserPathProgress.query.filter_by(user_id=user_id)\
        .join(LearningPath).filter(LearningPath.is_active == True)\
        .order_by(UserPathProgress.percentage.desc()).first()

    if progress:
        data = progress.path.to_dict()
        data['progress'] = progress.to_dict()
        return jsonify(data), 200

    # Если нет прогресса — предлагаем Junior
    junior = LearningPath.query.filter_by(slug="linux-junior-admin").first()
    if junior:
        return jsonify({**junior.to_dict(), "progress": {"percentage": 0}}), 200
    return jsonify({'error': 'No paths available'}), 404

def _get_scenario_description(scenario_type, scenario_id):
    """Возвращает описание сценария из файла description.md"""
    try:
        base = Path(__file__).resolve().parent.parent / 'scenarios' / scenario_type
        # ищем папку, где файл id содержит scenario_id
        for dirpath, dirnames, filenames in os.walk(base):
            id_path = Path(dirpath) / 'id'
            if id_path.exists():
                stored_id = open(id_path, 'r', encoding='utf-8').read().strip()
                if stored_id == scenario_id:
                    desc_path = Path(dirpath) / 'description.md'
                    if desc_path.exists():
                        return open(desc_path, 'r', encoding='utf-8').read().strip()
        return None
    except Exception:
        return None
@bp.route('/<slug>/next', methods=['GET'])
@jwt_required()
def get_next_recommendation(slug):
    """Рекомендация следующего задания в пути"""
    user_id = get_jwt_identity()
    path = LearningPath.query.filter_by(slug=slug, is_active=True).first_or_404()
    progress = UserPathProgress.query.filter_by(user_id=user_id, path_id=path.id).first()
    modules = PathModule.query.filter_by(path_id=path.id).order_by(PathModule.order).all()

    for module in modules:
        if not progress or module.id not in (progress.completed_modules or []):
            content = module.content or {}
            lab = content.get('lab_scenarios', [])
            chaos = content.get('chaos_scenarios', [])
            if lab:
                first = lab[0]
                if isinstance(first, dict):
                    next_item = {
                        "type": "lab",
                        "id": first['id'],
                        "name": first.get('title', first['id']),
                        "module_id": module.id
                    }
                else:
                    next_item = {"type": "lab", "id": first, "name": first, "module_id": module.id}
                desc = _get_scenario_description('lab', next_item['id'])
                if desc:
                    next_item['description'] = desc
            elif chaos:
                first = chaos[0]
                if isinstance(first, dict):
                    next_item = {
                        "type": "chaos",
                        "id": first['id'],
                        "name": first.get('title', first['id']),
                        "module_id": module.id
                    }
                else:
                    next_item = {"type": "chaos", "id": first, "name": first, "module_id": module.id}
                desc = _get_scenario_description('chaos', next_item['id'])
                if desc:
                    next_item['description'] = desc
            else:
                next_item = {"type": "exercise", "name": "Общие упражнения", "module_id": module.id}
            return jsonify({
                "path": path.title,
                "current_module": module.title,
                "next": next_item,
                "message": f"Продолжай модуль «{module.title}»"
            }), 200

    return jsonify({"message": "Поздравляем! Вы завершили путь.", "next": {"type": "finished"}}), 200



@bp.route('/progress/update', methods=['POST'])
@jwt_required()
def update_learning_progress():
    user_id = get_jwt_identity()
    data = request.get_json() or {}
    item_type = data.get('type')
    item_id = data.get('item_id')
    path_slug = data.get('path_slug')

    if not item_type or not item_id:
        return jsonify({'error': 'type and item_id are required'}), 400

    result = update_path_progress(user_id, item_type, item_id, path_slug)
    if result.get('updated'):
        return jsonify({'message': 'Прогресс обновлён'}), 200
    else:
        reason = result.get('reason', 'unknown')
        return jsonify({
            'message': 'Прогресс не обновлён',
            'detail': reason
        }), 200 if reason == 'item_not_found_in_modules' else 400
