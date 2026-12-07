"""Regression tests for security fixes from the audit."""
import uuid


def _register_and_token(client):
    email = f"sec_{uuid.uuid4().hex[:8]}@test.local"
    resp = client.post('/api/auth/register', json={
        'username': f'user_{uuid.uuid4().hex[:8]}',
        'email': email,
        'password': 'Test1234',
        'consent': True,
    })
    return resp.json['access_token']


def test_xp_awarded_only_on_first_correct_submit(client):
    """Повторная отправка правильного ответа не даёт XP второй раз."""
    from models import User, Exercise
    from constants import XP_PER_CORRECT_EXERCISE

    token = _register_and_token(client)

    with client.application.app_context():
        user = User.query.filter(User.email.like('sec_%@test.local')).first()
        assert user is not None
        initial_xp = user.xp
        exercise = Exercise.query.first()

    if exercise is None or not exercise.expected_output:
        return

    for _ in range(3):
        client.post(f'/api/exercises/{exercise.id}/submit',
                    headers={'Authorization': f'Bearer {token}'},
                    json={'answer': exercise.expected_output})

    with client.application.app_context():
        user = User.query.filter(User.email.like('sec_%@test.local')).first()
        gained = user.xp - initial_xp
        assert gained == XP_PER_CORRECT_EXERCISE, \
            f"XP farm! Got {gained} XP instead of {XP_PER_CORRECT_EXERCISE}"


def test_interaction_requires_authentication(client):
    """Анонимный POST на /interaction → 401."""
    resp = client.post('/api/sandbox/interaction', json={
        'user_id': 'fake-user',
        'interaction_type': 'hint',
        'answer': 'x'
    })
    assert resp.status_code == 401, \
        f"Anonymous POST allowed! Status: {resp.status_code}"


def test_interaction_rejects_other_user_id(client):
    """Пользователь A не пишет в историю пользователя B."""
    token = _register_and_token(client)
    resp = client.post('/api/sandbox/interaction',
                       headers={'Authorization': f'Bearer {token}'},
                       json={
                           'user_id': 'another-user-uuid',
                           'interaction_type': 'hint',
                           'answer': 'x'
                       })
    assert resp.status_code == 403, \
        f"IDOR! Status: {resp.status_code}"


def test_commands_all_filters_by_user_level(client):
    """Junior не видит advanced-команды в /commands/all."""
    from extensions import db
    from models import LinuxCommand

    token = _register_and_token(client)

    with client.application.app_context():
        db.session.add(LinuxCommand(
            id='advanced-test-1',
            name='__advanced_test_cmd__',
            description='test',
            syntax='x',
            examples=['x'],
            category='test',
            difficulty='advanced'
        ))
        db.session.commit()

    resp = client.get('/api/commands/all',
                      headers={'Authorization': f'Bearer {token}'})
    assert resp.status_code == 200
    names = [c['name'] for c in resp.json]
    assert '__advanced_test_cmd__' not in names, \
        "Junior видит advanced! Уровневая фильтрация сломана."


def test_sandbox_controller_fail_closed_source():
    """sandbox-controller не стартует без токена, защищён от traversal."""
    from pathlib import Path
    root = Path(__file__).resolve().parent.parent.parent
    main_py = root / 'sandbox-controller' / 'main.py'
    if not main_py.exists():
        return

    src = main_py.read_text()
    assert 'raise SystemExit' in src, "Нет fail-closed!"
    assert 'INTERNAL_TOKEN is not set' in src, "Нет fail-closed сообщения!"
    assert 'SAFE_SCRIPT_NAME_RE' in src, "Нет защиты от path traversal!"


def test_ws_verifies_owner_source():
    """WS-терминал сверяет JWT-user_id с владельцем пода."""
    from pathlib import Path
    root = Path(__file__).resolve().parent.parent.parent
    main_py = root / 'sandbox-controller' / 'main.py'
    if not main_py.exists():
        return

    src = main_py.read_text()
    assert 'labels.get("user") == expected_user_id' in src, \
        "WS IDOR fix отсутствует!"

def test_xp_awarded_multiple_choice(client):
    """Первый правильный submit multiple_choice даёт +XP, повторный — 0."""
    import uuid
    from extensions import db
    from models import User, Exercise, LinuxCommand
    from constants import XP_PER_CORRECT_EXERCISE

    token = _register_and_token(client)

    with client.application.app_context():
        user = User.query.filter(User.email.like('sec_%@test.local')).first()
        initial_xp = user.xp

        # Создаём команду и exercise вручную — не полагаемся на seed
        cmd = LinuxCommand(
            id=str(uuid.uuid4()),
            name=f'__test_mc_{uuid.uuid4().hex[:8]}__',
            description='test',
            syntax='x',
            examples=['x'],
            category='test',
            difficulty='beginner',
        )
        db.session.add(cmd)
        db.session.flush()

        exercise = Exercise(
            id=str(uuid.uuid4()),
            command_id=cmd.id,
            task='Тестовое MC упражнение',
            exercise_type='multiple_choice',
            options=[
                {'text': 'wrong_answer', 'correct': False},
                {'text': 'right_answer', 'correct': True},
                {'text': 'other_answer', 'correct': False},
            ],
            difficulty='beginner',
        )
        db.session.add(exercise)
        db.session.commit()

        ex_id = exercise.id
        correct = 'right_answer'  # правый вариант

    # Первый правильный submit → +XP
    r = client.post(f'/api/exercises/{ex_id}/submit',
                    headers={'Authorization': f'Bearer {token}'},
                    json={'selected': correct})
    assert r.status_code == 200
    assert r.json.get('is_correct') is True, f"Ответ не принят: {r.json}"

    with client.application.app_context():
        user = User.query.filter(User.email.like('sec_%@test.local')).first()
        gained = user.xp - initial_xp
        assert gained == XP_PER_CORRECT_EXERCISE, \
            f"После первого submit XP={gained}, ожидалось {XP_PER_CORRECT_EXERCISE}"

    # Второй submit того же упражнения → без XP
    client.post(f'/api/exercises/{ex_id}/submit',
                headers={'Authorization': f'Bearer {token}'},
                json={'selected': correct})

    with client.application.app_context():
        user = User.query.filter(User.email.like('sec_%@test.local')).first()
        gained = user.xp - initial_xp
        assert gained == XP_PER_CORRECT_EXERCISE, \
            f"XP-farm! Второй submit добавил XP: {gained} вместо {XP_PER_CORRECT_EXERCISE}"

