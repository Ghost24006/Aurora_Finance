"""Initialize the SRS v3 schema from SQLAlchemy metadata.

Revision ID: 0001_initial
Revises:
Created: 2026-11-16
"""
from alembic import op
from backend.db import Base
import backend.models
revision='0001_initial'
down_revision=None
branch_labels=None
depends_on=None

def upgrade():
    # Initial lab baseline: create all 13 SRS and supporting tables on a fresh database.
    # Future revisions should use explicit op.add_column, op.create_table, etc.
    Base.metadata.create_all(bind=op.get_bind())

def downgrade():
    Base.metadata.drop_all(bind=op.get_bind())
