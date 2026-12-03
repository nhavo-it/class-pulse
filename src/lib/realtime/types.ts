export type ActivityType =
  | "word_cloud"
  | "lucky_wheel"
  | "live_quiz"
  | "sticky_notes"
  | "live_qa"
  | "pulse_check"
  | "slider_ranking"
  | "buzzer"
  | "group_maker";

export type ActivityStatus = "draft" | "open" | "locked" | "finished";

export interface RoomSettings {
  profanityFilter: boolean;
  allowLateJoin: boolean;
  maxParticipants: number;
}

export interface RoomInfo {
  id: string;
  pinCode: string;
  title: string;
  status: "active" | "paused" | "ended";
  activeActivityType: ActivityType;
  settings: RoomSettings;
  createdAt: string;
}

export interface Participant {
  id: string;
  roomId: string;
  displayName: string;
  avatarSeed: string;
  totalScore: number;
  isKicked: boolean;
  joinedAt: number;
}

export interface WordCloudEntry {
  id: string;
  word: string;
  participantId: string;
  participantName: string;
  hidden?: boolean;
  createdAt: number;
}

export interface QuizOption {
  id: "A" | "B" | "C" | "D";
  text: string;
}

export interface QuizQuestion {
  id: string;
  order: number;
  prompt: string;
  options: QuizOption[];
  correctOptionId: "A" | "B" | "C" | "D";
  timeLimitSec: number;
  basePoints: number;
}

export interface QuizPublicQuestion {
  id: string;
  order: number;
  prompt: string;
  options: QuizOption[];
  timeLimitSec: number;
  basePoints: number;
}

export type QuizPhase = "lobby" | "question" | "reveal" | "leaderboard" | "finished";

export interface LeaderboardEntry {
  participantId: string;
  displayName: string;
  totalScore: number;
  lastDelta: number;
}

export interface QuizRuntimeState {
  phase: QuizPhase;
  currentIndex: number;
  currentQuestion: QuizPublicQuestion | null;
  startedAt: number | null;
  endsAt: number | null;
  revealedCorrectOptionId: "A" | "B" | "C" | "D" | null;
  optionStats: Record<"A" | "B" | "C" | "D", number>;
  answeredCount: number;
  leaderboard: LeaderboardEntry[];
}

export interface WheelSpinEventPayload {
  spinId: string;
  winnerName: string;
  targetAngleRad: number;
  durationMs: number;
}

// ==================== PHASE 2 TYPES ====================

export interface StickyNoteItem {
  id: string;
  content: string;
  color: string;
  participantId: string;
  participantName: string;
  clusterLabel: string;
  x: number;
  y: number;
  voterIds: string[];
  hidden?: boolean;
  createdAt: number;
}

export type QaStatus = "pending" | "approved" | "answered" | "rejected";

export interface QaQuestionItem {
  id: string;
  content: string;
  participantId: string;
  authorLabel: string;
  isAnonymous: boolean;
  status: QaStatus;
  isPinned: boolean;
  upvoterIds: string[];
  createdAt: number;
}

export type PulseLevel = "green" | "yellow" | "red";

export interface PulseCheckState {
  roundId: string;
  prompt: string;
  votes: Record<string, PulseLevel>;
}

export type ScaleMode = "slider" | "ranking";

export interface ScaleItem {
  id: string;
  label: string;
}

export interface SliderRankingConfig {
  mode: ScaleMode;
  prompt: string;
  items: ScaleItem[];
  min: number;
  max: number;
  locked: boolean;
}

export interface SliderRankingSubmission {
  participantId: string;
  mode: ScaleMode;
  sliderValues?: Record<string, number>;
  rankingOrder?: string[];
  submittedAt: number;
}

export interface BuzzerPressRecord {
  participantId: string;
  participantName: string;
  receivedAt: number;
  deltaMs: number;
}

export interface BuzzerState {
  roundId: string | null;
  status: "idle" | "open" | "locked";
  unlockedAt: number | null;
  presses: BuzzerPressRecord[];
}

export interface StudentGroup {
  groupIndex: number;
  groupName: string;
  members: string[];
}

export interface PublishedGroupsState {
  publishedAt: number;
  freshnessPct: number;
  groups: StudentGroup[];
}

export interface TimerSyncPayload {
  visible: boolean;
  running: boolean;
  endsAt: number | null;
  remainingSec: number;
  durationSec: number;
  label: string;
}

export interface RoomBroadcastEvents {
  "room:activity_changed": {
    activityType: ActivityType;
    serverTime: number;
  };
  "room:state_snapshot": {
    activeActivityType: ActivityType;
    quizState: QuizRuntimeState;
    wordCloudPrompt: string;
    wordCloudLocked: boolean;
    stickyNotes: StickyNoteItem[];
    stickyPrompt: string;
    qaQuestions: QaQuestionItem[];
    qaModeration: boolean;
    pulseState: PulseCheckState;
    scaleConfig: SliderRankingConfig;
    buzzerState: BuzzerState;
    publishedGroups: PublishedGroupsState | null;
    timerSync: TimerSyncPayload | null;
    serverTime: number;
  };
  "word_cloud:submitted": {
    entry: WordCloudEntry;
  };
  "word_cloud:updated": {
    prompt: string;
    locked: boolean;
  };
  "quiz:state_changed": {
    quizState: QuizRuntimeState;
    serverTime: number;
  };
  "quiz:answer_submitted": {
    questionId: string;
    participantId: string;
    participantName: string;
    optionId: "A" | "B" | "C" | "D";
    clientRequestId: string;
    submittedAt: number;
  };
  "quiz:answer_ack": {
    participantId: string;
    questionId: string;
    accepted: boolean;
    isCorrect: boolean;
    scoreAwarded: number;
  };
  "wheel:spin": WheelSpinEventPayload;
  // Phase 2 Events
  "sticky:submitted": {
    note: StickyNoteItem;
  };
  "sticky:vote_toggle": {
    noteId: string;
    participantId: string;
  };
  "sticky:board_sync": {
    notes: StickyNoteItem[];
    prompt: string;
  };
  "qa:submitted": {
    question: QaQuestionItem;
  };
  "qa:upvote_toggle": {
    questionId: string;
    participantId: string;
  };
  "qa:board_sync": {
    questions: QaQuestionItem[];
    moderation: boolean;
  };
  "pulse:vote": {
    roundId: string;
    participantId: string;
    level: PulseLevel;
    ts: number;
  };
  "pulse:reset": {
    pulseState: PulseCheckState;
  };
  "scale:config_sync": {
    config: SliderRankingConfig;
  };
  "scale:submitted": {
    submission: SliderRankingSubmission;
  };
  "buzzer:state_sync": {
    buzzerState: BuzzerState;
    serverTime: number;
  };
  "buzzer:press": {
    roundId: string;
    participantId: string;
    participantName: string;
    clientRequestId: string;
  };
  "groups:published": {
    published: PublishedGroupsState;
  };
  "timer:sync": {
    timer: TimerSyncPayload;
    serverTime: number;
  };
  "participant:kicked": {
    participantId: string;
    reason: string;
  };
  "presence:ping": {
    participantId: string;
    displayName: string;
    role: "teacher" | "student";
    ts: number;
  };
  "presence:leave": {
    participantId: string;
  };
  "state:request": {
    requesterId: string;
  };
}

export type BroadcastEventName = keyof RoomBroadcastEvents;

export interface PresenceMember {
  participantId: string;
  displayName: string;
  role: "teacher" | "student";
  lastSeen: number;
}

export type ConnectionState = "connecting" | "connected" | "reconnecting" | "offline";
