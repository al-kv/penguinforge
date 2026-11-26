"""add guild_quest_completion

Revision ID: gqc1795690335
Revises: 3dbf6c5c0c71
"""
from alembic import op
import sqlalchemy as sa

revision = "gqc1795690335"
down_revision = "3dbf6c5c0c71"


def upgrade():
    op.create_table(
        "guild_quest_completion",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("quest_id", sa.String(length=36), nullable=False),
        sa.Column("user_id", sa.String(length=36), nullable=False),
        sa.Column("completed_at", sa.DateTime(), nullable=True),
        sa.ForeignKeyConstraint(["quest_id"], ["guild_quests.id"]),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"]),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("quest_id", "user_id", name="uq_guild_quest_completion"),
    )


def downgrade():
    op.drop_table("guild_quest_completion")
