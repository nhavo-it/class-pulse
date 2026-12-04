import type { GroupingHistoryRecord } from "@/lib/algorithms/smart-grouping";
import {
  createDemoRoom,
  getDemoGroupingHistory,
  getDemoQaQuestions,
  getDemoRoomById,
  getDemoStickyNotes,
  getDemoWords,
  listDemoRooms,
  saveDemoGroupingHistory,
  saveDemoQaQuestions,
  saveDemoStickyNotes,
  saveDemoWords,
  updateDemoRoomActivity,
} from "@/lib/realtime/demo-store";
import type {
  ActivityType,
  QaQuestionItem,
  QuizOption,
  RoomInfo,
  StickyNoteItem,
  WordCloudEntry,
} from "@/lib/realtime/types";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { isDemoMode } from "@/lib/supabase/env";
import { generateId, generatePinCode } from "@/lib/utils";

function getSupabaseBackend() {
  if (isDemoMode()) return null;
  return getSupabaseBrowserClient();
}

export interface RoomHydrationBundle {
  room: RoomInfo;
  activityIds: Partial<Record<ActivityType, string>>;
  wordEntries: WordCloudEntry[];
  stickyNotes: StickyNoteItem[];
  qaQuestions: QaQuestionItem[];
  groupingHistory: GroupingHistoryRecord[];
}

export async function fetchTeacherRooms(): Promise<RoomInfo[]> {
  const supabase = getSupabaseBackend();
  if (!supabase) return listDemoRooms();

  const { data, error } = await supabase
    .from("rooms")
    .select("id, title, pin_code, status, settings, created_at, active_activity_id")
    .order("created_at", { ascending: false })
    .limit(30);

  if (error || !data) return [];

  return data.map((row) => ({
    id: row.id as string,
    title: row.title as string,
    pinCode: String(row.pin_code).trim(),
    status: row.status as RoomInfo["status"],
    activeActivityType: "word_cloud",
    settings: {
      profanityFilter: Boolean((row.settings as Record<string, unknown>)?.profanity_filter ?? true),
      allowLateJoin: Boolean((row.settings as Record<string, unknown>)?.allow_late_join ?? true),
      maxParticipants: Number((row.settings as Record<string, unknown>)?.max_participants ?? 300),
    },
    createdAt: row.created_at as string,
  }));
}

export async function createTeacherRoom(title: string): Promise<RoomInfo> {
  const supabase = getSupabaseBackend();
  if (!supabase) return createDemoRoom(title);

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Vui lòng đăng nhập Google trước khi tạo phòng.");

  // Tự động tạo profile nếu tài khoản Google đã đăng nhập trước khi chạy SQL migration
  const { error: profileError } = await supabase.from("profiles").upsert(
    {
      id: user.id,
      full_name:
        (user.user_metadata?.full_name as string) ||
        (user.user_metadata?.name as string) ||
        user.email?.split("@")[0] ||
        "Giáo viên",
      avatar_url: (user.user_metadata?.avatar_url as string) || null,
    },
    { onConflict: "id" }
  );

  if (profileError) {
    throw new Error(`Lỗi khởi tạo hồ sơ giáo viên (${profileError.code ?? "DB"}): ${profileError.message}`);
  }

  let lastErrorMessage = "";

  // Thử sinh mã PIN 6 số duy nhất trong các phòng đang mở
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const pinCode = generatePinCode();
    const { data: roomRow, error } = await supabase
      .from("rooms")
      .insert({
        teacher_id: user.id,
        title: title.trim() || "Tiết học tương tác",
        pin_code: pinCode,
        status: "active",
      })
      .select("id, title, pin_code, status, settings, created_at")
      .single();

    if (!error && roomRow) {
      // Tạo hoạt động mặc định word_cloud và gắn làm active_activity_id
      const { data: actRow } = await supabase
        .from("activities")
        .insert({
          room_id: roomRow.id,
          type: "word_cloud",
          title: "Word Cloud",
          status: "open",
        })
        .select("id")
        .single();

      if (actRow) {
        await supabase
          .from("rooms")
          .update({ active_activity_id: actRow.id })
          .eq("id", roomRow.id);
      }

      return {
        id: roomRow.id as string,
        title: roomRow.title as string,
        pinCode: String(roomRow.pin_code).trim(),
        status: roomRow.status as RoomInfo["status"],
        activeActivityType: "word_cloud",
        settings: {
          profanityFilter: true,
          allowLateJoin: true,
          maxParticipants: 300,
        },
        createdAt: roomRow.created_at as string,
      };
    }

    if (error) {
      lastErrorMessage = `${error.code ?? "DB"}: ${error.message}`;
      // Chỉ thử lại nếu trùng mã PIN (23505), các lỗi khác báo thẳng ngay
      if (error.code !== "23505") {
        throw new Error(`Không thể tạo phòng (${lastErrorMessage})`);
      }
    }
  }

  throw new Error(
    lastErrorMessage
      ? `Không thể tạo phòng học mới trên Supabase (${lastErrorMessage}).`
      : "Không thể tạo phòng học mới trên Supabase. Vui lòng thử lại."
  );
}

export async function loadRoomHydration(roomId: string): Promise<RoomHydrationBundle | null> {
  const supabase = getSupabaseBackend();
  if (!supabase) {
    const room = getDemoRoomById(roomId);
    if (!room) return null;
    return {
      room,
      activityIds: {},
      wordEntries: getDemoWords(roomId),
      stickyNotes: getDemoStickyNotes(roomId),
      qaQuestions: getDemoQaQuestions(roomId),
      groupingHistory: getDemoGroupingHistory(roomId),
    };
  }

  const { data: roomRow, error } = await supabase
    .from("rooms")
    .select("id, title, pin_code, status, active_activity_id, settings, created_at")
    .eq("id", roomId)
    .maybeSingle();

  if (error || !roomRow) return null;

  const { data: actRows } = await supabase
    .from("activities")
    .select("id, type")
    .eq("room_id", roomId);

  const activityIds: Partial<Record<ActivityType, string>> = {};
  let activeType: ActivityType = "word_cloud";
  (actRows ?? []).forEach((a) => {
    const t = a.type as ActivityType;
    activityIds[t] = a.id as string;
    if (a.id === roomRow.active_activity_id) {
      activeType = t;
    }
  });

  // Tải song song dữ liệu hiện có của phòng
  const [wordsRes, notesRes, qaRes, grpRes] = await Promise.all([
    activityIds.word_cloud
      ? supabase
          .from("activity_responses")
          .select("id, participant_id, payload, is_hidden, created_at")
          .eq("activity_id", activityIds.word_cloud)
          .order("created_at", { ascending: true })
          .limit(400)
      : Promise.resolve({ data: [] }),
    supabase
      .from("sticky_notes")
      .select("id, participant_id, content, color, cluster_label, pos_x, pos_y, is_hidden, created_at")
      .eq("room_id", roomId)
      .order("created_at", { ascending: false })
      .limit(200),
    supabase
      .from("qa_questions")
      .select("id, participant_id, content, is_anonymous, status, is_pinned, created_at")
      .eq("room_id", roomId)
      .order("created_at", { ascending: false })
      .limit(200),
    supabase
      .from("grouping_history")
      .select("id, groups_payload, created_at")
      .eq("room_id", roomId)
      .order("created_at", { ascending: false })
      .limit(12),
  ]);

  const wordEntries: WordCloudEntry[] = (wordsRes.data ?? []).map((r) => ({
    id: r.id as string,
    word: String((r.payload as Record<string, unknown>)?.word ?? ""),
    participantId: r.participant_id as string,
    participantName: "Học sinh",
    hidden: Boolean(r.is_hidden),
    createdAt: new Date(r.created_at as string).getTime(),
  }));

  const stickyNotes: StickyNoteItem[] = (notesRes.data ?? []).map((n) => ({
    id: n.id as string,
    content: n.content as string,
    color: (n.color as string) || "#FEF08A",
    participantId: n.participant_id as string,
    participantName: "Học sinh",
    clusterLabel: (n.cluster_label as string) || "Chưa phân nhóm",
    x: Number(n.pos_x ?? 40),
    y: Number(n.pos_y ?? 40),
    voterIds: [],
    hidden: Boolean(n.is_hidden),
    createdAt: new Date(n.created_at as string).getTime(),
  }));

  const qaQuestions: QaQuestionItem[] = (qaRes.data ?? []).map((q) => ({
    id: q.id as string,
    content: q.content as string,
    participantId: q.participant_id as string,
    authorLabel: q.is_anonymous ? "Ẩn danh" : "Học sinh",
    isAnonymous: Boolean(q.is_anonymous),
    status: q.status as QaQuestionItem["status"],
    isPinned: Boolean(q.is_pinned),
    upvoterIds: [],
    createdAt: new Date(q.created_at as string).getTime(),
  }));

  const groupingHistory: GroupingHistoryRecord[] = (grpRes.data ?? []).map((g) => ({
    id: g.id as string,
    createdAt: new Date(g.created_at as string).getTime(),
    groups: (g.groups_payload as GroupingHistoryRecord["groups"]) ?? [],
  }));

  return {
    room: {
      id: roomRow.id as string,
      title: roomRow.title as string,
      pinCode: String(roomRow.pin_code).trim(),
      status: roomRow.status as RoomInfo["status"],
      activeActivityType: activeType,
      settings: {
        profanityFilter: Boolean((roomRow.settings as Record<string, unknown>)?.profanity_filter ?? true),
        allowLateJoin: Boolean((roomRow.settings as Record<string, unknown>)?.allow_late_join ?? true),
        maxParticipants: Number((roomRow.settings as Record<string, unknown>)?.max_participants ?? 300),
      },
      createdAt: roomRow.created_at as string,
    },
    activityIds,
    wordEntries,
    stickyNotes,
    qaQuestions,
    groupingHistory,
  };
}

export async function switchRoomActivity(
  roomId: string,
  activityType: ActivityType,
  existingActivityId?: string
): Promise<string | undefined> {
  const supabase = getSupabaseBackend();
  if (!supabase) {
    updateDemoRoomActivity(roomId, activityType);
    return undefined;
  }

  let actId = existingActivityId;
  if (!actId) {
    const { data: found } = await supabase
      .from("activities")
      .select("id")
      .eq("room_id", roomId)
      .eq("type", activityType)
      .maybeSingle();

    if (found?.id) {
      actId = found.id as string;
    } else {
      const { data: created } = await supabase
        .from("activities")
        .insert({
          room_id: roomId,
          type: activityType,
          title: activityType,
          status: "open",
        })
        .select("id")
        .single();
      actId = created?.id as string | undefined;
    }
  }

  if (actId) {
    await supabase.from("rooms").update({ active_activity_id: actId }).eq("id", roomId);
  }
  return actId;
}

export async function kickParticipant(roomId: string, participantId: string): Promise<void> {
  const supabase = getSupabaseBackend();
  if (!supabase) return;

  await supabase
    .from("room_participants")
    .update({ is_kicked: true })
    .eq("room_id", roomId)
    .eq("id", participantId);
}

// ==================== STUDENT AUTHORITATIVE RPC CALLS ====================

export async function submitWordCloudRpc(params: {
  roomId: string;
  activityId?: string;
  word: string;
  clientRequestId: string;
}): Promise<{ ok: boolean; error?: string }> {
  const supabase = getSupabaseBackend();
  if (!supabase || !params.activityId) return { ok: true };

  const { error } = await supabase.rpc("submit_word_cloud_entry", {
    p_room_id: params.roomId,
    p_activity_id: params.activityId,
    p_word: params.word,
    p_client_request_id: params.clientRequestId,
  });

  return error ? { ok: false, error: error.message } : { ok: true };
}

export async function submitQuizAnswerRpc(params: {
  roomId: string;
  activityId?: string;
  questionId: string;
  optionId: QuizOption["id"];
  clientRequestId: string;
}): Promise<{ ok: boolean; isCorrect?: boolean; scoreAwarded?: number }> {
  const supabase = getSupabaseBackend();
  if (!supabase || !params.activityId) return { ok: true };

  const { data, error } = await supabase.rpc("submit_quiz_answer", {
    p_room_id: params.roomId,
    p_activity_id: params.activityId,
    p_question_id: params.questionId,
    p_option_id: params.optionId,
    p_client_request_id: params.clientRequestId,
  });

  if (error || !data || !data[0]) return { ok: false };
  return {
    ok: Boolean(data[0].accepted),
    isCorrect: Boolean(data[0].is_correct),
    scoreAwarded: Number(data[0].score_awarded ?? 0),
  };
}

export async function openBuzzerRoundDb(
  roomId: string,
  activityId?: string
): Promise<{ roundId: string; unlockedAt: number }> {
  const supabase = getSupabaseBackend();
  if (!supabase || !activityId) {
    return { roundId: generateId(), unlockedAt: Date.now() };
  }

  const { data, error } = await supabase
    .from("buzzer_rounds")
    .insert({ room_id: roomId, activity_id: activityId, status: "open" })
    .select("id, unlocked_at")
    .single();

  if (error || !data) {
    return { roundId: generateId(), unlockedAt: Date.now() };
  }

  return {
    roundId: data.id as string,
    unlockedAt: new Date(data.unlocked_at as string).getTime(),
  };
}

export async function pressBuzzerRpc(roundId: string): Promise<{
  ok: boolean;
  deltaMs?: number;
  rankOrder?: number;
}> {
  const supabase = getSupabaseBackend();
  if (!supabase) return { ok: true };

  const { data, error } = await supabase.rpc("press_buzzer", {
    p_round_id: roundId,
  });

  if (error || !data || !data[0]) return { ok: false };
  return {
    ok: Boolean(data[0].accepted),
    deltaMs: Number(data[0].delta_ms ?? 0),
    rankOrder: Number(data[0].rank_order ?? 0),
  };
}

export async function persistWordEntriesSnapshot(
  roomId: string,
  entries: WordCloudEntry[]
): Promise<void> {
  if (!getSupabaseBackend()) {
    saveDemoWords(roomId, entries);
  }
}

export async function persistStickySnapshot(
  roomId: string,
  notes: StickyNoteItem[]
): Promise<void> {
  if (!getSupabaseBackend()) {
    saveDemoStickyNotes(roomId, notes);
  }
}

export async function persistQaSnapshot(
  roomId: string,
  questions: QaQuestionItem[]
): Promise<void> {
  if (!getSupabaseBackend()) {
    saveDemoQaQuestions(roomId, questions);
  }
}

export async function persistGroupingRecord(
  roomId: string,
  record: GroupingHistoryRecord,
  allHistory: GroupingHistoryRecord[]
): Promise<void> {
  const supabase = getSupabaseBackend();
  if (!supabase) {
    saveDemoGroupingHistory(roomId, allHistory);
    return;
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  await supabase.from("grouping_history").insert({
    room_id: roomId,
    teacher_id: user.id,
    groups_payload: record.groups,
  });
}
