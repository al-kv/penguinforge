# routes/auth.py
import re
import os
import secrets
from datetime import datetime, timedelta
from flask import Blueprint, request, jsonify
from flask_jwt_extended import create_access_token, create_refresh_token, jwt_required, get_jwt_identity, get_jwt
from extensions import db, limiter, token_redis
from models import User
import uuid

REGISTRATION_MODE = os.environ.get("REGISTRATION_MODE", "open").lower()
INVITE_CODE = os.environ.get("INVITE_CODE", "").strip()
bp = Blueprint('auth', __name__, url_prefix='/api/auth')


def validate_email(email):
    return re.match(r"[^@]+@[^@]+\.[^@]+", email) is not None


def validate_password(password):
    return len(password) >= 8 and any(c.isupper() for c in password) and any(c.isdigit() for c in password)


@bp.route('/register', methods=['POST'])
@limiter.limit("5 per minute")
def register():
    data = request.get_json()

    if not data or not data.get('username') or not data.get('email') or not data.get('password'):
        return jsonify({'error': 'Заполните все поля'}), 400

    if not data.get('consent'):
        return jsonify({'error': 'Нужно согласие с политикой конфиденциальности и обработкой персональных данных'}), 400

    # === INVITE-ONLY GATE (для беты) ===
    if REGISTRATION_MODE == 'invite_only':
        if not INVITE_CODE:
            return jsonify({'error': 'Регистрация временно недоступна'}), 503
        provided = str(data.get('invite_code', '')).strip()
        if not secrets.compare_digest(provided, INVITE_CODE):
            return jsonify({
                'error': 'Неверный инвайт-код. Проверьте ссылку или напишите в Telegram.'
            }), 403
    # === /INVITE-ONLY GATE ===

    if not validate_email(data['email']):
        return jsonify({'error': 'Некорректный email'}), 400

    if not validate_password(data['password']):
        return jsonify({'error': 'Пароль должен быть не короче 8 символов и содержать заглавную букву и цифру'}), 400

    if User.query.filter_by(username=data['username']).first():
        return jsonify({'error': 'Логин уже занят'}), 400

    if User.query.filter_by(email=data['email']).first():
        return jsonify({'error': 'Email уже зарегистрирован'}), 400

    user = User(
        id=str(uuid.uuid4()),
        username=data['username'],
        email=data['email'],
        consent_policy_version=str(data.get('policy_version') or '')[:20] or None,
        consent_at=datetime.utcnow(),
    )
    user.set_password(data['password'])

    db.session.add(user)
    db.session.commit()

    access_token = create_access_token(identity=user.id, fresh=True)
    refresh_token = create_refresh_token(identity=user.id)

    return jsonify({
        'message': 'Регистрация успешна',
        'user': user.to_dict(),
        'access_token': access_token,
        'refresh_token': refresh_token
    }), 201


@bp.route('/login', methods=['POST'])
@limiter.limit("5 per minute")
def login():
    data = request.get_json()

    if not data or not data.get('email') or not data.get('password'):
        return jsonify({'error': 'Не указан email или пароль'}), 400

    user = User.query.filter_by(email=data['email']).first()

    if not user or not user.check_password(data['password']):
        return jsonify({'error': 'Неверный email или пароль'}), 401

    # Время жизни токенов задаётся глобально в app.py (30 минут access, 7 дней refresh)
    access_token = create_access_token(identity=user.id, fresh=True)
    refresh_token = create_refresh_token(identity=user.id)

    return jsonify({
        'message': 'Вход выполнен',
        'user': user.to_dict(),
        'access_token': access_token,
        'refresh_token': refresh_token
    }), 200


@bp.route('/refresh', methods=['POST'])
@jwt_required(refresh=True)
@limiter.limit("10 per minute")
def refresh():
    """Ротация refresh-токена: старый становится недействительным, выдаём новую пару."""
    current_user_id = get_jwt_identity()

    # Проверяем, что пользователь ещё существует (мог быть удалён)
    user = db.session.get(User, current_user_id)
    if not user:
        return jsonify({'error': 'Пользователь не найден'}), 401

    # Не ротируем refresh-токен: при параллельных запросах и нескольких
    # вкладках ротация давала «отозванный» токен и разлогин.
    # Refresh живёт 7 дней и отзывается только при явном выходе.
    new_access_token = create_access_token(identity=current_user_id, fresh=False)

    return jsonify({
        'access_token': new_access_token
    }), 200


@bp.route('/logout', methods=['POST'])
@jwt_required(refresh=True)
def logout():
    """Отзывает refresh-токен: добавляем его jti в чёрный список."""
    jti = get_jwt()['jti']
    token_redis.setex(f"blacklist:{jti}", 7 * 24 * 3600, "revoked")
    return jsonify({'message': 'Вы вышли из системы'}), 200


@bp.route('/me', methods=['GET'])
@jwt_required()
@limiter.limit("60 per minute")
def get_current_user():
    user_id = get_jwt_identity()
    user = db.session.get(User, user_id)

    if not user:
        return jsonify({'error': 'Пользователь не найден'}), 404

    return jsonify(user.to_dict()), 200
