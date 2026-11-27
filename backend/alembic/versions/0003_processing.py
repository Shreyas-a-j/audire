"""Persist revision-bound extraction and verification evidence."""

import sqlalchemy as sa
from alembic import op

revision = "0003_processing"
down_revision = "0002_workflows"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("announcements", sa.Column("processing_data", sa.JSON(), nullable=True))


def downgrade():
    op.drop_column("announcements", "processing_data")
