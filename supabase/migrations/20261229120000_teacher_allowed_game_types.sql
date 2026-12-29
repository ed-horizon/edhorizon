-- Add per-teacher granular game-type permissions to game_feature_access.
-- NULL means all game types are enabled (backwards compatible with existing enabled teachers).
-- A non-null TEXT[] restricts the teacher to only the listed game_type values.

ALTER TABLE public.game_feature_access
    ADD COLUMN IF NOT EXISTS allowed_game_types TEXT[] DEFAULT NULL;
