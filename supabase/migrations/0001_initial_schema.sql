-- ============================================================================
-- ClassPulse — Migration 0001: Core Schema & Strategic Indexes
-- Target: Supabase PostgreSQL 15+
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. GIÁO VIÊN & DANH SÁCH LỚP (PROFILES & ROSTERS)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT 'Giáo viên',
  avatar_url TEXT,
  plan_tier TEXT NOT NULL DEFAULT 'free' CHECK (plan_tier IN ('free', 'pro', 'school')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.rosters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_rosters_teacher ON public.rosters(teacher_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.roster_students (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  roster_id UUID NOT NULL REFERENCES public.rosters(id) ON DELETE CASCADE,
  student_name TEXT NOT NULL,
  student_code TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX IF NOT EXISTS idx_roster_students_roster ON public.roster_students(roster_id);

CREATE TABLE IF NOT EXISTS public.grouping_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  roster_id UUID REFERENCES public.rosters(id) ON DELETE CASCADE,
  room_id UUID,
  teacher_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  groups_payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_grouping_history_roster ON public.grouping_history(roster_id, created_at DESC);

-- 2. PHÒNG HỌC & HỌC SINH THAM GIA (ROOMS & PARTICIPANTS)
CREATE TABLE IF NOT EXISTS public.rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  pin_code CHAR(6) NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'ended')),
  active_activity_id UUID,
  settings JSONB NOT NULL DEFAULT '{
    "profanity_filter": true,
    "qa_moderation": false,
    "allow_late_join": true,
    "max_participants": 300
  }'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ended_at TIMESTAMPTZ
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_rooms_active_pin
  ON public.rooms(pin_code)
  WHERE status IN ('active', 'paused');
CREATE INDEX IF NOT EXISTS idx_rooms_teacher ON public.rooms(teacher_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.room_participants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  auth_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL CHECK (char_length(display_name) BETWEEN 1 AND 30),
  avatar_seed TEXT NOT NULL DEFAULT 'pulse',
  total_score INT NOT NULL DEFAULT 0,
  is_kicked BOOLEAN NOT NULL DEFAULT false,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (room_id, auth_user_id)
);

CREATE INDEX IF NOT EXISTS idx_participants_auth_lookup
  ON public.room_participants(auth_user_id, room_id)
  WHERE is_kicked = false;

CREATE INDEX IF NOT EXISTS idx_participants_leaderboard
  ON public.room_participants(room_id, total_score DESC, joined_at ASC)
  WHERE is_kicked = false;

-- 3. HOẠT ĐỘNG TƯƠNG TÁC ĐA HÌNH (ACTIVITIES)
CREATE TABLE IF NOT EXISTS public.activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN (
    'word_cloud', 'lucky_wheel', 'live_quiz', 'sticky_notes',
    'live_qa', 'pulse_check', 'slider_ranking', 'buzzer', 'group_maker'
  )),
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'open', 'locked', 'finished')),
  config JSONB NOT NULL DEFAULT '{}'::jsonb,
  runtime_state JSONB NOT NULL DEFAULT '{}'::jsonb,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_activities_room ON public.activities(room_id, sort_order);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fk_rooms_active_activity'
  ) THEN
    ALTER TABLE public.rooms
      ADD CONSTRAINT fk_rooms_active_activity
      FOREIGN KEY (active_activity_id) REFERENCES public.activities(id) ON DELETE SET NULL;
  END IF;
END $$;

-- 4. LIVE QUIZ (TÁCH ĐÁP ÁN BẢO MẬT)
CREATE TABLE IF NOT EXISTS public.quiz_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  activity_id UUID NOT NULL REFERENCES public.activities(id) ON DELETE CASCADE,
  question_order INT NOT NULL,
  prompt TEXT NOT NULL,
  media_url TEXT,
  options JSONB NOT NULL,
  time_limit_sec INT NOT NULL DEFAULT 20 CHECK (time_limit_sec BETWEEN 5 AND 180),
  base_points INT NOT NULL DEFAULT 1000,
  is_revealed BOOLEAN NOT NULL DEFAULT false,
  revealed_correct_option_id TEXT
);
CREATE INDEX IF NOT EXISTS idx_quiz_questions_activity ON public.quiz_questions(activity_id, question_order);

CREATE TABLE IF NOT EXISTS public.quiz_question_secrets (
  question_id UUID PRIMARY KEY REFERENCES public.quiz_questions(id) ON DELETE CASCADE,
  correct_option_id TEXT NOT NULL,
  explanation TEXT
);

-- 5. PHẢN HỒI HOẠT ĐỘNG (WORD CLOUD, QUIZ, SLIDER/RANKING)
CREATE TABLE IF NOT EXISTS public.activity_responses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  activity_id UUID NOT NULL REFERENCES public.activities(id) ON DELETE CASCADE,
  question_id UUID REFERENCES public.quiz_questions(id) ON DELETE CASCADE,
  participant_id UUID NOT NULL REFERENCES public.room_participants(id) ON DELETE CASCADE,
  client_request_id UUID NOT NULL,
  payload JSONB NOT NULL,
  is_correct BOOLEAN,
  response_time_ms INT,
  score_awarded INT NOT NULL DEFAULT 0,
  is_hidden BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (participant_id, client_request_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_quiz_one_answer_per_student
  ON public.activity_responses(question_id, participant_id)
  WHERE question_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_responses_activity_time
  ON public.activity_responses(activity_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_responses_rate_limit
  ON public.activity_responses(participant_id, activity_id, created_at DESC);

-- 6. STICKY NOTES, LIVE Q&A, VOTING (PHASE 2 READY)
CREATE TABLE IF NOT EXISTS public.sticky_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  activity_id UUID NOT NULL REFERENCES public.activities(id) ON DELETE CASCADE,
  participant_id UUID NOT NULL REFERENCES public.room_participants(id) ON DELETE CASCADE,
  content TEXT NOT NULL CHECK (char_length(content) BETWEEN 1 AND 280),
  color TEXT NOT NULL DEFAULT '#FEF08A',
  cluster_label TEXT,
  pos_x REAL NOT NULL DEFAULT 0,
  pos_y REAL NOT NULL DEFAULT 0,
  votes_count INT NOT NULL DEFAULT 0,
  is_hidden BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_sticky_notes_activity ON public.sticky_notes(activity_id, is_hidden, created_at DESC);

CREATE TABLE IF NOT EXISTS public.qa_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  activity_id UUID NOT NULL REFERENCES public.activities(id) ON DELETE CASCADE,
  participant_id UUID NOT NULL REFERENCES public.room_participants(id) ON DELETE CASCADE,
  content TEXT NOT NULL CHECK (char_length(content) BETWEEN 2 AND 400),
  is_anonymous BOOLEAN NOT NULL DEFAULT true,
  status TEXT NOT NULL DEFAULT 'approved' CHECK (status IN ('pending', 'approved', 'answered', 'rejected')),
  is_pinned BOOLEAN NOT NULL DEFAULT false,
  upvotes_count INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_qa_ranking
  ON public.qa_questions(activity_id, status, is_pinned DESC, upvotes_count DESC, created_at ASC);

CREATE TABLE IF NOT EXISTS public.item_votes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  participant_id UUID NOT NULL REFERENCES public.room_participants(id) ON DELETE CASCADE,
  target_type TEXT NOT NULL CHECK (target_type IN ('sticky_note', 'qa_question')),
  target_id UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (participant_id, target_type, target_id)
);

-- 7. BUZZER ANTI-CHEAT (PHASE 2 READY)
CREATE TABLE IF NOT EXISTS public.buzzer_rounds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  activity_id UUID NOT NULL REFERENCES public.activities(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'locked', 'reset')),
  unlocked_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  winner_participant_id UUID REFERENCES public.room_participants(id)
);

CREATE TABLE IF NOT EXISTS public.buzzer_presses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  round_id UUID NOT NULL REFERENCES public.buzzer_rounds(id) ON DELETE CASCADE,
  participant_id UUID NOT NULL REFERENCES public.room_participants(id) ON DELETE CASCADE,
  server_received_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  delta_ms INT NOT NULL,
  rank_order INT,
  UNIQUE (round_id, participant_id)
);
CREATE INDEX IF NOT EXISTS idx_buzzer_presses_order ON public.buzzer_presses(round_id, server_received_at ASC);

-- Tự động tạo profile cho giáo viên khi đăng ký (bỏ qua user anonymous)
CREATE OR REPLACE FUNCTION public.handle_new_teacher_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF COALESCE(NEW.is_anonymous, false) = false THEN
    INSERT INTO public.profiles (id, full_name, avatar_url)
    VALUES (
      NEW.id,
      COALESCE(NEW.raw_user_meta_data ->> 'full_name', split_part(COALESCE(NEW.email, 'Giáo viên'), '@', 1)),
      NEW.raw_user_meta_data ->> 'avatar_url'
    )
    ON CONFLICT (id) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_teacher_user();

-- Backfill profile cho các tài khoản Google đã đăng nhập trước khi chạy migration
INSERT INTO public.profiles (id, full_name, avatar_url)
SELECT
  id,
  COALESCE(raw_user_meta_data ->> 'full_name', split_part(COALESCE(email, 'Giáo viên'), '@', 1)),
  raw_user_meta_data ->> 'avatar_url'
FROM auth.users
WHERE COALESCE(is_anonymous, false) = false
ON CONFLICT (id) DO NOTHING;

-- Bật Supabase Realtime cho các bảng cần Postgres Changes (chỉ Projector subscribe)
ALTER PUBLICATION supabase_realtime ADD TABLE
  public.activity_responses,
  public.sticky_notes,
  public.qa_questions,
  public.buzzer_presses;
