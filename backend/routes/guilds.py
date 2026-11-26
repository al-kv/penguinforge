import re
from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required, get_jwt_identity
from extensions import db
from models import (Guild, GuildMember, GuildChat, User, GuildQuest,
                    GuildQuestCompletion, SandboxXpAward)
import uuid

TARGET_URL_RE = re.compile(r'^(lab|chaos):[A-Za-z0-9_.\-]{1,200}$')

MAX_QUEST_XP = 500
MAX_MANUAL_QUEST_XP = 50


def _quest_xp(target_url, raw):
    xp = _clamp_xp(raw)
    if not target_url:
        return min(xp, MAX_MANUAL_QUEST_XP)
    return xp


def _scenario_solved(user_id, target_url):
    try:
        stype, sname = target_url.split(':', 1)
    except ValueError:
        return False
    return db.session.query(SandboxXpAward.id).filter_by(
        user_id=user_id, scenario_type=stype, scenario_name=sname
    ).first() is not None


def _clamp_xp(value):
    try:
        return max(0, min(int(value), MAX_QUEST_XP))
    except (TypeError, ValueError):
        return 100

bp = Blueprint('guilds', __name__, url_prefix='/api/guilds')

@bp.route('', methods=['POST'])
@jwt_required()
def create_guild():
    user_id = get_jwt_identity()
    data = request.get_json()
    guild = Guild(
        id=str(uuid.uuid4()),
        name=data['name'],
        description=data.get('description', ''),
        owner_id=user_id
    )
    db.session.add(guild)
    db.session.add(GuildMember(guild_id=guild.id, user_id=user_id, role='leader'))
    db.session.commit()
    return jsonify({'guild_id': guild.id}), 201

@bp.route('/<guild_id>/join', methods=['POST'])
@jwt_required()
def join_guild(guild_id):
    user_id = get_jwt_identity()
    if GuildMember.query.filter_by(guild_id=guild_id, user_id=user_id).first():
        return jsonify({'error': 'Вы уже участник'}), 400
    db.session.add(GuildMember(guild_id=guild_id, user_id=user_id))
    db.session.commit()
    return jsonify({'message': 'Joined'}), 200

@bp.route('/<guild_id>/members', methods=['GET'])
@jwt_required()
def get_members(guild_id):
    user_id = get_jwt_identity()
    if not GuildMember.query.filter_by(guild_id=guild_id, user_id=user_id).first():
        return jsonify({'error': 'Вы не участник'}), 403
    
    members = db.session.query(GuildMember, User).join(
        User, GuildMember.user_id == User.id
    ).filter(GuildMember.guild_id == guild_id).all()
    
    return jsonify([{
        'user_id': m.User.id,
        'username': m.User.username,
        'level': m.User.current_level,
        'xp': m.User.xp,
        'role': m.GuildMember.role
    } for m in members])

@bp.route('/<guild_id>/leaderboard', methods=['GET'])
@jwt_required()
def get_leaderboard(guild_id):
    user_id = get_jwt_identity()
    if not GuildMember.query.filter_by(guild_id=guild_id, user_id=user_id).first():
        return jsonify({'error': 'Вы не участник'}), 403
    
    members = db.session.query(GuildMember, User).join(
        User, GuildMember.user_id == User.id
    ).filter(GuildMember.guild_id == guild_id).order_by(User.xp.desc()).limit(10).all()
    
    return jsonify([{
        'username': m.User.username,
        'level': m.User.current_level,
        'xp': m.User.xp
    } for m in members])

@bp.route('/<guild_id>/kick/<target_user_id>', methods=['DELETE'])
@jwt_required()
def kick_member(guild_id, target_user_id):
    user_id = get_jwt_identity()
    guild = Guild.query.get(guild_id)
    
    if not guild or guild.owner_id != user_id:
        return jsonify({'error': 'Только лидер может исключать'}), 403
    if target_user_id == user_id:
        return jsonify({'error': 'Нельзя исключить самого себя'}), 400
        
    member = GuildMember.query.filter_by(guild_id=guild_id, user_id=target_user_id).first()
    if not member:
        return jsonify({'error': 'Участник не найден'}), 404
        
    db.session.delete(member)
    db.session.commit()
    return jsonify({'message': 'Участник исключен'}), 200

@bp.route('/<guild_id>/quests', methods=['GET', 'POST'])
@jwt_required()
def guild_quests(guild_id):
    user_id = get_jwt_identity()
    guild = Guild.query.get(guild_id)
    if not guild:
        return jsonify({'error': 'Гильдия не найдена'}), 404

    if request.method == 'GET':
        quests = GuildQuest.query.filter_by(guild_id=guild_id).all()
        return jsonify([q.to_dict() for q in quests])

    if request.method == 'POST':
        if guild.owner_id != user_id:
            return jsonify({'error': 'Только лидер может создавать квесты'}), 403
        data = request.get_json()
        target_url = (data.get('target_url') or '').strip() or None
        if target_url and not TARGET_URL_RE.match(target_url):
            return jsonify({'error': 'target_url должен быть в формате lab:<id> или chaos:<id>'}), 400
        quest = GuildQuest(
            guild_id=guild_id,
            title=data['title'],
            description=data.get('description', ''),
            target_url=target_url,
            xp_reward=_quest_xp(target_url, data.get('xp_reward', 100))
        )
        db.session.add(quest)
        db.session.commit()
        return jsonify({'message': 'Квест создан', 'id': quest.id}), 201

@bp.route('/<guild_id>/quests/<quest_id>/complete', methods=['POST'])
@jwt_required()
def complete_quest(guild_id, quest_id):
    user_id = get_jwt_identity()
    if not GuildMember.query.filter_by(guild_id=guild_id, user_id=user_id).first():
        return jsonify({'error': 'Вы не участник гильдии'}), 403

    quest = GuildQuest.query.filter_by(id=quest_id, guild_id=guild_id).with_for_update().first()
    if not quest:
        return jsonify({'error': 'Квест не найден'}), 404

    already = GuildQuestCompletion.query.filter_by(quest_id=quest_id, user_id=user_id).first()
    if already:
        return jsonify({'error': 'Этот квест вам уже засчитан'}), 400

    if quest.target_url and not _scenario_solved(user_id, quest.target_url):
        return jsonify({'error': 'Сначала решите задание, к которому привязан квест'}), 403

    xp = int(quest.xp_reward or 0)
    if not quest.target_url:
        xp = min(xp, MAX_MANUAL_QUEST_XP)

    user = User.query.filter_by(id=user_id).with_for_update().first()
    if user:
        user.xp = (user.xp or 0) + xp

    db.session.add(GuildQuestCompletion(quest_id=quest_id, user_id=user_id))

    total_members = GuildMember.query.filter_by(guild_id=guild_id).count()
    done = GuildQuestCompletion.query.filter_by(quest_id=quest_id).count() + 1
    if done >= total_members:
        quest.is_completed = True

    db.session.commit()
    return jsonify({'message': f'Квест засчитан! +{xp} XP', 'xp_earned': xp}), 200


@bp.route('/<guild_id>/chat', methods=['GET'])
@jwt_required()
def get_chat(guild_id):
    user_id = get_jwt_identity()
    if not GuildMember.query.filter_by(guild_id=guild_id, user_id=user_id).first():
        return jsonify({'error': 'Вы не участник этой гильдии'}), 403
    messages = GuildChat.query.filter_by(guild_id=guild_id)\
        .order_by(GuildChat.timestamp.desc()).limit(50).all()
    return jsonify([{
        'user': db.session.get(User, m.user_id).username,
        'message': m.message,
        'timestamp': m.timestamp.isoformat()
    } for m in reversed(messages)])

@bp.route('/<guild_id>/chat', methods=['POST'])
@jwt_required()
def send_chat(guild_id):
    user_id = get_jwt_identity()
    if not GuildMember.query.filter_by(guild_id=guild_id, user_id=user_id).first():
        return jsonify({'error': 'Вы не участник этой гильдии'}), 403
    data = request.get_json()
    msg = GuildChat(guild_id=guild_id, user_id=user_id, message=data['message'])
    db.session.add(msg)
    db.session.commit()
    return jsonify({'status': 'ok'})
