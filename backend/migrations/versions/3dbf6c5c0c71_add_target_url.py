"""add target_url to guild_quests
Revision ID: 3dbf6c5c0c71
Revises: 07b92f02dcee
Create Date: 2026-11-18T18:01:48.947068
"""
from alembic import op
import sqlalchemy as sa
revision = '3dbf6c5c0c71'
down_revision = '07b92f02dcee'
branch_labels = None
depends_on = None
def upgrade():
    op.add_column('guild_quests', sa.Column('target_url', sa.String(length=255), nullable=True))
def downgrade():
    op.drop_column('guild_quests', 'target_url')
