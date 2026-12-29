-- Add audit snapshot and receipt note columns to public.payments so every
-- Operations-recorded or student-uploaded fee receipt preserves student name,
-- student register ID (e.g. EDH 432), and explicit renewal/receipt notes.
-- All columns are nullable and additive; existing rows and RLS are unaffected.

ALTER TABLE public.payments
    ADD COLUMN IF NOT EXISTS student_name TEXT DEFAULT NULL,
    ADD COLUMN IF NOT EXISTS student_register_id TEXT DEFAULT NULL,
    ADD COLUMN IF NOT EXISTS notes TEXT DEFAULT NULL;

CREATE INDEX IF NOT EXISTS idx_payments_student_register_id
    ON public.payments (student_register_id)
    WHERE student_register_id IS NOT NULL;
