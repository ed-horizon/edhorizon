-- Break circular RLS recursion between public.batches and public.batch_enrollments
-- ("42P17: infinite recursion detected in policy for relation batches").

CREATE OR REPLACE FUNCTION public.is_current_user_batch_teacher(_batch_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.batches b
        WHERE b.id = _batch_id
          AND b.teacher_id = (SELECT auth.uid())
    );
$$;

REVOKE ALL ON FUNCTION public.is_current_user_batch_teacher(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_current_user_batch_teacher(uuid) TO authenticated, service_role;

DROP POLICY IF EXISTS "Staff and enrolled students view enrollments" ON public.batch_enrollments;

CREATE POLICY "Staff and enrolled students view enrollments"
ON public.batch_enrollments
FOR SELECT
USING (
    (student_id = (SELECT auth.uid() AS uid))
    OR public.is_current_user_batch_teacher(batch_id)
    OR (
        EXISTS (
            SELECT 1
            FROM public.profiles profile
            WHERE profile.id = (SELECT auth.uid() AS uid)
              AND (profile.role)::text = ANY (
                  ARRAY['super_admin'::text, 'admin'::text, 'operations'::text, 'hr'::text]
              )
        )
    )
);
