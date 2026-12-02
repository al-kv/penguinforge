# models.py
from extensions import db
from datetime import datetime, timedelta
from werkzeug.security import generate_password_hash, check_password_hash
import uuid


class User(db.Model):
    __tablename__ = 'users'
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    username = db.Column(db.String(80), unique=True, nullable=False)
    email = db.Column(db.String(120), unique=True, nullable=False)
    password_hash = db.Column(db.String(255), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    is_admin = db.Column(db.Boolean, default=False)
    current_level = db.Column(db.String(20), nullable=False, default='junior')
    xp = db.Column(db.Integer, nullable=False, default=0)
    current_streak = db.Column(db.Integer, default=0)
    longest_streak = db.Column(db.Integer, default=0)
    last_challenge_date = db.Column(db.Date)
    consent_policy_version = db.Column(db.String(20), nullable=True)
    consent_at = db.Column(db.DateTime, nullable=True)
    consent_policy_version = db.Column(db.String(20), nullable=True)
    consent_at = db.Column(db.DateTime, nullable=True)

    flashcard_progress = db.relationship('FlashcardProgress', backref='user', lazy=True, cascade='all, delete-orphan')
    exercise_results = db.relationship('ExerciseResult', backref='user', lazy=True, cascade='all, delete-orphan')

    def set_password(self, password):
        self.password_hash = generate_password_hash(password)

    def check_password(self, password):
        return check_password_hash(self.password_hash, password)

    def to_dict(self):
        return {
            'id': self.id,
            'username': self.username,
            'email': self.email,
            'created_at': self.created_at.isoformat(),
            'current_level': self.current_level,
            'xp': self.xp
        }


class LinuxCommand(db.Model):
    __tablename__ = 'linux_commands'
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    name = db.Column(db.String(100), unique=True, nullable=False)
    description = db.Column(db.Text, nullable=False)
    syntax = db.Column(db.String(255), nullable=False)
    examples = db.Column(db.JSON, nullable=False)
    category = db.Column(db.String(50), nullable=False)
    difficulty = db.Column(db.String(20), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    __table_args__ = (
        db.Index('ix_linux_commands_category', 'category'),
        db.Index('ix_linux_commands_difficulty', 'difficulty'),
    )

    def to_dict(self):
        return {
            'id': self.id,
            'name': self.name,
            'description': self.description,
            'syntax': self.syntax,
            'examples': self.examples,
            'category': self.category,
            'difficulty': self.difficulty
        }


class Flashcard(db.Model):
    __tablename__ = 'flashcards'
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    command_id = db.Column(db.String(36), db.ForeignKey('linux_commands.id'), nullable=False)
    question = db.Column(db.Text, nullable=False)
    answer = db.Column(db.Text, nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            'id': self.id,
            'command_id': self.command_id,
            'question': self.question,
            'answer': self.answer
        }


class FlashcardProgress(db.Model):
    __tablename__ = 'flashcard_progress'
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = db.Column(db.String(36), db.ForeignKey('users.id'), nullable=False)
    flashcard_id = db.Column(db.String(36), db.ForeignKey('flashcards.id'), nullable=False)
    interval = db.Column(db.Integer, default=1)
    ease_factor = db.Column(db.Float, default=2.5)
    repetitions = db.Column(db.Integer, default=0)
    next_review = db.Column(db.DateTime)
    last_review = db.Column(db.DateTime)

    __table_args__ = (
        db.Index('ix_flashcard_progress_user_next_review', 'user_id', 'next_review'),
    )

    def update_sm2(self, quality):
        new_ease = self.ease_factor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02))
        self.ease_factor = max(1.3, new_ease)
        if quality < 3:
            self.interval = 1
            self.repetitions = 0
        else:
            self.repetitions += 1
            if self.repetitions == 1:
                self.interval = 1
            elif self.repetitions == 2:
                self.interval = 3
            else:
                self.interval = int(self.interval * self.ease_factor)
        self.last_review = datetime.utcnow()
        self.next_review = datetime.utcnow() + timedelta(days=self.interval)


class Exercise(db.Model):
    __tablename__ = 'exercises'
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    command_id = db.Column(db.String(36), db.ForeignKey('linux_commands.id'), nullable=False)

    task = db.Column(db.Text, nullable=False)
    expected_output = db.Column(db.Text, nullable=True)
    hint = db.Column(db.Text)
    difficulty = db.Column(db.String(20), default='beginner')
    explanation = db.Column(db.Text, nullable=True)

    # Поля, которые используются в seed_exercises.py
    exercise_type = db.Column(db.String(50), nullable=True)
    options = db.Column(db.JSON, nullable=True)
    alternative_answers = db.Column(db.JSON, nullable=True)
    hints = db.Column(db.JSON, nullable=True)
    chain = db.Column(db.JSON, nullable=True)
    doc_link = db.Column(db.String(255), nullable=True)
    man_command = db.Column(db.String(100), nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)


class ExerciseResult(db.Model):
    __tablename__ = 'exercise_results'
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = db.Column(db.String(36), db.ForeignKey('users.id'), nullable=False)
    exercise_id = db.Column(db.String(36), db.ForeignKey('exercises.id'), nullable=False)
    user_answer = db.Column(db.Text, nullable=False)
    is_correct = db.Column(db.Boolean, nullable=False)
    attempts = db.Column(db.Integer, default=1)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    last_shown = db.Column(db.DateTime)
    next_due = db.Column(db.DateTime)
    consecutive_correct = db.Column(db.Integer, default=0)

    __table_args__ = (
        db.Index('ix_exercise_results_user_created', 'user_id', 'created_at'),
        db.Index('ix_exercise_results_user_next_due', 'user_id', 'next_due'),
        db.Index('ix_exercise_results_exercise_id', 'exercise_id'),
    )


class UserSandbox(db.Model):
    __tablename__ = 'user_sandboxes'
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = db.Column(db.String(36), db.ForeignKey('users.id'), nullable=False)
    container_id = db.Column(db.String(100), unique=True, nullable=False)
    session_id = db.Column(db.String(36), unique=True, nullable=False)
    scenario_type = db.Column(db.String(20), nullable=True)
    scenario_name = db.Column(db.String(100), nullable=True)
    quest_id = db.Column(db.String(36), nullable=True)
    expires_at = db.Column(db.DateTime, nullable=False, index=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    xp_awarded = db.Column(db.Boolean, default=False, nullable=False)
    namespace = db.Column(db.String(50), default="sandboxes", nullable=False)
    user = db.relationship('User', backref='sandboxes')

    __table_args__ = (
        db.Index('ix_user_sandboxes_user_id', 'user_id'),
    )


class SandboxXpAward(db.Model):
    """Учёт начисления XP за sandbox-сценарий.

    Защита от XP-farming: юзер может создать новый sandbox на тот же
    (scenario_type, scenario_name) — но XP начислится только один раз.
    """
    __tablename__ = 'sandbox_xp_award'
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = db.Column(db.String(36), db.ForeignKey('users.id'), nullable=False)
    scenario_type = db.Column(db.String(20), nullable=False)
    scenario_name = db.Column(db.String(200), nullable=False)
    awarded_at = db.Column(db.DateTime, default=datetime.utcnow)

    __table_args__ = (
        db.UniqueConstraint('user_id', 'scenario_type', 'scenario_name',
                            name='uq_sandbox_xp_award_user_scenario'),
        db.Index('ix_sandbox_xp_award_user_id', 'user_id'),
    )


# ================== LEARNING PATHS ==================

class LearningPath(db.Model):
    __tablename__ = 'learning_paths'
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    slug = db.Column(db.String(80), unique=True, nullable=False, index=True)
    title = db.Column(db.String(120), nullable=False)
    description = db.Column(db.Text)
    level = db.Column(db.String(50), nullable=False)
    estimated_weeks = db.Column(db.Integer, default=6)
    is_active = db.Column(db.Boolean, default=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    modules = db.relationship('PathModule', backref='path', lazy=True, cascade='all, delete-orphan')

    def to_dict(self):
        return {
            'id': self.id,
            'slug': self.slug,
            'title': self.title,
            'description': self.description,
            'level': self.level,
            'estimated_weeks': self.estimated_weeks,
            'is_active': self.is_active
        }


class PathModule(db.Model):
    __tablename__ = 'path_modules'
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    path_id = db.Column(db.String(36), db.ForeignKey('learning_paths.id'), nullable=False)
    order = db.Column(db.Integer, nullable=False)

    title = db.Column(db.String(120), nullable=False)
    description = db.Column(db.Text)
    estimated_hours = db.Column(db.Integer, default=4)
    content = db.Column(db.JSON, default=dict)

    def to_dict(self):
        return {
            'id': self.id,
            'order': self.order,
            'title': self.title,
            'description': self.description,
            'estimated_hours': self.estimated_hours,
            'content': self.content
        }


class UserPathProgress(db.Model):
    __tablename__ = 'user_path_progress'
    user_id = db.Column(db.String(36), db.ForeignKey('users.id'), primary_key=True)
    path_id = db.Column(db.String(36), db.ForeignKey('learning_paths.id'), primary_key=True)

    percentage = db.Column(db.Integer, default=0)
    completed_modules = db.Column(db.JSON, default=list)
    completed_items = db.Column(db.JSON, default=dict)
    last_activity = db.Column(db.DateTime, default=datetime.utcnow)

    user = db.relationship('User')
    path = db.relationship('LearningPath')

    def to_dict(self):
        return {
            'percentage': self.percentage,
            'completed_modules': self.completed_modules or [],
            'completed_items': self.completed_items or {},
            'last_activity': self.last_activity.isoformat() if self.last_activity else None
        }


class DailyChallenge(db.Model):
    __tablename__ = 'daily_challenges'
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    date = db.Column(db.Date, nullable=False, index=True)
    user_id = db.Column(db.String(36), db.ForeignKey('users.id'), nullable=False)
    item_type = db.Column(db.String(20), nullable=False)
    item_id = db.Column(db.String(100), nullable=False)
    is_completed = db.Column(db.Boolean, default=False)
    completed_at = db.Column(db.DateTime)
    xp_earned = db.Column(db.Integer, default=50)
    __table_args__ = (db.UniqueConstraint('date', 'user_id', name='uq_daily_user'),)


class IncidentQuest(db.Model):
    __tablename__ = 'incident_quests'
    id = db.Column(db.String(36), primary_key=True)
    title = db.Column(db.String(255), nullable=False)
    story = db.Column(db.Text, nullable=False)
    scenario_data = db.Column(db.JSON, nullable=False)
    difficulty = db.Column(db.String(20), nullable=False)
    themes = db.Column(db.JSON, default=[])
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    used = db.Column(db.Boolean, default=False)


class InvestigationResult(db.Model):
    __tablename__ = 'investigation_results'
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = db.Column(db.String(36), db.ForeignKey('users.id'), nullable=False)
    quest_id = db.Column(db.String(36), db.ForeignKey('incident_quests.id'), nullable=False)
    success = db.Column(db.Boolean, nullable=False)
    time_spent_seconds = db.Column(db.Integer, default=0)
    points = db.Column(db.Integer, default=0)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)


class ProductionDay(db.Model):
    __tablename__ = 'production_days'
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = db.Column(db.String(36), db.ForeignKey('users.id'), nullable=False)
    date = db.Column(db.Date, nullable=False, index=True)
    scenarios = db.Column(db.JSON, nullable=False, default=list)
    started_at = db.Column(db.DateTime)
    finished_at = db.Column(db.DateTime)
    time_spent_minutes = db.Column(db.Integer)
    score = db.Column(db.Integer, default=0)
    is_completed = db.Column(db.Boolean, default=False)
    xp_awarded = db.Column(db.Boolean, default=False, nullable=False)
    user = db.relationship('User')


class TutorInteraction(db.Model):
    __tablename__ = 'tutor_interactions'
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = db.Column(db.String(36), db.ForeignKey('users.id'), nullable=False)
    sandbox_session_id = db.Column(db.String(36))
    interaction_type = db.Column(db.String(20), nullable=False)
    question = db.Column(db.Text)
    answer = db.Column(db.Text)
    context = db.Column(db.JSON, default=dict)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    user = db.relationship('User', backref='tutor_interactions')


class WeeklyPlan(db.Model):
    __tablename__ = 'weekly_plans'
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = db.Column(db.String(36), db.ForeignKey('users.id'), nullable=False)
    week_start = db.Column(db.Date, nullable=False)
    plan_data = db.Column(db.JSON, nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)


class Guild(db.Model):
    __tablename__ = 'guilds'
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    name = db.Column(db.String(100), nullable=False)
    description = db.Column(db.Text)
    owner_id = db.Column(db.String(36), db.ForeignKey('users.id'), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

class GuildQuest(db.Model):
    __tablename__ = 'guild_quests'
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    guild_id = db.Column(db.String(36), db.ForeignKey('guilds.id'), nullable=False)
    title = db.Column(db.String(255), nullable=False)
    description = db.Column(db.Text)
    target_url = db.Column(db.String(255), nullable=True)
    xp_reward = db.Column(db.Integer, default=100)
    is_completed = db.Column(db.Boolean, default=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            'id': self.id,
            'title': self.title,
            'description': self.description,
            'target_url': self.target_url,
            'xp_reward': self.xp_reward,
            'is_completed': self.is_completed,
        }

class GuildMember(db.Model):
    __tablename__ = 'guild_members'
    guild_id = db.Column(db.String(36), db.ForeignKey('guilds.id'), primary_key=True)
    user_id = db.Column(db.String(36), db.ForeignKey('users.id'), primary_key=True)
    role = db.Column(db.String(20), default='member')


class GuildChat(db.Model):
    __tablename__ = 'guild_chats'
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    guild_id = db.Column(db.String(36), db.ForeignKey('guilds.id'), nullable=False)
    user_id = db.Column(db.String(36), db.ForeignKey('users.id'), nullable=False)
    message = db.Column(db.Text, nullable=False)
    timestamp = db.Column(db.DateTime, default=datetime.utcnow)


class MultiplayerRoom(db.Model):
    __tablename__ = 'multiplayer_rooms'
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    room_id = db.Column(db.String(36), unique=True, nullable=False, default=lambda: str(uuid.uuid4()))
    sandbox_session_id = db.Column(db.String(36), unique=True, nullable=False)
    created_by = db.Column(db.String(36), db.ForeignKey('users.id'), nullable=False)
    scenario_type = db.Column(db.String(20), nullable=True)
    scenario_name = db.Column(db.String(100), nullable=True)
    weak_themes = db.Column(db.Boolean, default=False)
    max_players = db.Column(db.Integer, default=4)
    current_players = db.Column(db.Integer, default=1)
    leader_id = db.Column(db.String(36), db.ForeignKey('users.id'), nullable=True)
    status = db.Column(db.String(20), default='waiting')
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    expires_at = db.Column(db.DateTime, nullable=False)

    def to_dict(self):
        return {
            'room_id': self.room_id,
            'created_by': self.created_by,
            'scenario_type': self.scenario_type,
            'scenario_name': self.scenario_name,
            'max_players': self.max_players,
            'current_players': self.current_players,
            'leader_id': self.leader_id,
            'status': self.status,
            'sandbox_session_id': self.sandbox_session_id,
            'expires_at': self.expires_at.isoformat() if self.expires_at else None
        }


class MultiplayerChat(db.Model):
    __tablename__ = 'multiplayer_chats'
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    room_id = db.Column(db.String(36), db.ForeignKey('multiplayer_rooms.room_id'), nullable=False)
    user_id = db.Column(db.String(36), db.ForeignKey('users.id'), nullable=False)
    message = db.Column(db.Text, nullable=False)
    timestamp = db.Column(db.DateTime, default=datetime.utcnow)


class RawIncident(db.Model):
    __tablename__ = 'raw_incidents'
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    source = db.Column(db.String(50))
    title = db.Column(db.Text)
    body = db.Column(db.Text)
    url = db.Column(db.String(500))
    status = db.Column(db.String(20), default='new')
    created_at = db.Column(db.DateTime, default=datetime.utcnow)


class PrimitiveRating(db.Model):
    __tablename__ = 'primitive_ratings'
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = db.Column(db.String(36), db.ForeignKey('users.id'), nullable=False)
    primitive_name = db.Column(db.String(200), nullable=False)
    rating = db.Column(db.Integer, nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    __table_args__ = (db.UniqueConstraint('user_id', 'primitive_name', name='uq_user_primitive_rating'),)


class MultiplayerParticipant(db.Model):
    __tablename__ = 'multiplayer_participants'
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    room_id = db.Column(db.String(36), db.ForeignKey('multiplayer_rooms.room_id'), nullable=False)
    user_id = db.Column(db.String(36), db.ForeignKey('users.id'), nullable=False)
    joined_at = db.Column(db.DateTime, default=datetime.utcnow)
    __table_args__ = (db.UniqueConstraint('room_id', 'user_id', name='uq_room_user'),)


# ================== HELPER FUNCTIONS FOR PROGRESS ==================

def update_path_progress(user_id, item_type, item_id, path_slug=None):
    from extensions import db
    from sqlalchemy.orm.attributes import flag_modified
    from datetime import datetime

    def norm_id(uid):
        return str(uid).replace('-', '').lower()

    if not path_slug:
        progress_entry = UserPathProgress.query.filter_by(user_id=user_id)\
            .join(LearningPath).filter(LearningPath.is_active == True)\
            .order_by(UserPathProgress.percentage.desc()).first()
        if progress_entry:
            path_slug = progress_entry.path.slug
        else:
            path_slug = "linux-junior-admin"

    path = LearningPath.query.filter_by(slug=path_slug).first()
    if not path:
        return {"updated": False, "reason": "path_not_found"}

    progress = UserPathProgress.query.filter_by(user_id=user_id, path_id=path.id).first()
    if not progress:
        progress = UserPathProgress(user_id=user_id, path_id=path.id)
        db.session.add(progress)

    modules = PathModule.query.filter_by(path_id=path.id).all()
    module_id = None
    for module in modules:
        content = module.content or {}
        if item_type in ('lab', 'chaos'):
            scenarios = content.get(f'{item_type}_scenarios', [])
            if any(isinstance(s, dict) and norm_id(s.get('id', '')) == norm_id(item_id) for s in scenarios):
                module_id = module.id
                break
        elif item_type == 'exercise':
            exercise_ids = content.get('exercise_ids', [])
            if any(norm_id(str(x)) == norm_id(item_id) for x in exercise_ids):
                module_id = module.id
                break

    if module_id is None:
        return {"updated": False, "reason": "item_not_found_in_modules"}

    completed = progress.completed_modules or []
    if module_id not in completed:
        completed.append(module_id)
        progress.completed_modules = completed

    key = f"{item_type}:{item_id}"
    if not progress.completed_items:
        progress.completed_items = {}
    progress.completed_items[key] = True
    flag_modified(progress, 'completed_items')

    total_modules = len(modules)
    if total_modules > 0:
        progress.percentage = int(len(progress.completed_modules or []) / total_modules * 100)

    progress.last_activity = datetime.utcnow()
    db.session.commit()
    return {"updated": True}


class GuildQuestCompletion(db.Model):
    __tablename__ = 'guild_quest_completion'
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    quest_id = db.Column(db.String(36), db.ForeignKey('guild_quests.id'), nullable=False)
    user_id = db.Column(db.String(36), db.ForeignKey('users.id'), nullable=False)
    completed_at = db.Column(db.DateTime, default=datetime.utcnow)

    __table_args__ = (
        db.UniqueConstraint('quest_id', 'user_id', name='uq_guild_quest_completion'),
    )
