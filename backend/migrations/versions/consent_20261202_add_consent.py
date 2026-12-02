"""add consent fields to users"""

from alembic import op
import sqlalchemy as sa

revision = 'consent_20261202'
down_revision = 'gqc1795690335'


def upgrade():
    op.add_column('users', sa.Column('consent_policy_version', sa.String(length=20), nullable=True))
    op.add_column('users', sa.Column('consent_at', sa.DateTime(), nullable=True))


def downgrade():
    op.drop_column('users', 'consent_at')
    op.drop_column('users', 'consent_policy_version')
