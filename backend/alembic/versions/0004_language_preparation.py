"""Revision-bound language reviews, back-translation and audio cache evidence."""

import sqlalchemy as sa
from alembic import op

revision = "0004_languages"
down_revision = "0003_processing"
branch_labels = None
depends_on = None


def upgrade() -> None:
    for column in [
        sa.Column("content_version", sa.Integer(), server_default="1", nullable=False),
        sa.Column("back_translated_text", sa.Text()),
        sa.Column("back_translation_provider", sa.String(80)),
        sa.Column("verification_data", sa.JSON()),
        sa.Column("reviewed_at", sa.DateTime(timezone=True)),
        sa.Column("reviewed_by_id", sa.Uuid()),
        sa.Column("approved_at", sa.DateTime(timezone=True)),
        sa.Column("audio_provider", sa.String(80)),
        sa.Column("audio_cache_key", sa.String(64)),
        sa.Column("audio_settings", sa.JSON()),
        sa.Column("audio_duration", sa.Float()),
        sa.Column("preparation_error", sa.Text()),
    ]:
        op.add_column("translations", column)
    op.create_foreign_key(
        "fk_translation_reviewer_school",
        "translations",
        "teachers",
        ["reviewed_by_id", "school_id"],
        ["id", "school_id"],
    )
    for name, expression in [
        ("translation_content_version", "content_version >= 1"),
        ("translation_review_evidence", "reviewed_at IS NULL OR reviewed_by_id IS NOT NULL"),
        ("translation_approval_evidence", "approved_at IS NULL OR reviewed_at IS NOT NULL"),
        ("translation_audio_duration", "audio_duration IS NULL OR audio_duration > 0"),
    ]:
        op.create_check_constraint(name, "translations", expression)


def downgrade() -> None:
    for name in [
        "translation_audio_duration",
        "translation_approval_evidence",
        "translation_review_evidence",
        "translation_content_version",
    ]:
        op.drop_constraint(op.f("ck_translations_" + name), "translations", type_="check")
    op.drop_constraint("fk_translation_reviewer_school", "translations", type_="foreignkey")
    for name in [
        "preparation_error",
        "audio_settings",
        "audio_duration",
        "audio_cache_key",
        "audio_provider",
        "approved_at",
        "reviewed_by_id",
        "reviewed_at",
        "verification_data",
        "back_translation_provider",
        "back_translated_text",
        "content_version",
    ]:
        op.drop_column("translations", name)
