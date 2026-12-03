-- ============================================================================
-- ClassPulse — Migration 0003: Student Engagement RPCs (Sticky Notes, Q&A, Votes)
-- Đảm bảo toàn bộ thao tác ghi từ học sinh đều đi qua RPC SECURITY DEFINER
-- để kiểm tra tư cách thành viên, rate-limit và chế độ kiểm duyệt trên server.
-- ============================================================================

-- 1. Học sinh dán thẻ Sticky Note
CREATE OR REPLACE FUNCTION public.submit_sticky_note(
  p_room_id UUID,
  p_activity_id UUID,
  p_content TEXT,
  p_color TEXT DEFAULT '#FEF08A',
  p_x REAL DEFAULT 60,
  p_y REAL DEFAULT 60
)
RETURNS UUID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_participant_id UUID;
  v_clean TEXT;
  v_recent INT;
  v_id UUID;
BEGIN
  SELECT id INTO v_participant_id
  FROM public.room_participants
  WHERE room_id = p_room_id AND auth_user_id = auth.uid() AND is_kicked = false;

  IF v_participant_id IS NULL THEN
    RAISE EXCEPTION 'NOT_A_PARTICIPANT';
  END IF;

  v_clean := btrim(regexp_replace(p_content, '\s+', ' ', 'g'));
  IF char_length(v_clean) < 1 OR char_length(v_clean) > 280 THEN
    RAISE EXCEPTION 'INVALID_CONTENT';
  END IF;

  SELECT count(*) INTO v_recent
  FROM public.sticky_notes
  WHERE participant_id = v_participant_id
    AND activity_id = p_activity_id
    AND created_at > now() - interval '15 seconds';

  IF v_recent >= 3 THEN
    RAISE EXCEPTION 'RATE_LIMIT_EXCEEDED';
  END IF;

  INSERT INTO public.sticky_notes (
    room_id, activity_id, participant_id, content, color, pos_x, pos_y
  )
  VALUES (
    p_room_id, p_activity_id, v_participant_id, v_clean, COALESCE(NULLIF(p_color, ''), '#FEF08A'), p_x, p_y
  )
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

-- 2. Học sinh gửi câu hỏi Live Q&A (tự động tôn trọng chế độ qa_moderation của phòng)
CREATE OR REPLACE FUNCTION public.submit_qa_question(
  p_room_id UUID,
  p_activity_id UUID,
  p_content TEXT,
  p_is_anonymous BOOLEAN DEFAULT true
)
RETURNS UUID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_participant_id UUID;
  v_moderation BOOLEAN;
  v_clean TEXT;
  v_recent INT;
  v_id UUID;
BEGIN
  SELECT id INTO v_participant_id
  FROM public.room_participants
  WHERE room_id = p_room_id AND auth_user_id = auth.uid() AND is_kicked = false;

  IF v_participant_id IS NULL THEN
    RAISE EXCEPTION 'NOT_A_PARTICIPANT';
  END IF;

  v_clean := btrim(regexp_replace(p_content, '\s+', ' ', 'g'));
  IF char_length(v_clean) < 2 OR char_length(v_clean) > 400 THEN
    RAISE EXCEPTION 'INVALID_CONTENT';
  END IF;

  SELECT count(*) INTO v_recent
  FROM public.qa_questions
  WHERE participant_id = v_participant_id
    AND activity_id = p_activity_id
    AND created_at > now() - interval '20 seconds';

  IF v_recent >= 2 THEN
    RAISE EXCEPTION 'RATE_LIMIT_EXCEEDED';
  END IF;

  SELECT COALESCE((settings ->> 'qa_moderation')::BOOLEAN, false)
  INTO v_moderation
  FROM public.rooms
  WHERE id = p_room_id;

  INSERT INTO public.qa_questions (
    room_id, activity_id, participant_id, content, is_anonymous, status
  )
  VALUES (
    p_room_id,
    p_activity_id,
    v_participant_id,
    v_clean,
    COALESCE(p_is_anonymous, true),
    CASE WHEN v_moderation THEN 'pending' ELSE 'approved' END
  )
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

-- 3. Bật/tắt bình chọn (Heart Sticky Note hoặc Upvote Q&A) chống vote trùng
CREATE OR REPLACE FUNCTION public.toggle_item_vote(
  p_room_id UUID,
  p_target_type TEXT,
  p_target_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_participant_id UUID;
  v_existing UUID;
  v_added BOOLEAN;
BEGIN
  SELECT id INTO v_participant_id
  FROM public.room_participants
  WHERE room_id = p_room_id AND auth_user_id = auth.uid() AND is_kicked = false;

  IF v_participant_id IS NULL THEN
    RAISE EXCEPTION 'NOT_A_PARTICIPANT';
  END IF;

  SELECT id INTO v_existing
  FROM public.item_votes
  WHERE participant_id = v_participant_id
    AND target_type = p_target_type
    AND target_id = p_target_id;

  IF v_existing IS NOT NULL THEN
    DELETE FROM public.item_votes WHERE id = v_existing;
    v_added := false;
  ELSE
    INSERT INTO public.item_votes (room_id, participant_id, target_type, target_id)
    VALUES (p_room_id, v_participant_id, p_target_type, p_target_id);
    v_added := true;
  END IF;

  IF p_target_type = 'sticky_note' THEN
    UPDATE public.sticky_notes
    SET votes_count = (
      SELECT count(*) FROM public.item_votes
      WHERE target_type = 'sticky_note' AND target_id = p_target_id
    )
    WHERE id = p_target_id;
  ELSIF p_target_type = 'qa_question' THEN
    UPDATE public.qa_questions
    SET upvotes_count = (
      SELECT count(*) FROM public.item_votes
      WHERE target_type = 'qa_question' AND target_id = p_target_id
    )
    WHERE id = p_target_id;
  END IF;

  RETURN v_added;
END;
$$;
