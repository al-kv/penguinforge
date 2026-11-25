"""add guild quests

Revision ID: 07b92f02dcee
Revises: xp_award_1792001999
Create Date: 2026-11-18T07:17:56.129034

"""
from alembic import op
import sqlalchemy as sa

revision = '07b92f02dcee'
down_revision = 'xp_award_1792001999'
branch_labels = None
depends_on = None

def upgrade():
    op.create_table('guild_quests',
        sa.Column('id', sa.String(length=36), nullable=False),
        sa.Column('guild_id', sa.String(length=36), nullable=False),
        sa.Column('title', sa.String(length=255), nullable=False),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('xp_reward', sa.Integer(), nullable=True),
        sa.Column('is_completed', sa.Boolean(), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.ForeignKeyConstraint(['guild_id'], ['guilds.id'], ),
        sa.PrimaryKeyConstraint('id')
    )

def downgrade():
    op.drop_table('guild_quests')
