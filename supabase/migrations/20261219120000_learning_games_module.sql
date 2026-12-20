-- EdHorizon Learning Games Module
-- Isolated module for reusable teacher-created educational games,
-- granular teacher/student feature access, per-student assignments, and play sessions.

CREATE TABLE IF NOT EXISTS public.game_feature_access (
    user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
    role_scope TEXT NOT NULL CHECK (role_scope IN ('teacher', 'student')),
    enabled BOOLEAN NOT NULL DEFAULT true,
    granted_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.learning_games (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    game_type TEXT NOT NULL CHECK (game_type IN (
        'balloon_pop',
        'monster_sort',
        'word_train',
        'memory_match',
        'frog_hopper'
    )),
    title TEXT NOT NULL,
    description TEXT DEFAULT '',
    subject TEXT NOT NULL DEFAULT 'English',
    grade_level TEXT NOT NULL DEFAULT 'Grade 1-2',
    created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    config JSONB NOT NULL DEFAULT '{}'::jsonb,
    is_shared_template BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.game_assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    game_id UUID NOT NULL REFERENCES public.learning_games(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    teacher_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    is_enabled BOOLEAN NOT NULL DEFAULT true,
    assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (game_id, student_id)
);

CREATE TABLE IF NOT EXISTS public.game_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    game_id UUID NOT NULL REFERENCES public.learning_games(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    mode TEXT NOT NULL DEFAULT 'student' CHECK (mode IN ('student', 'live')),
    score INTEGER NOT NULL DEFAULT 0,
    total INTEGER NOT NULL DEFAULT 0,
    stars INTEGER NOT NULL DEFAULT 0 CHECK (stars >= 0 AND stars <= 3),
    duration_seconds INTEGER NOT NULL DEFAULT 0,
    completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_learning_games_created_by ON public.learning_games(created_by);
CREATE INDEX IF NOT EXISTS idx_game_assignments_student ON public.game_assignments(student_id);
CREATE INDEX IF NOT EXISTS idx_game_assignments_game ON public.game_assignments(game_id);
CREATE INDEX IF NOT EXISTS idx_game_sessions_student ON public.game_sessions(student_id);

-- Row Level Security
ALTER TABLE public.game_feature_access ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learning_games ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_sessions ENABLE ROW LEVEL SECURITY;

-- Users can read their own feature access row; admins/teachers manage via server routes
CREATE POLICY "Users read own game feature access"
    ON public.game_feature_access FOR SELECT
    USING (auth.uid() = user_id);

-- Teachers/admins can view shared templates or their own games; students see assigned enabled games
CREATE POLICY "Read accessible learning games"
    ON public.learning_games FOR SELECT
    USING (
        is_shared_template = true
        OR created_by = auth.uid()
        OR EXISTS (
            SELECT 1 FROM public.game_assignments ga
            WHERE ga.game_id = learning_games.id
              AND ga.student_id = auth.uid()
              AND ga.is_enabled = true
        )
    );

CREATE POLICY "Teachers manage own learning games"
    ON public.learning_games FOR ALL
    USING (created_by = auth.uid())
    WITH CHECK (created_by = auth.uid());

CREATE POLICY "Students view own game assignments"
    ON public.game_assignments FOR SELECT
    USING (student_id = auth.uid() OR teacher_id = auth.uid());

CREATE POLICY "Students manage own game sessions"
    ON public.game_sessions FOR ALL
    USING (student_id = auth.uid())
    WITH CHECK (student_id = auth.uid());
