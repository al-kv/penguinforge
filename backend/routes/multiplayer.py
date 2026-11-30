from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from extensions import db, limiter
from models import User, MultiplayerRoom, MultiplayerChat, MultiplayerParticipant, UserSandbox
from routes.sandbox import create_multiplayer_pod, find_scenario_dir, read_file, sc_delete_pod
from datetime import datetime, timedelta
import uuid

bp = Blueprint('multiplayer', __name__, url_prefix='/api/multiplayer')


def _is_participant(room_id, user_id):
    return MultiplayerParticipant.query.filter_by(
        room_id=room_id, user_id=user_id
    ).first() is not None


@bp.route('/create-async', methods=['POST'])
@jwt_required()
@limiter.limit("10 per minute")
def create_room_async():
    """Async создание multiplayer-комнаты через Redis Queue.

    Возвращает 202 + job_id. Клиент поллит /api/sandbox/status/<job_id>.
    """
    user_id = get_jwt_identity()
    data = request.get_json() or {}
    scenario_type = data.get('type', 'chaos')
    scenario_name = data.get('scenario')
    weak_themes = data.get('weak_themes', False)
    max_players = data.get('max_players', 4)

    if scenario_type not in ('chaos', 'lab'):
        return jsonify({'error': 'type must be chaos or lab'}), 400

    user = db.session.get(User, user_id)
    if not user:
        return jsonify({'error': 'User not found'}), 404

    from queue_client import get_queue

    try:
        job = get_queue().enqueue(
            'queue_worker.create_multiplayer_task',
            user_id=user_id,
            scenario_type=scenario_type,
            scenario_name=scenario_name,
            weak_themes=weak_themes,
            max_players=max_players,
            job_timeout=600,
            result_ttl=3600,
        )
    except Exception as e:
        return jsonify({'error': f'Queue error: {e}'}), 503

    return jsonify({
        'job_id': job.id,
        'status': 'queued',
        'poll_url': f'/api/sandbox/status/{job.id}',
        'message': 'Комната создаётся. Опрашивайте статус.',
    }), 202


@bp.route('/create', methods=['POST'])
@jwt_required()
def create_room():
    """DEPRECATED: используйте /create-async.

    Синхронный вариант может отвалиться по таймауту при docker-сценариях
    (создание pod + docker daemon старт занимает 60-90 сек).
    Оставлен для отладки и обратной совместимости.
    """
    user_id = get_jwt_identity()
    data = request.get_json() or {}
    scenario_type = data.get('type', 'chaos')
    scenario_name = data.get('scenario')
    weak_themes = data.get('weak_themes', False)
    max_players = data.get('max_players', 4)

    try:
        result = create_multiplayer_pod(
            user_id=user_id,
            scenario_type=scenario_type,
            scenario_name=scenario_name,
            weak_themes=weak_themes
        )
    except ValueError as e:
        # Некорректный запрос клиента (напр. docker-сценарий в multiplayer).
        return jsonify({'error': str(e)}), 400
    except RuntimeError as e:
        if 'лимит' in str(e).lower():
            return jsonify({'error': str(e)}), 429
        return jsonify({'error': str(e)}), 500
    except Exception as e:
        return jsonify({'error': str(e)}), 500

    session_id = result['session_id']
    room = MultiplayerRoom(
        room_id=str(uuid.uuid4()),
        sandbox_session_id=session_id,
        created_by=user_id,
        scenario_type=scenario_type,
        scenario_name=scenario_name,
        weak_themes=weak_themes,
        max_players=max_players,
        leader_id=user_id,
        status='active',
        expires_at=datetime.utcnow() + timedelta(hours=2)
    )
    db.session.add(room)
    db.session.flush()
    participant = MultiplayerParticipant(room_id=room.room_id, user_id=user_id)
    db.session.add(participant)
    db.session.commit()

    return jsonify({
        **room.to_dict(),
        'ws_url': f'wss://penguinforge.ru/terminal/{session_id}',
        'message': 'Комната создана. Поделитесь room_id для приглашения.'
    }), 201


@bp.route('/join/<room_id>', methods=['POST'])
@jwt_required()
def join_room(room_id):
    user_id = get_jwt_identity()
    room = MultiplayerRoom.query.filter_by(room_id=room_id).first()
    if not room:
        return jsonify({'error': 'Комната не найдена'}), 404
    if room.status != 'active':
        return jsonify({'error': 'Комната уже завершена'}), 400

    existing = MultiplayerParticipant.query.filter_by(
        room_id=room_id, user_id=user_id
    ).first()
    if existing:
        return jsonify({
            'room': room.to_dict(),
            'ws_url': f'wss://penguinforge.ru/terminal/{room.sandbox_session_id}',
            'message': 'Вы уже участник комнаты'
        }), 200

    if room.current_players >= room.max_players:
        return jsonify({'error': 'Комната заполнена'}), 400

    participant = MultiplayerParticipant(room_id=room_id, user_id=user_id)
    db.session.add(participant)
    room.current_players += 1
    db.session.commit()

    return jsonify({
        'room': room.to_dict(),
        'ws_url': f'wss://penguinforge.ru/terminal/{room.sandbox_session_id}',
        'message': 'Вы присоединились к комнате'
    }), 200


@bp.route('/rooms', methods=['GET'])
@jwt_required()
def list_rooms():
    from models import UserSandbox
    # Используем JOIN, чтобы отсечь комнаты, у которых нет живой песочницы
    valid_rooms = db.session.query(MultiplayerRoom).join(
        UserSandbox, MultiplayerRoom.sandbox_session_id == UserSandbox.session_id
    ).filter(MultiplayerRoom.status == 'active').all()
    
    return jsonify([r.to_dict() for r in valid_rooms]), 200


@bp.route('/room/<room_id>/chat', methods=['GET'])
@jwt_required()
def get_chat(room_id):
    user_id = get_jwt_identity()
    if not _is_participant(room_id, user_id):
        return jsonify({'error': 'Вы не участник комнаты'}), 403
    messages = MultiplayerChat.query.filter_by(room_id=room_id)\
        .order_by(MultiplayerChat.timestamp.desc()).limit(100).all()
    return jsonify([{
        'user': db.session.get(User, m.user_id).username,
        'message': m.message,
        'timestamp': m.timestamp.isoformat()
    } for m in reversed(messages)])


@bp.route('/room/<room_id>/chat', methods=['POST'])
@jwt_required()
def send_chat(room_id):
    user_id = get_jwt_identity()
    if not _is_participant(room_id, user_id):
        return jsonify({'error': 'Вы не участник комнаты'}), 403
    data = request.get_json()
    msg = MultiplayerChat(room_id=room_id, user_id=user_id, message=data['message'])
    db.session.add(msg)
    db.session.commit()
    return jsonify({'status': 'ok'}), 201


@bp.route('/room/<room_id>/leader', methods=['POST'])
@jwt_required()
def set_leader(room_id):
    user_id = get_jwt_identity()
    room = MultiplayerRoom.query.filter_by(room_id=room_id).first()
    if not room:
        return jsonify({'error': 'Комната не найдена'}), 404
    if room.leader_id != user_id:
        return jsonify({'error': 'Только лидер может передавать права'}), 403

    new_leader_id = request.get_json().get('user_id')
    if not new_leader_id:
        return jsonify({'error': 'user_id обязателен'}), 400

    if not _is_participant(room_id, new_leader_id):
        return jsonify({'error': 'Новый лидер должен быть участником'}), 400

    room.leader_id = new_leader_id
    db.session.commit()
    return jsonify({'message': 'Лидерство передано', 'new_leader': new_leader_id}), 200


@bp.route('/room/<room_id>/participants', methods=['GET'])
@jwt_required()
def room_participants(room_id):
    user_id = get_jwt_identity()
    room = MultiplayerRoom.query.filter_by(room_id=room_id).first()
    if not room:
        return jsonify({'error': 'Комната не найдена'}), 404
    if not _is_participant(room_id, user_id):
        return jsonify({'error': 'Вы не участник комнаты'}), 403
    result = []
    for p in MultiplayerParticipant.query.filter_by(room_id=room_id).all():
        u = db.session.get(User, p.user_id)
        result.append({
            'user_id': p.user_id,
            'username': u.username if u else p.user_id[:8],
            'is_leader': p.user_id == room.leader_id,
        })
    return jsonify(result), 200


@bp.route('/room/<room_id>/task', methods=['GET'])
@jwt_required()
def room_task(room_id):
    user_id = get_jwt_identity()
    room = MultiplayerRoom.query.filter_by(room_id=room_id).first()
    if not room:
        return jsonify({'error': 'Комната не найдена'}), 404
    if not _is_participant(room_id, user_id):
        return jsonify({'error': 'Вы не участник комнаты'}), 403
    description = ''
    if room.scenario_name:
        scenario_dir = find_scenario_dir(room.scenario_type or 'chaos', room.scenario_name)
        if scenario_dir:
            description = read_file(scenario_dir / 'description.md') or read_file(scenario_dir / 'title') or ''
    return jsonify({'description': description}), 200


@bp.route('/room/<room_id>', methods=['DELETE'])
@jwt_required()
def close_room(room_id):
    user_id = get_jwt_identity()
    room = MultiplayerRoom.query.filter_by(room_id=room_id).first()
    if not room:
        return jsonify({'message': 'Комната уже закрыта'}), 200
    if room.created_by != user_id and room.leader_id != user_id:
        return jsonify({'error': 'Только лидер может закрыть комнату'}), 403
    sandbox = UserSandbox.query.filter_by(session_id=room.sandbox_session_id).first()
    if sandbox:
        try:
            sc_delete_pod(sandbox.namespace, sandbox.container_id)
        except Exception:
            pass
        db.session.delete(sandbox)
    MultiplayerChat.query.filter_by(room_id=room_id).delete()
    MultiplayerParticipant.query.filter_by(room_id=room_id).delete()
    db.session.delete(room)
    db.session.commit()
    return jsonify({'message': 'Комната закрыта'}), 200
