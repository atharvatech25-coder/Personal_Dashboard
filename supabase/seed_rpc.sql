-- ============================================================================
-- Optional RPC: seed_default_roadmap()
-- Populates the 8-Month Roadmap (Jan–Aug 2027), Week-1 Jan 2027 sessions,
-- 2 portfolio projects, and 5 CS Fundamentals topics for the signed-in user.
-- SECURITY INVOKER ensures all inserts run under the caller's auth.uid() & RLS.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.seed_default_roadmap()
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_jan_id uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  INSERT INTO public.monthly_plans (user_id, month_name, month_number, main_dsa_focus, language_focus, dsa_target, project_milestone, career_milestone, status, notes)
  VALUES
    (v_uid, 'January 2027', 1, 'Java fundamentals, complexity, arrays, strings', ARRAY['Java'], 45, 'Setup GitHub profile, README & local Java dev environment', 'Setup GitHub and LinkedIn', 'In Progress', 'Build daily consistency.'),
    (v_uid, 'February 2027', 2, 'Hashing, two pointers, sliding window', ARRAY['Java','SQL'], 60, 'Practice SQL schemas & Java Collections utilities', 'Start applying to startups', 'Not Started', 'Master HashMap/HashSet and SQL basics.'),
    (v_uid, 'March 2027', 3, 'Binary search, linked lists, stacks, queues', ARRAY['Java','SQL'], 55, 'Start Project 1 (Full-Stack Task Manager)', 'SQL joins & DBMS prep + continue startup applications', 'Not Started', 'Binary search on answers and DBMS ACID.'),
    (v_uid, 'April 2027', 4, 'Trees, recursion, graphs', ARRAY['Java','Python'], 50, 'Deploy Project 1 (live demo + GitHub README + walkthrough)', 'Add Project 1 to resume & apply broadly', 'Not Started', 'BFS/DFS and Python + Pandas basics.'),
    (v_uid, 'May 2027', 5, 'Graphs, greedy, heaps', ARRAY['Java','JavaScript','Python'], 50, 'Start Project 2 (Python FastAPI + ML / Data Dashboard)', 'Weekly mock interviews & referral outreach', 'Not Started', 'Shortest paths, heaps, and async JS.'),
    (v_uid, 'June 2027', 6, 'Dynamic programming', ARRAY['Java','React','JavaScript'], 45, 'Build Project 2 frontend (React + TypeScript)', 'Refresh resume with both deployed projects', 'Not Started', '1D/2D DP and React + TypeScript.'),
    (v_uid, 'July 2027', 7, 'Mixed timed practice', ARRAY['Java','Python','React','SQL'], 40, 'Deploy Project 2 & record video walkthrough', 'Deploy Project 2 and send 100+ applications', 'Not Started', 'Spring Boot + FastAPI and timed OA sets.'),
    (v_uid, 'August 2027', 8, 'Revision and mock interviews only', ARRAY['Java','Python','JavaScript','React','SQL'], 30, 'Polish live demos & architecture talking points', 'Attend interviews and convert offers', 'Not Started', 'Revision only, behavioral STAR stories, and mocks.')
  ON CONFLICT (user_id, month_number) DO NOTHING;

  SELECT id INTO v_jan_id FROM public.monthly_plans WHERE user_id = v_uid AND month_number = 1;

  IF NOT EXISTS (SELECT 1 FROM public.study_sessions WHERE user_id = v_uid) THEN
    INSERT INTO public.study_sessions (user_id, month_id, session_name, session_date, start_time, duration, session_type, topic, priority, reminder_at)
    VALUES
      (v_uid, v_jan_id, 'Java syntax and setup', DATE '2027-01-04', '18:00', '2 hr', 'Java', 'Java Fundamentals', 'High', TIMESTAMPTZ '2027-01-04 17:45:00+05:30'),
      (v_uid, v_jan_id, 'Time complexity basics', DATE '2027-01-05', '18:00', '1.5 hr', 'DSA', 'Complexity Analysis', 'High', TIMESTAMPTZ '2027-01-05 17:45:00+05:30'),
      (v_uid, v_jan_id, 'Arrays easy problems', DATE '2027-01-06', '18:00', '2 hr', 'DSA', 'Arrays', 'High', TIMESTAMPTZ '2027-01-06 17:45:00+05:30'),
      (v_uid, v_jan_id, 'Strings easy problems', DATE '2027-01-07', '18:00', '2 hr', 'DSA', 'Strings', 'High', TIMESTAMPTZ '2027-01-07 17:45:00+05:30'),
      (v_uid, v_jan_id, 'GitHub and LinkedIn setup', DATE '2027-01-08', '18:00', '1 hr', 'Application', 'Career Setup', 'Medium', TIMESTAMPTZ '2027-01-08 17:45:00+05:30'),
      (v_uid, v_jan_id, 'Weekly revision', DATE '2027-01-09', '10:00', '1.5 hr', 'Revision', 'Week 1 Revision', 'High', TIMESTAMPTZ '2027-01-09 09:45:00+05:30');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.projects WHERE user_id = v_uid) THEN
    INSERT INTO public.projects (user_id, project_name, stack, description, status, percent_complete, start_date, deadline)
    VALUES
      (v_uid, 'Full-Stack Task Manager', ARRAY['Java','Spring Boot','React','PostgreSQL','SQL'], 'Full-stack task manager with JWT auth, Kanban boards, and PostgreSQL persistence.', 'Idea', 0, DATE '2027-03-01', DATE '2027-04-30'),
      (v_uid, 'AI & Data Analytics Dashboard', ARRAY['Python','FastAPI','React','TypeScript','SQL'], 'FastAPI + Pandas backend with ML forecasting endpoint and React + TypeScript dashboard.', 'Idea', 0, DATE '2027-05-01', DATE '2027-07-15');
  END IF;

  INSERT INTO public.security_audit_logs (user_id, event_type, metadata)
  VALUES (v_uid, 'seed_default_roadmap', jsonb_build_object('seeded_at', timezone('utc', now())));
END;
$$;

REVOKE ALL ON FUNCTION public.seed_default_roadmap() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.seed_default_roadmap() TO authenticated;
