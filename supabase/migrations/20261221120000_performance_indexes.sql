-- Performance indexes for high-frequency dashboard, attendance, billing, and CRM queries.
-- Strictly additive (CREATE INDEX IF NOT EXISTS): zero schema, data, or RLS logic changes.

CREATE INDEX IF NOT EXISTS idx_live_classes_status_scheduled_at
    ON public.live_classes (status, scheduled_at DESC);

CREATE INDEX IF NOT EXISTS idx_live_classes_teacher_scheduled_at
    ON public.live_classes (teacher_id, scheduled_at);

CREATE INDEX IF NOT EXISTS idx_live_classes_student_scheduled_at
    ON public.live_classes (student_id, scheduled_at);

CREATE INDEX IF NOT EXISTS idx_live_classes_verification_scheduled_at
    ON public.live_classes (verification_status, scheduled_at);

CREATE INDEX IF NOT EXISTS idx_student_attendance_class_id
    ON public.student_attendance (class_id);

CREATE INDEX IF NOT EXISTS idx_student_attendance_student_created
    ON public.student_attendance (student_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_payments_status_billing_period
    ON public.payments (status, billing_year, billing_month);

CREATE INDEX IF NOT EXISTS idx_payments_student_created
    ON public.payments (student_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_class_schedules_status_student
    ON public.class_schedules (status, student_id);

CREATE INDEX IF NOT EXISTS idx_class_schedules_status_teacher
    ON public.class_schedules (status, teacher_id);

CREATE INDEX IF NOT EXISTS idx_leads_created_at_desc
    ON public.leads (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_leads_assigned_to
    ON public.leads (assigned_to);

CREATE INDEX IF NOT EXISTS idx_staff_shifts_profile_open
    ON public.staff_shifts (profile_id, clock_out);

CREATE INDEX IF NOT EXISTS idx_profiles_role
    ON public.profiles (role);

CREATE INDEX IF NOT EXISTS idx_student_details_status
    ON public.student_details (status);

CREATE INDEX IF NOT EXISTS idx_staff_details_status
    ON public.staff_details (status);

CREATE INDEX IF NOT EXISTS idx_homework_assignments_student_due
    ON public.homework_assignments (student_id, due_date);

CREATE INDEX IF NOT EXISTS idx_student_materials_student_created
    ON public.student_materials (student_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_reschedule_requests_student_created
    ON public.reschedule_requests (student_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_student_leaves_student_created
    ON public.student_leaves (student_id, created_at DESC);
