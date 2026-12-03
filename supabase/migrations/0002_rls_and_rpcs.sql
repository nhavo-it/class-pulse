-- ============================================================================
-- ClassPulse — Migration 0002: Row Level Security (RLS) & Authoritative RPCs
-- ============================================================================

-- Bật RLS trên toàn bộ bảng nghiệp vụ
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rosters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roster_students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.grouping_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.room_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_question_secrets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sticky_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qa_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.item_votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.buzzer_rounds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.buzzer_presses ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- HELPER FUNCTIONS (STABLE + SECURITY DEFINER -> O(1) index seek)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.is_room_host(p_room_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.rooms
    WHERE id = p_room_id AND teacher_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.is_active_participant(p_room_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.room_participants
    WHERE room_id = p_room_id
      AND auth_user_id = auth.uid()
      AND is_kicked = false
  );
$$;

-- ============================================================================
-- RLS POLICIES
-- ============================================================================

-- Profiles & Rosters (chỉ chủ tài khoản)
CREATE POLICY "profiles_own" ON public.profiles
  FOR ALL USING (id = auth.uid()) WITH CHECK (id = auth.uid());

CREATE POLICY "rosters_own" ON public.rosters
  FOR ALL USING (teacher_id = auth.uid()) WITH CHECK (teacher_id = auth.uid());

CREATE POLICY "roster_students_own" ON public.roster_students
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.rosters r WHERE r.id = roster_students.roster_id AND r.teacher_id = auth.uid())
  );

CREATE POLICY "grouping_history_own" ON public.grouping_history
  FOR ALL USING (teacher_id = auth.uid()) WITH CHECK (teacher_id = auth.uid());

-- Rooms
CREATE POLICY "rooms_select_host_or_member" ON public.rooms
  FOR SELECT USING (teacher_id = auth.uid() OR public.is_active_participant(id));

CREATE POLICY "rooms_host_manage" ON public.rooms
  FOR ALL USING (teacher_id = auth.uid()) WITH CHECK (teacher_id = auth.uid());

-- Room Participants
CREATE POLICY "participants_select_own_or_host" ON public.room_participants
  FOR SELECT USING (auth_user_id = auth.uid() OR public.is_room_host(room_id));

CREATE POLICY "participants_host_manage" ON public.room_participants
  FOR ALL USING (public.is_room_host(room_id)) WITH CHECK (public.is_room_host(room_id));

-- Activities
CREATE POLICY "activities_select_member_or_host" ON public.activities
  FOR SELECT USING (public.is_room_host(room_id) OR public.is_active_participant(room_id));

CREATE POLICY "activities_host_manage" ON public.activities
  FOR ALL USING (public.is_room_host(room_id)) WITH CHECK (public.is_room_host(room_id));

-- Quiz Questions (công khai đề bài cho thành viên trong phòng; đáp án nằm bảng secrets)
CREATE POLICY "quiz_questions_select_member_or_host" ON public.quiz_questions
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.activities a
      WHERE a.id = quiz_questions.activity_id
        AND (public.is_room_host(a.room_id) OR public.is_active_participant(a.room_id))
    )
  );

CREATE POLICY "quiz_questions_host_manage" ON public.quiz_questions
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.activities a
      WHERE a.id = quiz_questions.activity_id AND public.is_room_host(a.room_id)
    )
  );

-- Quiz Secrets: CHỈ GIÁO VIÊN ĐƯỢC ĐỌC/GHI
CREATE POLICY "quiz_secrets_host_only" ON public.quiz_question_secrets
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.quiz_questions q
      JOIN public.activities a ON a.id = q.activity_id
      WHERE q.id = quiz_question_secrets.question_id AND public.is_room_host(a.room_id)
    )
  );

-- Activity Responses
CREATE POLICY "responses_host_full" ON public.activity_responses
  FOR ALL USING (public.is_room_host(room_id)) WITH CHECK (public.is_room_host(room_id));

CREATE POLICY "responses_student_select_own" ON public.activity_responses
  FOR SELECT USING (
    participant_id IN (
      SELECT id FROM public.room_participants
      WHERE room_id = activity_responses.room_id AND auth_user_id = auth.uid()
    )
  );

-- Sticky Notes
CREATE POLICY "sticky_notes_host_full" ON public.sticky_notes
  FOR ALL USING (public.is_room_host(room_id)) WITH CHECK (public.is_room_host(room_id));

CREATE POLICY "sticky_notes_student_select" ON public.sticky_notes
  FOR SELECT USING (public.is_active_participant(room_id) AND is_hidden = false);

-- Q&A Questions
CREATE POLICY "qa_host_full" ON public.qa_questions
  FOR ALL USING (public.is_room_host(room_id)) WITH CHECK (public.is_room_host(room_id));

CREATE POLICY "qa_student_select_moderated" ON public.qa_questions
  FOR SELECT USING (
    public.is_active_participant(room_id)
    AND (
      status IN ('approved', 'answered')
      OR participant_id IN (
        SELECT id FROM public.room_participants
        WHERE room_id = qa_questions.room_id AND auth_user_id = auth.uid()
      )
    )
  );

-- Item Votes
CREATE POLICY "votes_host_select" ON public.item_votes
  FOR SELECT USING (public.is_room_host(room_id));

CREATE POLICY "votes_student_own" ON public.item_votes
  FOR ALL USING (
    participant_id IN (
      SELECT id FROM public.room_participants
      WHERE room_id = item_votes.room_id AND auth_user_id = auth.uid()
    )
  );

-- Buzzer
CREATE POLICY "buzzer_rounds_member_select" ON public.buzzer_rounds
  FOR SELECT USING (public.is_room_host(room_id) OR public.is_active_participant(room_id));

CREATE POLICY "buzzer_rounds_host_manage" ON public.buzzer_rounds
  FOR ALL USING (public.is_room_host(room_id));

CREATE POLICY "buzzer_presses_host_select" ON public.buzzer_presses
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.buzzer_rounds br
      WHERE br.id = buzzer_presses.round_id AND public.is_room_host(br.room_id)
    )
  );

-- ============================================================================
-- AUTHORITATIVE RPC FUNCTIONS (ANTI-CHEAT + RATE LIMITING)
-- ============================================================================

-- 1. Tham gia phòng bằng mã PIN 6 số (dùng với Supabase Anonymous Auth)
CREATE OR REPLACE FUNCTION public.join_room_by_pin(
  p_pin_code TEXT,
  p_display_name TEXT,
  p_avatar_seed TEXT DEFAULT 'pulse'
)
RETURNS TABLE (
  room_id UUID,
  room_title TEXT,
  participant_id UUID,
  display_name TEXT
)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_room public.rooms%ROWTYPE;
  v_clean_name TEXT;
  v_participant_id UUID;
  v_count INT;
  v_max INT;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'UNAUTHORIZED: Cần khởi tạo phiên ẩn danh trước khi vào phòng.';
  END IF;

  v_clean_name := btrim(regexp_replace(p_display_name, '\s+', ' ', 'g'));
  IF char_length(v_clean_name) < 1 OR char_length(v_clean_name) > 30 THEN
    RAISE EXCEPTION 'INVALID_NAME: Tên hiển thị phải từ 1 đến 30 ký tự.';
  END IF;

  SELECT * INTO v_room
  FROM public.rooms
  WHERE pin_code = p_pin_code AND status = 'active'
  LIMIT 1;

  IF v_room.id IS NULL THEN
    RAISE EXCEPTION 'ROOM_NOT_FOUND: Mã PIN không tồn tại hoặc lớp học đã kết thúc.';
  END IF;

  -- Nếu học sinh đã vào phòng trước đó -> cập nhật tên hoặc trả lại session cũ
  SELECT id INTO v_participant_id
  FROM public.room_participants
  WHERE room_participants.room_id = v_room.id AND auth_user_id = auth.uid();

  IF v_participant_id IS NOT NULL THEN
    IF EXISTS (SELECT 1 FROM public.room_participants WHERE id = v_participant_id AND is_kicked = true) THEN
      RAISE EXCEPTION 'PARTICIPANT_KICKED: Bạn đã bị mời khỏi phòng học này.';
    END IF;

    UPDATE public.room_participants
    SET display_name = v_clean_name
    WHERE id = v_participant_id;

    RETURN QUERY SELECT v_room.id, v_room.title, v_participant_id, v_clean_name;
    RETURN;
  END IF;

  -- Kiểm tra sĩ số tối đa
  v_max := COALESCE((v_room.settings ->> 'max_participants')::INT, 300);
  SELECT count(*) INTO v_count
  FROM public.room_participants
  WHERE room_participants.room_id = v_room.id AND is_kicked = false;

  IF v_count >= v_max THEN
    RAISE EXCEPTION 'ROOM_FULL: Phòng học đã đạt giới hạn sĩ số (%).', v_max;
  END IF;

  INSERT INTO public.room_participants (room_id, auth_user_id, display_name, avatar_seed)
  VALUES (v_room.id, auth.uid(), v_clean_name, COALESCE(NULLIF(p_avatar_seed, ''), 'pulse'))
  RETURNING id INTO v_participant_id;

  RETURN QUERY SELECT v_room.id, v_room.title, v_participant_id, v_clean_name;
END;
$$;

-- 2. Gửi từ khóa Word Cloud (có Rate Limit trên DB + Idempotency)
CREATE OR REPLACE FUNCTION public.submit_word_cloud_entry(
  p_room_id UUID,
  p_activity_id UUID,
  p_word TEXT,
  p_client_request_id UUID
)
RETURNS UUID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_participant_id UUID;
  v_clean_word TEXT;
  v_recent_count INT;
  v_inserted_id UUID;
BEGIN
  SELECT id INTO v_participant_id
  FROM public.room_participants
  WHERE room_id = p_room_id AND auth_user_id = auth.uid() AND is_kicked = false;

  IF v_participant_id IS NULL THEN
    RAISE EXCEPTION 'NOT_A_PARTICIPANT: Bạn không có quyền gửi dữ liệu vào phòng này.';
  END IF;

  v_clean_word := btrim(regexp_replace(p_word, '\s+', ' ', 'g'));
  IF char_length(v_clean_word) < 1 OR char_length(v_clean_word) > 40 THEN
    RAISE EXCEPTION 'INVALID_WORD: Từ khóa phải dài từ 1 đến 40 ký tự.';
  END IF;

  -- Sliding window rate limit: tối đa 3 từ trong 10 giây
  SELECT count(*) INTO v_recent_count
  FROM public.activity_responses
  WHERE participant_id = v_participant_id
    AND activity_id = p_activity_id
    AND created_at > now() - interval '10 seconds';

  IF v_recent_count >= 3 THEN
    RAISE EXCEPTION 'RATE_LIMIT_EXCEEDED: Gửi quá nhanh, vui lòng đợi vài giây.';
  END IF;

  INSERT INTO public.activity_responses (
    room_id, activity_id, participant_id, client_request_id, payload
  )
  VALUES (
    p_room_id, p_activity_id, v_participant_id, p_client_request_id,
    jsonb_build_object('word', v_clean_word)
  )
  ON CONFLICT (participant_id, client_request_id) DO NOTHING
  RETURNING id INTO v_inserted_id;

  RETURN v_inserted_id;
END;
$$;

-- 3. Nộp đáp án Live Quiz (Chấm điểm Authoritative trên Server theo độ chính xác & tốc độ)
CREATE OR REPLACE FUNCTION public.submit_quiz_answer(
  p_room_id UUID,
  p_activity_id UUID,
  p_question_id UUID,
  p_option_id TEXT,
  p_client_request_id UUID
)
RETURNS TABLE (
  accepted BOOLEAN,
  is_correct BOOLEAN,
  score_awarded INT,
  response_time_ms INT
)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_participant_id UUID;
  v_activity public.activities%ROWTYPE;
  v_question public.quiz_questions%ROWTYPE;
  v_correct_option TEXT;
  v_started_at TIMESTAMPTZ;
  v_elapsed_ms INT;
  v_limit_ms INT;
  v_is_correct BOOLEAN;
  v_score INT := 0;
BEGIN
  SELECT id INTO v_participant_id
  FROM public.room_participants
  WHERE room_id = p_room_id AND auth_user_id = auth.uid() AND is_kicked = false;

  IF v_participant_id IS NULL THEN
    RAISE EXCEPTION 'NOT_A_PARTICIPANT';
  END IF;

  SELECT * INTO v_activity FROM public.activities WHERE id = p_activity_id AND room_id = p_room_id;
  SELECT * INTO v_question FROM public.quiz_questions WHERE id = p_question_id AND activity_id = p_activity_id;
  SELECT correct_option_id INTO v_correct_option FROM public.quiz_question_secrets WHERE question_id = p_question_id;

  IF v_question.id IS NULL OR v_correct_option IS NULL THEN
    RAISE EXCEPTION 'QUESTION_NOT_FOUND';
  END IF;

  v_started_at := COALESCE((v_activity.runtime_state ->> 'question_started_at')::TIMESTAMPTZ, now());
  v_limit_ms := v_question.time_limit_sec * 1000;
  v_elapsed_ms := GREATEST(0, EXTRACT(MILLISECONDS FROM (clock_timestamp() - v_started_at))::INT);

  -- Cho phép biên độ mạng +1500ms để không thiệt thòi cho học sinh mạng 4G
  IF v_elapsed_ms > (v_limit_ms + 1500) THEN
    RETURN QUERY SELECT false, false, 0, v_elapsed_ms;
    RETURN;
  END IF;

  v_is_correct := (p_option_id = v_correct_option);
  IF v_is_correct THEN
    -- Công thức điểm kiểu Kahoot: 50% điểm gốc cho đúng + tối đa 50% điểm thưởng tốc độ
    v_score := ROUND(
      v_question.base_points * (0.5 + 0.5 * GREATEST(0.0, 1.0 - (LEAST(v_elapsed_ms, v_limit_ms)::FLOAT / v_limit_ms)))
    )::INT;
  END IF;

  INSERT INTO public.activity_responses (
    room_id, activity_id, question_id, participant_id, client_request_id,
    payload, is_correct, response_time_ms, score_awarded
  )
  VALUES (
    p_room_id, p_activity_id, p_question_id, v_participant_id, p_client_request_id,
    jsonb_build_object('option_id', p_option_id), v_is_correct, v_elapsed_ms, v_score
  )
  ON CONFLICT DO NOTHING;

  IF FOUND AND v_score > 0 THEN
    UPDATE public.room_participants
    SET total_score = total_score + v_score
    WHERE id = v_participant_id;
  END IF;

  RETURN QUERY SELECT true, v_is_correct, v_score, v_elapsed_ms;
END;
$$;

-- 4. Buzzer Anti-Cheat (Phase 2 ready): Chốt thứ tự bằng clock_timestamp() của Server
CREATE OR REPLACE FUNCTION public.press_buzzer(p_round_id UUID)
RETURNS TABLE (
  accepted BOOLEAN,
  delta_ms INT,
  rank_order BIGINT
)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_round public.buzzer_rounds%ROWTYPE;
  v_participant_id UUID;
  v_now TIMESTAMPTZ := clock_timestamp();
  v_delta INT;
  v_rank BIGINT;
BEGIN
  SELECT * INTO v_round FROM public.buzzer_rounds WHERE id = p_round_id AND status = 'open';
  IF v_round.id IS NULL THEN
    RETURN QUERY SELECT false, 0, 0::BIGINT;
    RETURN;
  END IF;

  SELECT id INTO v_participant_id
  FROM public.room_participants
  WHERE room_id = v_round.room_id AND auth_user_id = auth.uid() AND is_kicked = false;

  IF v_participant_id IS NULL THEN
    RAISE EXCEPTION 'NOT_A_PARTICIPANT';
  END IF;

  v_delta := GREATEST(0, EXTRACT(MILLISECONDS FROM (v_now - v_round.unlocked_at))::INT);

  INSERT INTO public.buzzer_presses (round_id, participant_id, server_received_at, delta_ms)
  VALUES (p_round_id, v_participant_id, v_now, v_delta)
  ON CONFLICT (round_id, participant_id) DO NOTHING;

  SELECT count(*) INTO v_rank
  FROM public.buzzer_presses
  WHERE round_id = p_round_id AND server_received_at <= v_now;

  RETURN QUERY SELECT true, v_delta, v_rank;
END;
$$;
