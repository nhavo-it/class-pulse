"use client";

import { use, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { AlertTriangle, Timer, Wifi, WifiOff, Zap } from "lucide-react";
import { loadStudentSession } from "@/lib/realtime/demo-store";
import { RoomRealtimeTransport } from "@/lib/realtime/room-transport";
import type {
  ActivityType,
  BuzzerState,
  ConnectionState,
  Participant,
  PublishedGroupsState,
  PulseCheckState,
  QaQuestionItem,
  QuizRuntimeState,
  RoomInfo,
  SliderRankingConfig,
  StickyNoteItem,
  TimerSyncPayload,
} from "@/lib/realtime/types";
import { ACTIVITY_REGISTRY } from "@/modules/activities/registry";
import type { StudentActivityProps } from "@/modules/activities/types";

const INITIAL_QUIZ_STATE: QuizRuntimeState = {
  phase: "lobby",
  currentIndex: 0,
  currentQuestion: null,
  startedAt: null,
  endsAt: null,
  revealedCorrectOptionId: null,
  optionStats: { A: 0, B: 0, C: 0, D: 0 },
  answeredCount: 0,
  leaderboard: [],
};

const INITIAL_PULSE_STATE: PulseCheckState = {
  roundId: "init",
  prompt: "Mức độ hiểu bài hiện tại của cả lớp như thế nào?",
  votes: {},
};

const INITIAL_SCALE_CONFIG: SliderRankingConfig = {
  mode: "slider",
  prompt: "Đánh giá mức độ đồng ý (1 = Hoàn toàn không, 10 = Rất đồng ý)",
  items: [
    { id: "sc-1", label: "Nội dung bài học hôm nay dễ hiểu" },
    { id: "sc-2", label: "Tốc độ giảng bài phù hợp với lớp" },
    { id: "sc-3", label: "Ví dụ thực hành giúp em nắm bài nhanh hơn" },
  ],
  min: 1,
  max: 10,
  locked: false,
};

const INITIAL_BUZZER_STATE: BuzzerState = {
  roundId: null,
  status: "idle",
  unlockedAt: null,
  presses: [],
};

function formatMMSS(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

export default function StudentRoomPage({
  params,
}: {
  params: Promise<{ roomId: string }>;
}) {
  const { roomId } = use(params);
  const [room, setRoom] = useState<RoomInfo | null>(null);
  const [participant, setParticipant] = useState<Participant | null>(null);
  const [activeType, setActiveType] = useState<ActivityType>("word_cloud");
  const [wordPrompt, setWordPrompt] = useState("Một từ mô tả cảm xúc của bạn hôm nay?");
  const [wordLocked, setWordLocked] = useState(false);
  const [quizState, setQuizState] = useState<QuizRuntimeState>(INITIAL_QUIZ_STATE);

  // Phase 2 Student States
  const [stickyNotes, setStickyNotes] = useState<StickyNoteItem[]>([]);
  const [stickyPrompt, setStickyPrompt] = useState("Đóng góp ý tưởng để buổi học thú vị hơn?");
  const [qaQuestions, setQaQuestions] = useState<QaQuestionItem[]>([]);
  const [qaModeration, setQaModeration] = useState(false);
  const [pulseState, setPulseState] = useState<PulseCheckState>(INITIAL_PULSE_STATE);
  const [scaleConfig, setScaleConfig] = useState<SliderRankingConfig>(INITIAL_SCALE_CONFIG);
  const [buzzerState, setBuzzerState] = useState<BuzzerState>(INITIAL_BUZZER_STATE);
  const [publishedGroups, setPublishedGroups] = useState<PublishedGroupsState | null>(null);
  const [timerSync, setTimerSync] = useState<TimerSyncPayload | null>(null);
  const [timerDisplaySec, setTimerDisplaySec] = useState(0);

  const [connectionState, setConnectionState] = useState<ConnectionState>("connecting");
  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  const [kickedReason, setKickedReason] = useState<string | null>(null);

  const transportRef = useRef<RoomRealtimeTransport | null>(null);

  // Hydrate phiên học sinh từ localStorage + đồng bộ server clock
  useEffect(() => {
    const session = loadStudentSession(roomId);
    if (!session) return;

    setRoom({
      id: session.roomId,
      pinCode: session.pinCode,
      title: session.roomTitle,
      status: "active",
      activeActivityType: "word_cloud",
      settings: { profanityFilter: true, allowLateJoin: true, maxParticipants: 300 },
      createdAt: new Date().toISOString(),
    });

    setParticipant({
      id: session.participantId,
      roomId: session.roomId,
      displayName: session.displayName,
      avatarSeed: session.displayName.slice(0, 2).toUpperCase(),
      totalScore: 0,
      isKicked: false,
      joinedAt: Date.now(),
    });

    fetch(`/api/rooms/${roomId}/state`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.serverTime) {
          setClockOffsetMs(data.serverTime - Date.now());
        }
      })
      .catch(() => {});
  }, [roomId]);

  // Đồng bộ đồng hồ nổi của giáo viên nếu bật "Hiện trên máy HS"
  useEffect(() => {
    if (!timerSync?.visible) return;
    if (!timerSync.running || !timerSync.endsAt) {
      setTimerDisplaySec(timerSync.remainingSec);
      return;
    }
    const tick = () => {
      const syncedNow = Date.now() + clockOffsetMs;
      setTimerDisplaySec(Math.max(0, Math.ceil((timerSync.endsAt! - syncedNow) / 1000)));
    };
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [timerSync, clockOffsetMs]);

  // Connect Realtime Transport (Student Role — chỉ nghe Broadcast & track Presence)
  useEffect(() => {
    if (!room || !participant) return;

    const transport = new RoomRealtimeTransport({
      roomId: room.id,
      role: "student",
      participantId: participant.id,
      displayName: participant.displayName,
      onConnectionChange: setConnectionState,
    });

    const unsubs = [
      transport.on("room:activity_changed", ({ activityType, serverTime }) => {
        setActiveType(activityType);
        setClockOffsetMs(serverTime - Date.now());
      }),
      transport.on("room:state_snapshot", (snap) => {
        setActiveType(snap.activeActivityType);
        setQuizState(snap.quizState);
        setWordPrompt(snap.wordCloudPrompt);
        setWordLocked(snap.wordCloudLocked);
        setStickyNotes(snap.stickyNotes);
        setStickyPrompt(snap.stickyPrompt);
        setQaQuestions(snap.qaQuestions);
        setQaModeration(snap.qaModeration);
        setPulseState(snap.pulseState);
        setScaleConfig(snap.scaleConfig);
        setBuzzerState(snap.buzzerState);
        setPublishedGroups(snap.publishedGroups);
        setTimerSync(snap.timerSync);
        setClockOffsetMs(snap.serverTime - Date.now());
      }),
      transport.on("word_cloud:updated", ({ prompt, locked }) => {
        setWordPrompt(prompt);
        setWordLocked(locked);
      }),
      transport.on("quiz:state_changed", ({ quizState: nextQuiz, serverTime }) => {
        setQuizState(nextQuiz);
        setClockOffsetMs(serverTime - Date.now());
      }),
      transport.on("sticky:board_sync", ({ notes, prompt }) => {
        setStickyNotes(notes);
        setStickyPrompt(prompt);
      }),
      transport.on("qa:board_sync", ({ questions, moderation }) => {
        setQaQuestions(questions);
        setQaModeration(moderation);
      }),
      transport.on("pulse:reset", ({ pulseState: nextPulse }) => {
        setPulseState(nextPulse);
      }),
      transport.on("scale:config_sync", ({ config }) => {
        setScaleConfig(config);
      }),
      transport.on("buzzer:state_sync", ({ buzzerState: nextBuzzer, serverTime }) => {
        setBuzzerState(nextBuzzer);
        setClockOffsetMs(serverTime - Date.now());
      }),
      transport.on("groups:published", ({ published }) => {
        setPublishedGroups(published);
      }),
      transport.on("timer:sync", ({ timer, serverTime }) => {
        setTimerSync(timer);
        setClockOffsetMs(serverTime - Date.now());
      }),
      transport.on("participant:kicked", ({ participantId, reason }) => {
        if (participantId === participant.id) {
          setKickedReason(reason || "Giáo viên đã mời bạn khỏi phòng học.");
        }
      }),
    ];

    transport.connect();
    transportRef.current = transport;

    return () => {
      unsubs.forEach((fn) => fn());
      transport.disconnect();
      transportRef.current = null;
    };
  }, [room, participant]);

  // Chỉ lazy-load duy nhất Student bundle của hoạt động đang mở
  const ActiveStudentComponent = useMemo(() => {
    const manifest = ACTIVITY_REGISTRY[activeType];
    return dynamic<StudentActivityProps>(manifest.loadStudent, {
      ssr: false,
      loading: () => (
        <div className="flex flex-1 items-center justify-center text-sm text-slate-400">
          Đang đồng bộ hoạt động...
        </div>
      ),
    });
  }, [activeType]);

  if (kickedReason) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-slate-950 px-6 text-center text-slate-50">
        <AlertTriangle className="h-12 w-12 text-rose-400" />
        <h1 className="mt-4 text-xl font-bold">Đã ngắt kết nối khỏi phòng</h1>
        <p className="mt-2 text-sm text-slate-400">{kickedReason}</p>
        <Link
          href="/join"
          className="mt-6 rounded-2xl bg-slate-800 px-6 py-3 text-sm font-bold text-white"
        >
          Vào phòng khác
        </Link>
      </div>
    );
  }

  if (!room || !participant) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-slate-950 px-6 text-center text-slate-50">
        <Zap className="h-10 w-10 text-sky-400" />
        <h1 className="mt-4 text-xl font-bold">Chưa tìm thấy phiên học sinh</h1>
        <p className="mt-2 text-sm text-slate-400">
          Vui lòng nhập mã PIN 6 số và tên của bạn để tham gia phòng học này.
        </p>
        <Link
          href="/join"
          className="mt-6 rounded-2xl bg-sky-600 px-6 py-3.5 text-sm font-bold text-white"
        >
          Nhập mã PIN ngay
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-slate-950 text-slate-50">
      {/* Ultra-light Mobile Header */}
      <header className="flex items-center justify-between border-b border-slate-800/80 bg-slate-900/90 px-4 py-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-extrabold text-white">
            {participant.avatarSeed}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-white">{participant.displayName}</p>
            <p className="truncate text-[11px] text-slate-400">PIN: {room.pinCode}</p>
          </div>
        </div>

        <div
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ${
            connectionState === "connected"
              ? "bg-emerald-500/15 text-emerald-400"
              : "bg-amber-500/15 text-amber-300"
          }`}
        >
          {connectionState === "connected" ? (
            <Wifi className="h-3.5 w-3.5" />
          ) : (
            <WifiOff className="h-3.5 w-3.5" />
          )}
          <span>{connectionState === "connected" ? "Trực tuyến" : "Đang kết nối lại..."}</span>
        </div>
      </header>

      {/* Synced Countdown Banner from Teacher */}
      {timerSync?.visible && (
        <div className="flex items-center justify-between border-b border-indigo-500/30 bg-indigo-950/60 px-4 py-2 text-xs font-bold text-indigo-200">
          <span className="inline-flex items-center gap-1.5">
            <Timer className="h-4 w-4 text-indigo-400" />
            {timerSync.label}
          </span>
          <span
            className={`font-mono text-base font-black ${
              timerDisplaySec <= 10 && timerSync.running ? "text-rose-400 animate-pulse" : "text-white"
            }`}
          >
            {formatMMSS(timerDisplaySec)}
          </span>
        </div>
      )}

      {/* Active Student Activity Stage */}
      <main className="flex flex-1 flex-col p-4">
        <ActiveStudentComponent
          room={room}
          participant={participant}
          transport={transportRef.current}
          wordPrompt={wordPrompt}
          wordLocked={wordLocked}
          quizState={quizState}
          stickyNotes={stickyNotes}
          stickyPrompt={stickyPrompt}
          qaQuestions={qaQuestions}
          qaModeration={qaModeration}
          pulseState={pulseState}
          scaleConfig={scaleConfig}
          buzzerState={buzzerState}
          publishedGroups={publishedGroups}
          clockOffsetMs={clockOffsetMs}
        />
      </main>
    </div>
  );
}
