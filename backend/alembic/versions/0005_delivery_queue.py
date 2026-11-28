"""Persistent delivery jobs and deduplicated call events; response state stays separate."""

import sqlalchemy as sa
from alembic import op

revision = "0005_delivery"
down_revision = "0004_languages"
branch_labels = None
depends_on = None


def entity_columns() -> list[sa.Column]:
    return [
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()
        ),
    ]


def upgrade() -> None:
    op.add_column(
        "deliveries",
        sa.Column("delivery_mode", sa.String(20), nullable=False, server_default="fixture"),
    )
    op.add_column("deliveries", sa.Column("callback_requested_at", sa.DateTime(timezone=True)))
    op.create_check_constraint(
        "delivery_mode_values", "deliveries", "delivery_mode IN ('fixture', 'simulation', 'live')"
    )
    op.drop_constraint(op.f("ck_call_attempts_status_values"), "call_attempts", type_="check")
    op.create_check_constraint(
        "status_values",
        "call_attempts",
        "status IN ('queued', 'dialling', 'ringing', 'answered', 'completed', 'busy', 'no_answer', 'declined', 'failed', 'cancelled')",
    )
    for name, default in [
        ("last_sequence", "0"),
        ("provider_sequence", "-1"),
        ("repeat_count", "0"),
    ]:
        op.add_column(
            "call_attempts", sa.Column(name, sa.Integer(), nullable=False, server_default=default)
        )
    op.create_table(
        "delivery_jobs",
        *entity_columns(),
        sa.Column("school_id", sa.Uuid(), sa.ForeignKey("schools.id"), nullable=False),
        sa.Column("delivery_id", sa.Uuid(), nullable=False),
        sa.Column("status", sa.String(20), nullable=False, server_default="queued"),
        sa.Column("available_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("last_error", sa.String(80)),
        sa.UniqueConstraint("delivery_id"),
        sa.ForeignKeyConstraint(
            ["delivery_id", "school_id"], ["deliveries.id", "deliveries.school_id"]
        ),
        sa.CheckConstraint(
            "status IN ('queued', 'waiting', 'submitting', 'done', 'cancelled', 'reconcile', 'cancel_requested')",
            name="status_values",
        ),
    )
    op.create_table(
        "call_events",
        *entity_columns(),
        sa.Column("school_id", sa.Uuid(), sa.ForeignKey("schools.id"), nullable=False),
        sa.Column("delivery_id", sa.Uuid(), nullable=False),
        sa.Column("call_attempt_id", sa.Uuid(), nullable=False),
        sa.Column("provider", sa.String(40), nullable=False),
        sa.Column("event_key", sa.String(200), nullable=False),
        sa.Column("kind", sa.String(32), nullable=False),
        sa.Column("expected_sequence", sa.Integer()),
        sa.Column("accepted", sa.Boolean(), nullable=False),
        sa.Column("reason", sa.String(80)),
        sa.UniqueConstraint("provider", "event_key"),
        sa.ForeignKeyConstraint(
            ["delivery_id", "school_id"], ["deliveries.id", "deliveries.school_id"]
        ),
        sa.ForeignKeyConstraint(
            ["call_attempt_id", "delivery_id"], ["call_attempts.id", "call_attempts.delivery_id"]
        ),
    )
    for table, columns in [
        ("delivery_jobs", ["school_id", "delivery_id", "status", "available_at"]),
        ("call_events", ["school_id", "delivery_id", "call_attempt_id"]),
    ]:
        for column in columns:
            op.create_index(f"ix_{table}_{column}", table, [column])


def downgrade() -> None:
    op.drop_table("call_events")
    op.drop_table("delivery_jobs")
    # Map Phase 6-only transient states back into the prior vocabulary.
    op.execute("UPDATE call_attempts SET status='queued' WHERE status='dialling'")
    op.execute("UPDATE call_attempts SET status='no_answer' WHERE status='declined'")
    for name in ["repeat_count", "provider_sequence", "last_sequence"]:
        op.drop_column("call_attempts", name)
    op.drop_constraint(op.f("ck_call_attempts_status_values"), "call_attempts", type_="check")
    op.create_check_constraint(
        "status_values",
        "call_attempts",
        "status IN ('queued', 'ringing', 'answered', 'completed', 'busy', 'no_answer', 'failed', 'cancelled')",
    )
    op.drop_constraint(op.f("ck_deliveries_delivery_mode_values"), "deliveries", type_="check")
    op.drop_column("deliveries", "callback_requested_at")
    op.drop_column("deliveries", "delivery_mode")
