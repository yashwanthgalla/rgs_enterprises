-- Audit log table for tracking changes made by all users (visible only to Sai Babu P).
-- Safe to run multiple times.

CREATE TABLE IF NOT EXISTS public.activity_logs (
    id BIGSERIAL PRIMARY KEY,
    actor_id BIGINT NULL,
    actor_username VARCHAR(150) NOT NULL DEFAULT '',
    actor_name VARCHAR(200) NOT NULL DEFAULT '',
    actor_role VARCHAR(50) NOT NULL DEFAULT '',
    action VARCHAR(40) NOT NULL,
    entity_type VARCHAR(60) NOT NULL,
    entity_id VARCHAR(100) NULL,
    entity_label VARCHAR(255) NULL,
    summary TEXT NOT NULL,
    details JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_activity_logs_created_at
    ON public.activity_logs (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_activity_logs_actor_id
    ON public.activity_logs (actor_id);

CREATE INDEX IF NOT EXISTS idx_activity_logs_entity_type
    ON public.activity_logs (entity_type);
