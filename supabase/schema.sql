-- ============================================================================
-- 8-Month Coding Roadmap (Jan–Aug 2027) — Hardened Supabase PostgreSQL Schema
-- ============================================================================
-- Security highlights:
--   • Strict Row-Level Security (ENABLE + FORCE RLS) on every table
--   • Per-operation (SELECT, INSERT, UPDATE, DELETE) policies scoped to auth.uid()
--   • Zero anon access to user tables (REVOKE ALL FROM anon, PUBLIC)
--   • Enum / range / HTTP(S) URL protocol CHECK constraints
--   • SECURITY DEFINER trigger functions locked with SET search_path = public, pg_temp
--   • Composite (user_id, ...) indexes for fast RLS-scoped queries
-- ============================================================================

BEGIN;

-- 1. Safe updated_at trigger function
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  NEW.updated_at = timezone('utc', now());
  RETURN NEW;
END;
$$;

-- 2. User Profile, Auth Metadata & Gamification State
CREATE TABLE IF NOT EXISTS public.roadmap_profiles (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL DEFAULT '' CHECK (char_length(email) <= 254),
  full_name text NOT NULL DEFAULT '' CHECK (char_length(full_name) <= 120),
  avatar_url text NOT NULL DEFAULT '' CHECK (avatar_url = '' OR avatar_url ~* '^https?://'),
  role text NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'admin')),
  xp integer NOT NULL DEFAULT 0 CHECK (xp >= 0 AND xp <= 10000000),
  streak_days integer NOT NULL DEFAULT 0 CHECK (streak_days >= 0 AND streak_days <= 3650),
  activity_dates date[] NOT NULL DEFAULT '{}',
  sound_enabled boolean NOT NULL DEFAULT true,
  login_count integer NOT NULL DEFAULT 0 CHECK (login_count >= 0),
  last_login_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

-- Auto-create profile when a new user signs up
CREATE OR REPLACE FUNCTION public.handle_new_roadmap_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  INSERT INTO public.roadmap_profiles (user_id, email, full_name, avatar_url, xp, streak_days, activity_dates)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(COALESCE(NEW.email, 'Coder'), '@', 1)),
    COALESCE(NEW.raw_user_meta_data->>'avatar_url', ''),
    0,
    0,
    '{}'
  )
  ON CONFLICT (user_id) DO UPDATE
    SET email = EXCLUDED.email,
        full_name = CASE WHEN public.roadmap_profiles.full_name = '' THEN EXCLUDED.full_name ELSE public.roadmap_profiles.full_name END;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created_roadmap ON auth.users;
CREATE TRIGGER on_auth_user_created_roadmap
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_roadmap_user();

-- 3. Monthly Plan (Jan–Aug 2027)
CREATE TABLE IF NOT EXISTS public.monthly_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  month_name text NOT NULL CHECK (char_length(month_name) BETWEEN 1 AND 60),
  month_number smallint NOT NULL CHECK (month_number BETWEEN 1 AND 8),
  main_dsa_focus text NOT NULL DEFAULT '' CHECK (char_length(main_dsa_focus) <= 300),
  language_focus text[] NOT NULL DEFAULT '{}',
  dsa_target integer NOT NULL DEFAULT 40 CHECK (dsa_target BETWEEN 0 AND 1000),
  project_milestone text NOT NULL DEFAULT '' CHECK (char_length(project_milestone) <= 300),
  career_milestone text NOT NULL DEFAULT '' CHECK (char_length(career_milestone) <= 300),
  status text NOT NULL DEFAULT 'Not Started' CHECK (status IN ('Not Started', 'In Progress', 'Complete')),
  notes text NOT NULL DEFAULT '' CHECK (char_length(notes) <= 4000),
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (user_id, month_number)
);

-- 4. Project Tracker
CREATE TABLE IF NOT EXISTS public.projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  project_name text NOT NULL CHECK (char_length(project_name) BETWEEN 1 AND 160),
  stack text[] NOT NULL DEFAULT '{}',
  description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 2000),
  status text NOT NULL DEFAULT 'Idea' CHECK (status IN ('Idea', 'In Progress', 'Blocked', 'Deployed', 'Abandoned')),
  percent_complete smallint NOT NULL DEFAULT 0 CHECK (percent_complete BETWEEN 0 AND 100),
  start_date date,
  deadline date,
  github_repo text NOT NULL DEFAULT '' CHECK (github_repo = '' OR github_repo ~* '^https?://'),
  live_demo text NOT NULL DEFAULT '' CHECK (live_demo = '' OR live_demo ~* '^https?://'),
  video_walkthrough text NOT NULL DEFAULT '' CHECK (video_walkthrough = '' OR video_walkthrough ~* '^https?://'),
  key_features text NOT NULL DEFAULT '' CHECK (char_length(key_features) <= 2000),
  what_i_learned text NOT NULL DEFAULT '' CHECK (char_length(what_i_learned) <= 2000),
  resume_bullet text NOT NULL DEFAULT '' CHECK (char_length(resume_bullet) <= 600),
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

-- 5. Session Tracker
CREATE TABLE IF NOT EXISTS public.study_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  month_id uuid REFERENCES public.monthly_plans(id) ON DELETE SET NULL,
  project_id uuid REFERENCES public.projects(id) ON DELETE SET NULL,
  session_name text NOT NULL CHECK (char_length(session_name) BETWEEN 1 AND 200),
  session_date date NOT NULL,
  start_time text NOT NULL DEFAULT '18:00' CHECK (start_time ~ '^\d{2}:\d{2}$'),
  duration text NOT NULL DEFAULT '1.5 hr' CHECK (duration IN ('30 min', '1 hr', '1.5 hr', '2 hr', '3 hr')),
  session_type text NOT NULL DEFAULT 'DSA' CHECK (
    session_type IN (
      'DSA', 'Java', 'Python', 'JavaScript', 'React', 'SQL',
      'CS Fundamentals', 'Project', 'Revision', 'Mock Interview', 'Application', 'Contest'
    )
  ),
  topic text NOT NULL DEFAULT '' CHECK (char_length(topic) <= 160),
  subtopic text NOT NULL DEFAULT '' CHECK (char_length(subtopic) <= 240),
  status text NOT NULL DEFAULT 'Not Started' CHECK (status IN ('Not Started', 'In Progress', 'Done', 'Missed')),
  priority text NOT NULL DEFAULT 'High' CHECK (priority IN ('High', 'Medium', 'Low')),
  resource_link text NOT NULL DEFAULT '' CHECK (resource_link = '' OR resource_link ~* '^https?://'),
  video_link text NOT NULL DEFAULT '' CHECK (video_link = '' OR video_link ~* '^https?://'),
  video_watched boolean NOT NULL DEFAULT false,
  reminder_at timestamptz,
  reminder_set boolean NOT NULL DEFAULT false,
  notes text NOT NULL DEFAULT '' CHECK (char_length(notes) <= 4000),
  reflection text NOT NULL DEFAULT '' CHECK (char_length(reflection) <= 4000),
  revisit_date date,
  revisit_done boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

-- 6. DSA Problem Tracker
CREATE TABLE IF NOT EXISTS public.dsa_problems (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  month_id uuid REFERENCES public.monthly_plans(id) ON DELETE SET NULL,
  problem_name text NOT NULL CHECK (char_length(problem_name) BETWEEN 1 AND 200),
  platform text NOT NULL DEFAULT 'LeetCode' CHECK (platform IN ('LeetCode', 'GeeksforGeeks', 'Codeforces', 'HackerRank', 'Other')),
  topic text NOT NULL DEFAULT 'Arrays' CHECK (
    topic IN (
      'Arrays', 'Strings', 'Hashing', 'Two Pointers', 'Sliding Window', 'Binary Search',
      'Linked List', 'Stack', 'Queue', 'Trees', 'Graphs', 'Recursion', 'Backtracking', 'DP', 'Greedy', 'Heap'
    )
  ),
  difficulty text NOT NULL DEFAULT 'Easy' CHECK (difficulty IN ('Easy', 'Medium', 'Hard')),
  status text NOT NULL DEFAULT 'Not Started' CHECK (status IN ('Not Started', 'Attempted', 'Solved', 'Needs Revision')),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 500),
  date_solved date,
  revisit_date date,
  time_taken integer NOT NULL DEFAULT 0 CHECK (time_taken BETWEEN 0 AND 600),
  solution_link text NOT NULL DEFAULT '' CHECK (solution_link = '' OR solution_link ~* '^https?://'),
  video_link text NOT NULL DEFAULT '' CHECK (video_link = '' OR video_link ~* '^https?://'),
  key_insight text NOT NULL DEFAULT '' CHECK (char_length(key_insight) <= 2000),
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

-- 7. Application Tracker
CREATE TABLE IF NOT EXISTS public.applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  company text NOT NULL CHECK (char_length(company) BETWEEN 1 AND 160),
  role text NOT NULL DEFAULT '' CHECK (char_length(role) <= 160),
  location text NOT NULL DEFAULT '' CHECK (char_length(location) <= 160),
  source text NOT NULL DEFAULT 'LinkedIn' CHECK (source IN ('LinkedIn', 'Wellfound', 'Internshala', 'Referral', 'Company Site', 'Other')),
  date_applied date NOT NULL DEFAULT CURRENT_DATE,
  status text NOT NULL DEFAULT 'Applied' CHECK (status IN ('Applied', 'OA Scheduled', 'Interview', 'Offer', 'Rejected', 'Ghosted')),
  next_follow_up date,
  job_link text NOT NULL DEFAULT '' CHECK (job_link = '' OR job_link ~* '^https?://'),
  resume_version text NOT NULL DEFAULT '' CHECK (char_length(resume_version) <= 120),
  contact_person text NOT NULL DEFAULT '' CHECK (char_length(contact_person) <= 160),
  notes text NOT NULL DEFAULT '' CHECK (char_length(notes) <= 4000),
  reminder_date date,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

-- 8. CS Fundamentals Tracker
CREATE TABLE IF NOT EXISTS public.cs_topics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  topic text NOT NULL CHECK (char_length(topic) BETWEEN 1 AND 200),
  subject text NOT NULL DEFAULT 'DBMS' CHECK (subject IN ('DBMS', 'Operating Systems', 'Computer Networks', 'OOP', 'System Design')),
  status text NOT NULL DEFAULT 'Not Started' CHECK (status IN ('Not Started', 'Learning', 'Revised', 'Confident')),
  confidence text NOT NULL DEFAULT 'Low' CHECK (confidence IN ('Low', 'Medium', 'High')),
  resource_link text NOT NULL DEFAULT '' CHECK (resource_link = '' OR resource_link ~* '^https?://'),
  video_link text NOT NULL DEFAULT '' CHECK (video_link = '' OR video_link ~* '^https?://'),
  last_revised date,
  next_revision date,
  notes text NOT NULL DEFAULT '' CHECK (char_length(notes) <= 4000),
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

-- 9. Mock Interview Tracker
CREATE TABLE IF NOT EXISTS public.mock_interviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  mock_name text NOT NULL CHECK (char_length(mock_name) BETWEEN 1 AND 200),
  mock_date date NOT NULL DEFAULT CURRENT_DATE,
  type text NOT NULL DEFAULT 'DSA' CHECK (type IN ('DSA', 'System Design', 'Behavioral', 'Full Loop')),
  platform text NOT NULL DEFAULT '' CHECK (char_length(platform) <= 120),
  interviewer text NOT NULL DEFAULT '' CHECK (char_length(interviewer) <= 120),
  problems_asked text NOT NULL DEFAULT '' CHECK (char_length(problems_asked) <= 2000),
  feedback text NOT NULL DEFAULT '' CHECK (char_length(feedback) <= 4000),
  weak_areas text[] NOT NULL DEFAULT '{}',
  action_items text NOT NULL DEFAULT '' CHECK (char_length(action_items) <= 2000),
  status text NOT NULL DEFAULT 'Scheduled' CHECK (status IN ('Scheduled', 'Completed', 'Cancelled')),
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

-- 10. Video Library
CREATE TABLE IF NOT EXISTS public.video_library (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  video_title text NOT NULL CHECK (char_length(video_title) BETWEEN 1 AND 220),
  topic text NOT NULL DEFAULT '' CHECK (char_length(topic) <= 160),
  related_session_id uuid REFERENCES public.study_sessions(id) ON DELETE SET NULL,
  related_dsa_id uuid REFERENCES public.dsa_problems(id) ON DELETE SET NULL,
  related_cs_id uuid REFERENCES public.cs_topics(id) ON DELETE SET NULL,
  video_url text NOT NULL DEFAULT '' CHECK (video_url = '' OR video_url ~* '^https?://'),
  channel text NOT NULL DEFAULT '' CHECK (char_length(channel) <= 120),
  duration integer NOT NULL DEFAULT 0 CHECK (duration BETWEEN 0 AND 1440),
  watched boolean NOT NULL DEFAULT false,
  date_watched date,
  key_takeaways text NOT NULL DEFAULT '' CHECK (char_length(key_takeaways) <= 4000),
  timestamp_notes text NOT NULL DEFAULT '' CHECK (char_length(timestamp_notes) <= 4000),
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

-- 11. Weekly Reviews
CREATE TABLE IF NOT EXISTS public.weekly_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  week_start date NOT NULL,
  problems_solved boolean NOT NULL DEFAULT false,
  topics_revised boolean NOT NULL DEFAULT false,
  project_progress boolean NOT NULL DEFAULT false,
  applications_sent boolean NOT NULL DEFAULT false,
  mock_interviews_done boolean NOT NULL DEFAULT false,
  weak_areas_revisit boolean NOT NULL DEFAULT false,
  weekly_goal_1 boolean NOT NULL DEFAULT false,
  weekly_goal_2 boolean NOT NULL DEFAULT false,
  weekly_goal_3 boolean NOT NULL DEFAULT false,
  sunday_notes text NOT NULL DEFAULT '' CHECK (char_length(sunday_notes) <= 4000),
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (user_id, week_start)
);

-- 12. Login History & Security Audit Log (immutable insert/read per user)
CREATE TABLE IF NOT EXISTS public.login_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  auth_method text NOT NULL CHECK (auth_method IN ('email_password', 'signup', 'magic_link', 'oauth_google', 'oauth_github')),
  status text NOT NULL DEFAULT 'success' CHECK (status IN ('success', 'failed', 'logout')),
  user_agent text NOT NULL DEFAULT '' CHECK (char_length(user_agent) <= 400),
  logged_in_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.security_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  event_type text NOT NULL CHECK (char_length(event_type) BETWEEN 1 AND 80),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

-- 13. Mobile Notification Preferences & Push Queue
CREATE TABLE IF NOT EXISTS public.notification_settings (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  session_reminders_enabled boolean NOT NULL DEFAULT true,
  daily_target_enabled boolean NOT NULL DEFAULT true,
  daily_target_time text NOT NULL DEFAULT '20:00' CHECK (daily_target_time ~ '^\d{2}:\d{2}$'),
  app_followup_enabled boolean NOT NULL DEFAULT true,
  ntfy_topic text NOT NULL DEFAULT '' CHECK (ntfy_topic = '' OR ntfy_topic ~ '^[a-zA-Z0-9_-]{6,80}$'),
  push_subscription jsonb,
  timezone text NOT NULL DEFAULT 'Asia/Kolkata' CHECK (char_length(timezone) <= 64),
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE TABLE IF NOT EXISTS public.notification_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('session_15m', 'daily_target', 'app_followup', 'focus_complete')),
  dedupe_key text NOT NULL CHECK (char_length(dedupe_key) BETWEEN 1 AND 160),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 200),
  body text NOT NULL DEFAULT '' CHECK (char_length(body) <= 1000),
  channel text NOT NULL DEFAULT 'ntfy' CHECK (channel IN ('pwa', 'ntfy', 'ics')),
  sent_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (user_id, dedupe_key)
);

-- 14. Performance Indexes for RLS & Dashboard Filters
CREATE INDEX IF NOT EXISTS idx_monthly_plans_user_num ON public.monthly_plans(user_id, month_number);
CREATE INDEX IF NOT EXISTS idx_study_sessions_user_date ON public.study_sessions(user_id, session_date, start_time);
CREATE INDEX IF NOT EXISTS idx_study_sessions_user_reminder ON public.study_sessions(user_id, reminder_at) WHERE status <> 'Done';
CREATE INDEX IF NOT EXISTS idx_dsa_problems_user_status ON public.dsa_problems(user_id, status, difficulty, topic);
CREATE INDEX IF NOT EXISTS idx_projects_user_status ON public.projects(user_id, status);
CREATE INDEX IF NOT EXISTS idx_applications_user_status ON public.applications(user_id, status, next_follow_up);
CREATE INDEX IF NOT EXISTS idx_cs_topics_user_subject ON public.cs_topics(user_id, subject);
CREATE INDEX IF NOT EXISTS idx_mock_interviews_user_date ON public.mock_interviews(user_id, mock_date);
CREATE INDEX IF NOT EXISTS idx_video_library_user_watched ON public.video_library(user_id, watched);
CREATE INDEX IF NOT EXISTS idx_login_history_user_time ON public.login_history(user_id, logged_in_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_user_created ON public.security_audit_logs(user_id, created_at DESC);

-- 14. Updated_at triggers
DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'roadmap_profiles', 'monthly_plans', 'projects', 'study_sessions',
    'dsa_problems', 'applications', 'cs_topics', 'mock_interviews',
    'video_library', 'weekly_reviews'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();',
      tbl, tbl
    );
  END LOOP;
END $$;

-- 15. Lock Down Permissions & Enforce Strict Row-Level Security (RLS)
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, PUBLIC;

DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'roadmap_profiles', 'monthly_plans', 'projects', 'study_sessions',
    'dsa_problems', 'applications', 'cs_topics', 'mock_interviews',
    'video_library', 'weekly_reviews'
  ]
  LOOP
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO authenticated;', tbl);
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl);
    EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY;', tbl);

    EXECUTE format('DROP POLICY IF EXISTS "%I_select_own" ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY "%I_select_own" ON public.%I FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);',
      tbl, tbl
    );

    EXECUTE format('DROP POLICY IF EXISTS "%I_insert_own" ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY "%I_insert_own" ON public.%I FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);',
      tbl, tbl
    );

    EXECUTE format('DROP POLICY IF EXISTS "%I_update_own" ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY "%I_update_own" ON public.%I FOR UPDATE TO authenticated USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);',
      tbl, tbl
    );

    EXECUTE format('DROP POLICY IF EXISTS "%I_delete_own" ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY "%I_delete_own" ON public.%I FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);',
      tbl, tbl
    );
  END LOOP;
END $$;

-- Notification settings (user owns their mobile alert preferences)
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notification_settings TO authenticated;
ALTER TABLE public.notification_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_settings FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "notification_settings_own" ON public.notification_settings;
CREATE POLICY "notification_settings_own"
  ON public.notification_settings FOR ALL TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

-- Notification delivery log (deduped per user)
GRANT SELECT, INSERT ON public.notification_logs TO authenticated;
ALTER TABLE public.notification_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_logs FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "notification_logs_select_own" ON public.notification_logs;
CREATE POLICY "notification_logs_select_own"
  ON public.notification_logs FOR SELECT TO authenticated
  USING ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "notification_logs_insert_own" ON public.notification_logs;
CREATE POLICY "notification_logs_insert_own"
  ON public.notification_logs FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

-- Login history & Security audit logs: authenticated users can only INSERT & SELECT their own logs (never UPDATE or DELETE)
GRANT SELECT, INSERT ON public.login_history TO authenticated;
ALTER TABLE public.login_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.login_history FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "login_history_select_own" ON public.login_history;
CREATE POLICY "login_history_select_own"
  ON public.login_history FOR SELECT TO authenticated
  USING ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "login_history_insert_own" ON public.login_history;
CREATE POLICY "login_history_insert_own"
  ON public.login_history FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

GRANT SELECT, INSERT ON public.security_audit_logs TO authenticated;
ALTER TABLE public.security_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.security_audit_logs FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "security_audit_logs_select_own" ON public.security_audit_logs;
CREATE POLICY "security_audit_logs_select_own"
  ON public.security_audit_logs FOR SELECT TO authenticated
  USING ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "security_audit_logs_insert_own" ON public.security_audit_logs;
CREATE POLICY "security_audit_logs_insert_own"
  ON public.security_audit_logs FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

-- 16. Helper RPC: Record User Login & Increment Login Counter
CREATE OR REPLACE FUNCTION public.record_user_login(
  p_auth_method text DEFAULT 'email_password',
  p_user_agent text DEFAULT ''
)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  UPDATE public.roadmap_profiles
     SET login_count = login_count + 1,
         last_login_at = timezone('utc', now())
   WHERE user_id = v_uid;

  INSERT INTO public.login_history (user_id, auth_method, status, user_agent)
  VALUES (v_uid, p_auth_method, 'success', left(COALESCE(p_user_agent, ''), 400));

  INSERT INTO public.security_audit_logs (user_id, event_type, metadata)
  VALUES (v_uid, 'user_login', jsonb_build_object('method', p_auth_method));
END;
$$;

REVOKE ALL ON FUNCTION public.record_user_login(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_user_login(text, text) TO authenticated;

-- 17. Helper RPC: Live Roadmap Summary (SECURITY INVOKER respects caller RLS)
CREATE OR REPLACE FUNCTION public.get_roadmap_summary()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
  SELECT jsonb_build_object(
    'days_until_aug_31_2027', GREATEST(0, DATE '2027-08-31' - CURRENT_DATE),
    'total_sessions', (SELECT count(*) FROM public.study_sessions),
    'done_sessions', (SELECT count(*) FROM public.study_sessions WHERE status = 'Done'),
    'solved_dsa', (SELECT count(*) FROM public.dsa_problems WHERE status = 'Solved'),
    'easy_solved', (SELECT count(*) FROM public.dsa_problems WHERE status = 'Solved' AND difficulty = 'Easy'),
    'medium_solved', (SELECT count(*) FROM public.dsa_problems WHERE status = 'Solved' AND difficulty = 'Medium'),
    'hard_solved', (SELECT count(*) FROM public.dsa_problems WHERE status = 'Solved' AND difficulty = 'Hard'),
    'active_projects', (SELECT count(*) FROM public.projects WHERE status IN ('Idea', 'In Progress')),
    'applications_count', (SELECT count(*) FROM public.applications)
  );
$$;

REVOKE ALL ON FUNCTION public.get_roadmap_summary() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_roadmap_summary() TO authenticated;

COMMIT;
