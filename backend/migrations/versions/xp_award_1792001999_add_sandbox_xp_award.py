"""add sandbox_xp_award

Revision ID: xp_award_1792001999
Revises: 44126dfa9b62
Create Date: 2026-10-14 18:19:59
"""
from alembic import op
import sqlalchemy as sa


revision = 'xp_award_1792001999'
down_revision = '44126dfa9b62'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        'sandbox_xp_award',
        sa.Column('id', sa.String(length=36), nullable=False),
        sa.Column('user_id', sa.String(length=36), nullable=False),
        sa.Column('scenario_type', sa.String(length=20), nullable=False),
        sa.Column('scenario_name', sa.String(length=200), nullable=False),
        sa.Column('awarded_at', sa.DateTime(), nullable=True),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('user_id', 'scenario_type', 'scenario_name',
                            name='uq_sandbox_xp_award_user_scenario'),
    )
    op.create_index('ix_sandbox_xp_award_user_id', 'sandbox_xp_award', ['user_id'])


def downgrade():
    op.drop_index('ix_sandbox_xp_award_user_id', table_name='sandbox_xp_award')
    op.drop_table('sandbox_xp_award')
