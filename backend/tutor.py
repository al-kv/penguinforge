import logging
import os
import requests
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from gevent import spawn

from extensions import db
from models import UserSandbox, TutorInteraction, User

tutor_bp = Blueprint('tutor', __name__, url_prefix='/api/sandbox')

logger = logging.getLogger(__name__)

INTERNAL_TOKEN = os.environ.get("INTERNAL_TOKEN", "")


def _internal_headers():
    return {"X-Internal-Token": INTERNAL_TOKEN}


def send_tutor_event(user_id, session_id, event_type, data, user_level=None):
    if user_level is None:
        try:
            user = db.session.get(User, user_id)
            user_level = user.current_level if user else 'junior'
        except Exception:
            user_level = 'junior'

    def _send():
        try:
            payload = {
                "user_id": str(user_id),
                "sandbox_id": session_id,
                "event_type": event_type,
                "data": data,
                "user_level": user_level
            }
            resp = requests.post(
                "http://ai-tutor:5002/event",
                json=payload,
                headers=_internal_headers(),
                timeout=2
            )
            if resp.status_code != 200:
                logger.warning("Tutor event failed: status %d", resp.status_code)
        except requests.exceptions.Timeout:
            logger.debug("Tutor event timeout")
        except requests.exceptions.ConnectionError:
            logger.debug("Tutor service unavailable")
        except Exception as e:
            logger.debug("Failed to send tutor event: %s", e)
    spawn(_send)


@tutor_bp.route('/<session_id>/hint', methods=['POST'])
@jwt_required()
def get_hint(session_id):
    user_id = get_jwt_identity()
    user = db.session.get(User, user_id)
    sandbox = UserSandbox.query.filter_by(user_id=user_id, session_id=session_id).first()
    if not sandbox:
        return jsonify({'error': 'Not found'}), 404

    data = request.get_json() or {}
    error_output = data.get('error_output', '')
    if not error_output:
        return jsonify({'error': 'error_output is required'}), 400

    try:
        resp = requests.post(
            "http://ai-tutor:5002/hint",
            json={
                "user_id": str(user_id),
                "sandbox_id": session_id,
                "error_output": error_output,
                "user_level": user.current_level if user else "junior"
            },
            headers=_internal_headers(),
            timeout=10
        )
        resp.raise_for_status()
        return jsonify(resp.json()), 200
    except requests.exceptions.Timeout:
        return jsonify({'error': 'AI tutor timeout'}), 502
    except requests.exceptions.ConnectionError:
        return jsonify({'error': 'AI tutor unavailable'}), 502
    except Exception as e:
        logger.error("ai-tutor hint error: %s", e)
        return jsonify({'error': str(e)}), 500


@tutor_bp.route('/<session_id>/explain', methods=['POST'])
@jwt_required()
def explain(session_id):
    user_id = get_jwt_identity()
    user = db.session.get(User, user_id)
    sandbox = UserSandbox.query.filter_by(user_id=user_id, session_id=session_id).first()
    if not sandbox:
        return jsonify({'error': 'Not found'}), 404

    try:
        resp = requests.post(
            "http://ai-tutor:5002/explain",
            json={
                "user_id": str(user_id),
                "sandbox_id": session_id,
                "user_level": user.current_level if user else "junior"
            },
            headers=_internal_headers(),
            timeout=15
        )
        resp.raise_for_status()
        return jsonify(resp.json()), 200
    except requests.exceptions.Timeout:
        return jsonify({'error': 'AI tutor timeout'}), 502
    except requests.exceptions.ConnectionError:
        return jsonify({'error': 'AI tutor unavailable'}), 502
    except Exception as e:
        logger.error("ai-tutor explain error: %s", e)
        return jsonify({'error': str(e)}), 500


@tutor_bp.route('/<session_id>/summary', methods=['POST'])
@jwt_required()
def summary(session_id):
    user_id = get_jwt_identity()
    user = db.session.get(User, user_id)
    sandbox = UserSandbox.query.filter_by(user_id=user_id, session_id=session_id).first()
    if not sandbox:
        return jsonify({'error': 'Not found'}), 404

    try:
        resp = requests.post(
            "http://ai-tutor:5002/summary",
            json={
                "user_id": str(user_id),
                "sandbox_id": session_id,
                "user_level": user.current_level if user else "junior"
            },
            headers=_internal_headers(),
            timeout=15
        )
        resp.raise_for_status()
        return jsonify(resp.json()), 200
    except requests.exceptions.Timeout:
        return jsonify({'error': 'AI tutor timeout'}), 502
    except requests.exceptions.ConnectionError:
        return jsonify({'error': 'AI tutor unavailable'}), 502
    except Exception as e:
        logger.error("ai-tutor summary error: %s", e)
        return jsonify({'error': str(e)}), 500


@tutor_bp.route('/interaction', methods=['POST'])
def save_interaction():
    """Принимает либо X-Internal-Token (от ai-tutor), либо JWT (от пользователя)."""
    data = request.get_json() or {}
    user_id = data.get('user_id')
    session_id = data.get('sandbox_session_id')
    itype = data.get('interaction_type')
    question = data.get('question')
    answer = data.get('answer')
    context = data.get('context')

    if not all([user_id, itype, answer]):
        return jsonify({'error': 'Missing fields'}), 400

    # 1) Внутренний вызов от ai-tutor — X-Internal-Token
    internal_token = request.headers.get('X-Internal-Token', '')
    internal_ok = bool(INTERNAL_TOKEN) and internal_token == INTERNAL_TOKEN

    # 2) Внешний вызов от пользователя — JWT
    # Используем verify_jwt_in_request() вместо ручного decode_token():
    #   * проверяет подпись, exp, тип токена (access)
    #   * ВЫЗЫВАЕТ token_in_blocklist_loader (проверка отозванных токенов!)
    #   * устанавливает identity в контекст для get_jwt_identity()
    if not internal_ok:
        from flask_jwt_extended import verify_jwt_in_request, get_jwt_identity
        try:
            verify_jwt_in_request()
            jwt_user_id = get_jwt_identity()
        except Exception as e:
            logger.warning("JWT verification failed: %s", e)
            return jsonify({'error': 'Unauthorized'}), 401
        if str(user_id) != str(jwt_user_id):
            return jsonify({'error': 'Forbidden'}), 403

    if not db.session.get(User, user_id):
        return jsonify({'error': 'User not found'}), 404

    interaction = TutorInteraction(
        user_id=user_id,
        sandbox_session_id=session_id,
        interaction_type=itype,
        question=question,
        answer=answer,
        context=context or {}
    )
    db.session.add(interaction)
    db.session.commit()
    return jsonify({'status': 'saved', 'id': interaction.id}), 201
