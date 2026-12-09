-- Run this ONCE if you already ran schema.sql before this update.
ALTER TABLE user_settings ADD COLUMN IF NOT EXISTS onboarded BOOLEAN NOT NULL DEFAULT FALSE;
