import type { ComponentType } from "react";
import type { RoomRealtimeTransport } from "@/lib/realtime/room-transport";
import type {
  ActivityType,
  BuzzerState,
  Participant,
  PresenceMember,
  PublishedGroupsState,
  PulseCheckState,
  QaQuestionItem,
  QuizRuntimeState,
  RoomInfo,
  SliderRankingConfig,
  SliderRankingSubmission,
  StickyNoteItem,
  WordCloudEntry,
} from "@/lib/realtime/types";

export interface ProjectorActivityProps {
  room: RoomInfo;
  transport: RoomRealtimeTransport | null;
  onlineStudents: PresenceMember[];
  // Phase 1
  wordEntries: WordCloudEntry[];
  onWordEntriesChange: (entries: WordCloudEntry[]) => void;
  wordPrompt: string;
  onWordPromptChange: (prompt: string) => void;
  wordLocked: boolean;
  onWordLockedChange: (locked: boolean) => void;
  quizState: QuizRuntimeState;
  onQuizStateChange: (next: QuizRuntimeState) => void;
  // Phase 2
  stickyNotes: StickyNoteItem[];
  onStickyNotesChange: (notes: StickyNoteItem[]) => void;
  stickyPrompt: string;
  onStickyPromptChange: (prompt: string) => void;
  qaQuestions: QaQuestionItem[];
  onQaQuestionsChange: (questions: QaQuestionItem[]) => void;
  qaModeration: boolean;
  onQaModerationChange: (enabled: boolean) => void;
  pulseState: PulseCheckState;
  onPulseStateChange: (next: PulseCheckState) => void;
  scaleConfig: SliderRankingConfig;
  onScaleConfigChange: (next: SliderRankingConfig) => void;
  scaleSubmissions: Record<string, SliderRankingSubmission>;
  onResetScaleSubmissions: () => void;
  buzzerState: BuzzerState;
  onBuzzerStateChange: (next: BuzzerState) => void;
  publishedGroups: PublishedGroupsState | null;
  onPublishedGroupsChange: (next: PublishedGroupsState) => void;
  soundMuted: boolean;
}

export interface StudentActivityProps {
  room: RoomInfo;
  participant: Participant;
  transport: RoomRealtimeTransport | null;
  wordPrompt: string;
  wordLocked: boolean;
  quizState: QuizRuntimeState;
  stickyNotes: StickyNoteItem[];
  stickyPrompt: string;
  qaQuestions: QaQuestionItem[];
  qaModeration: boolean;
  pulseState: PulseCheckState;
  scaleConfig: SliderRankingConfig;
  buzzerState: BuzzerState;
  publishedGroups: PublishedGroupsState | null;
  clockOffsetMs: number;
}

export interface ActivityModuleManifest {
  type: ActivityType;
  label: string;
  shortLabel: string;
  description: string;
  category: "core" | "engagement" | "utility";
  accentClass: string;
  loadProjector: () => Promise<{ default: ComponentType<ProjectorActivityProps> }>;
  loadStudent: () => Promise<{ default: ComponentType<StudentActivityProps> }>;
}
