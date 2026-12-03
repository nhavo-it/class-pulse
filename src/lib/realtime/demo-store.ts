import { generateId, generatePinCode } from "@/lib/utils";
import type { GroupingHistoryRecord } from "@/lib/algorithms/smart-grouping";
import type {
  ActivityType,
  Participant,
  QaQuestionItem,
  QuizQuestion,
  RoomInfo,
  StickyNoteItem,
  WordCloudEntry,
} from "./types";

const ROOMS_KEY = "classpulse:demo:rooms";
const WORDS_PREFIX = "classpulse:demo:words:";
const PARTICIPANTS_PREFIX = "classpulse:demo:participants:";
const QUIZ_PREFIX = "classpulse:demo:quiz:";
const WHEEL_PREFIX = "classpulse:demo:wheel:";
const STICKY_PREFIX = "classpulse:demo:sticky:";
const QA_PREFIX = "classpulse:demo:qa:";
const GROUP_HISTORY_PREFIX = "classpulse:demo:group-history:";
const STUDENT_SESSION_PREFIX = "classpulse:student-session:";

export const DEFAULT_DEMO_QUIZ: QuizQuestion[] = [
  {
    id: "q-1",
    order: 1,
    prompt: "Cơ chế Supabase Realtime nào tối ưu nhất để phát tín hiệu chuyển câu hỏi Quiz tức thời không ghi ổ cứng?",
    options: [
      { id: "A", text: "Broadcast" },
      { id: "B", text: "Postgres Changes" },
      { id: "C", text: "Database Trigger" },
      { id: "D", text: "Storage Webhook" },
    ],
    correctOptionId: "A",
    timeLimitSec: 20,
    basePoints: 1000,
  },
  {
    id: "q-2",
    order: 2,
    prompt: "Tính năng nào giúp học sinh tham gia phòng học không cần đăng nhập nhưng vẫn được bảo vệ bởi PostgreSQL RLS?",
    options: [
      { id: "A", text: "Tắt RLS trên toàn bảng" },
      { id: "B", text: "Supabase Anonymous Auth + Room Binding" },
      { id: "C", text: "Lưu mật khẩu trong URL" },
      { id: "D", text: "Dùng chung 1 tài khoản giáo viên" },
    ],
    correctOptionId: "B",
    timeLimitSec: 20,
    basePoints: 1000,
  },
  {
    id: "q-3",
    order: 3,
    prompt: "Khi 300 học sinh dùng chung 1 mạng Wi-Fi trường học, chiến lược Rate Limit nào là đúng đắn?",
    options: [
      { id: "A", text: "Chặn 5 request/phút theo Public IP" },
      { id: "B", text: "Không cần Rate Limit" },
      { id: "C", text: "Rate Limit theo (auth.uid(), room_id) trên DB RPC" },
      { id: "D", text: "Chỉ chặn trên giao diện Client" },
    ],
    correctOptionId: "C",
    timeLimitSec: 20,
    basePoints: 1000,
  },
];

export const DEFAULT_WHEEL_NAMES = [
  "Nguyễn Minh Anh",
  "Trần Quốc Bảo",
  "Lê Hoàng Châu",
  "Phạm Gia Huy",
  "Võ Ngọc Khánh",
  "Đặng Thảo Linh",
  "Bùi Đức Mạnh",
  "Hoàng Bảo Ngọc",
  "Đỗ Nhật Quang",
  "Ngô Phương Thảo",
  "Vũ Tiến Đạt",
  "Dương Hải Yến",
];

function safeRead<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite<T>(key: string, value: T): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in demo mode
  }
}

export function listDemoRooms(): RoomInfo[] {
  return safeRead<RoomInfo[]>(ROOMS_KEY, []);
}

export function createDemoRoom(title: string): RoomInfo {
  const existing = listDemoRooms();
  let pinCode = generatePinCode();
  const activePins = new Set(existing.filter((r) => r.status === "active").map((r) => r.pinCode));
  while (activePins.has(pinCode)) {
    pinCode = generatePinCode();
  }

  const room: RoomInfo = {
    id: generateId(),
    pinCode,
    title: title.trim() || "Lớp học tương tác mới",
    status: "active",
    activeActivityType: "word_cloud",
    settings: {
      profanityFilter: true,
      allowLateJoin: true,
      maxParticipants: 300,
    },
    createdAt: new Date().toISOString(),
  };

  safeWrite(ROOMS_KEY, [room, ...existing]);
  safeWrite(QUIZ_PREFIX + room.id, DEFAULT_DEMO_QUIZ);
  safeWrite(WHEEL_PREFIX + room.id, DEFAULT_WHEEL_NAMES);
  return room;
}

export function getDemoRoomById(roomId: string): RoomInfo | null {
  return listDemoRooms().find((r) => r.id === roomId) ?? null;
}

export function getDemoRoomByPin(pinCode: string): RoomInfo | null {
  const normalized = pinCode.replace(/\D/g, "");
  return listDemoRooms().find((r) => r.pinCode === normalized && r.status === "active") ?? null;
}

export function updateDemoRoomActivity(roomId: string, activityType: ActivityType): void {
  const rooms = listDemoRooms().map((r) =>
    r.id === roomId ? { ...r, activeActivityType: activityType } : r
  );
  safeWrite(ROOMS_KEY, rooms);
}

export function getDemoParticipants(roomId: string): Participant[] {
  return safeRead<Participant[]>(PARTICIPANTS_PREFIX + roomId, []);
}

export function upsertDemoParticipant(roomId: string, participant: Participant): Participant[] {
  const list = getDemoParticipants(roomId);
  const idx = list.findIndex((p) => p.id === participant.id);
  const next = idx >= 0 ? list.map((p, i) => (i === idx ? participant : p)) : [...list, participant];
  safeWrite(PARTICIPANTS_PREFIX + roomId, next);
  return next;
}

export function getDemoWords(roomId: string): WordCloudEntry[] {
  return safeRead<WordCloudEntry[]>(WORDS_PREFIX + roomId, []);
}

export function saveDemoWords(roomId: string, entries: WordCloudEntry[]): void {
  safeWrite(WORDS_PREFIX + roomId, entries);
}

export function getDemoQuizQuestions(roomId: string): QuizQuestion[] {
  return safeRead<QuizQuestion[]>(QUIZ_PREFIX + roomId, DEFAULT_DEMO_QUIZ);
}

export function saveDemoQuizQuestions(roomId: string, questions: QuizQuestion[]): void {
  safeWrite(QUIZ_PREFIX + roomId, questions);
}

export function getDemoWheelNames(roomId: string): string[] {
  return safeRead<string[]>(WHEEL_PREFIX + roomId, DEFAULT_WHEEL_NAMES);
}

export function saveDemoWheelNames(roomId: string, names: string[]): void {
  safeWrite(WHEEL_PREFIX + roomId, names);
}

export interface StoredStudentSession {
  roomId: string;
  pinCode: string;
  roomTitle: string;
  participantId: string;
  displayName: string;
}

export function saveStudentSession(session: StoredStudentSession): void {
  safeWrite(STUDENT_SESSION_PREFIX + session.roomId, session);
}

export function loadStudentSession(roomId: string): StoredStudentSession | null {
  return safeRead<StoredStudentSession | null>(STUDENT_SESSION_PREFIX + roomId, null);
}

export function getDemoStickyNotes(roomId: string): StickyNoteItem[] {
  return safeRead<StickyNoteItem[]>(STICKY_PREFIX + roomId, []);
}

export function saveDemoStickyNotes(roomId: string, notes: StickyNoteItem[]): void {
  safeWrite(STICKY_PREFIX + roomId, notes);
}

export function getDemoQaQuestions(roomId: string): QaQuestionItem[] {
  return safeRead<QaQuestionItem[]>(QA_PREFIX + roomId, []);
}

export function saveDemoQaQuestions(roomId: string, questions: QaQuestionItem[]): void {
  safeWrite(QA_PREFIX + roomId, questions);
}

export function getDemoGroupingHistory(roomId: string): GroupingHistoryRecord[] {
  return safeRead<GroupingHistoryRecord[]>(GROUP_HISTORY_PREFIX + roomId, []);
}

export function saveDemoGroupingHistory(
  roomId: string,
  history: GroupingHistoryRecord[]
): void {
  safeWrite(GROUP_HISTORY_PREFIX + roomId, history.slice(0, 12));
}
