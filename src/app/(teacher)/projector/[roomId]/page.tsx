"use client";

import { use, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import {
  Activity,
  ArrowLeft,
  BellRing,
  Cloud,
  Dices,
  ExternalLink,
  Maximize2,
  MessageSquare,
  Mic,
  Minimize2,
  QrCode,
  Shuffle,
  SlidersHorizontal,
  StickyNote,
  Timer,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from "lucide-react";
import { soundManager } from "@/lib/audio/sound-manager";
import {
  kickParticipant,
  loadRoomHydration,
  persistQaSnapshot,
  persistStickySnapshot,
  persistWordEntriesSnapshot,
  switchRoomActivity,
} from "@/lib/data/room-repository";
import { RoomRealtimeTransport } from "@/lib/realtime/room-transport";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type {
  ActivityType,
  BuzzerState,
  ConnectionState,
  PresenceMember,
  PublishedGroupsState,
  PulseCheckState,
  PulseLevel,
  QaQuestionItem,
  QuizRuntimeState,
  RoomInfo,
  SliderRankingConfig,
  SliderRankingSubmission,
  StickyNoteItem,
  TimerSyncPayload,
  WordCloudEntry,
} from "@/lib/realtime/types";
import { generateId, getAppBaseUrl } from "@/lib/utils";
import { ACTIVITY_LIST, ACTIVITY_REGISTRY } from "@/modules/activities/registry";
import type { ProjectorActivityProps } from "@/modules/activities/types";
import { ClassroomUtilitiesOverlay } from "@/components/projector-ui/classroom-utilities-overlay";
import { ParticipantsDrawer } from "@/components/projector-ui/participants-drawer";
import { QrJoinModal } from "@/components/projector-ui/qr-modal";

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

const ACTIVITY_ICONS: Record<ActivityType, typeof Cloud> = {
  word_cloud: Cloud,
  lucky_wheel: Dices,
  live_quiz: Trophy,
  sticky_notes: StickyNote,
  live_qa: MessageSquare,
  pulse_check: Activity,
  slider_ranking: SlidersHorizontal,
  buzzer: BellRing,
  group_maker: Shuffle,
};

export default function ProjectorRoomPage({
  params,
}: {
  params: Promise<{ roomId: string }>;
}) {
  const { roomId } = use(params);
  const router = useRouter();
  const [room, setRoom] = useState<RoomInfo | null>(null);
  const [activeType, setActiveType] = useState<ActivityType>("word_cloud");
  const [connectionState, setConnectionState] = useState<ConnectionState>("connecting");
  const [onlineStudents, setOnlineStudents] = useState<PresenceMember[]>([]);

  // Phase 1 State
  const [wordEntries, setWordEntries] = useState<WordCloudEntry[]>([]);
  const [wordPrompt, setWordPrompt] = useState("Một từ mô tả cảm xúc của bạn hôm nay?");
  const [wordLocked, setWordLocked] = useState(false);
  const [quizState, setQuizState] = useState<QuizRuntimeState>(INITIAL_QUIZ_STATE);

  // Phase 2 State
  const [stickyNotes, setStickyNotes] = useState<StickyNoteItem[]>([]);
  const [stickyPrompt, setStickyPrompt] = useState("Đóng góp ý tưởng để buổi học thú vị hơn?");
  const [qaQuestions, setQaQuestions] = useState<QaQuestionItem[]>([]);
  const [qaModeration, setQaModeration] = useState(false);
  const [pulseState, setPulseState] = useState<PulseCheckState>(() => ({
    roundId: generateId(),
    prompt: "Mức độ hiểu bài hiện tại của cả lớp như thế nào?",
    votes: {},
  }));
  const [scaleConfig, setScaleConfig] = useState<SliderRankingConfig>(INITIAL_SCALE_CONFIG);
  const [scaleSubmissions, setScaleSubmissions] = useState<
    Record<string, SliderRankingSubmission>
  >({});
  const [buzzerState, setBuzzerState] = useState<BuzzerState>(INITIAL_BUZZER_STATE);
  const [publishedGroups, setPublishedGroups] = useState<PublishedGroupsState | null>(null);

  // Floating Classroom Utilities State
  const [showTimer, setShowTimer] = useState(false);
  const [showNoiseMeter, setShowNoiseMeter] = useState(false);
  const [timerSync, setTimerSync] = useState<TimerSyncPayload | null>(null);

  const [qrOpen, setQrOpen] = useState(false);
  const [participantsOpen, setParticipantsOpen] = useState(false);
  const [loadingRoom, setLoadingRoom] = useState(true);
  const [soundMuted, setSoundMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const activityIdsRef = useRef<Partial<Record<ActivityType, string>>>({});
  const transportRef = useRef<RoomRealtimeTransport | null>(null);
  const latestStateRef = useRef({
    activeType,
    quizState,
    wordPrompt,
    wordLocked,
    stickyNotes,
    stickyPrompt,
    qaQuestions,
    qaModeration,
    pulseState,
    scaleConfig,
    buzzerState,
    publishedGroups,
    timerSync,
  });

  useEffect(() => {
    latestStateRef.current = {
      activeType,
      quizState,
      wordPrompt,
      wordLocked,
      stickyNotes,
      stickyPrompt,
      qaQuestions,
      qaModeration,
      pulseState,
      scaleConfig,
      buzzerState,
      publishedGroups,
      timerSync,
    };
  }, [
    activeType,
    quizState,
    wordPrompt,
    wordLocked,
    stickyNotes,
    stickyPrompt,
    qaQuestions,
    qaModeration,
    pulseState,
    scaleConfig,
    buzzerState,
    publishedGroups,
    timerSync,
  ]);

  // Kiểm tra bắt buộc Giáo viên đã đăng nhập Google trước khi tải phòng học
  useEffect(() => {
    let active = true;
    async function hydrateAuthorizedRoom() {
      try {
        const supabase = getSupabaseBrowserClient();
        if (!supabase) {
          router.replace(`/login?next=/projector/${roomId}`);
          return;
        }
        const { data } = await supabase.auth.getUser();
        if (!data.user || data.user.is_anonymous) {
          router.replace(`/login?next=/projector/${roomId}`);
          return;
        }
        const bundle = await loadRoomHydration(roomId);
        if (!active || !bundle) return;
        setRoom(bundle.room);
        setActiveType(bundle.room.activeActivityType);
        activityIdsRef.current = bundle.activityIds;
        setWordEntries(bundle.wordEntries);
        setStickyNotes(bundle.stickyNotes);
        setQaQuestions(bundle.qaQuestions);
      } finally {
        if (active) setLoadingRoom(false);
      }
    }
    void hydrateAuthorizedRoom();
    return () => {
      active = false;
    };
  }, [roomId, router]);

  // Connect Realtime Transport (Teacher Role)
  useEffect(() => {
    if (!room) return;

    const transport = new RoomRealtimeTransport({
      roomId: room.id,
      role: "teacher",
      participantId: `teacher-${room.id}`,
      displayName: "Giáo viên",
      onConnectionChange: setConnectionState,
      onPresenceChange: (members) => {
        setOnlineStudents(members.filter((m) => m.role === "student"));
      },
      hostDbCallbacks: {
        onWordResponseInsert: (row) => {
          const word = String((row.payload as Record<string, unknown>)?.word ?? "").trim();
          if (!word) return;
          const entry: WordCloudEntry = {
            id: String(row.id ?? generateId()),
            word,
            participantId: String(row.participant_id ?? "student"),
            participantName: "Học sinh",
            createdAt: Date.now(),
          };
          setWordEntries((prev) =>
            prev.some((w) => w.id === entry.id) ? prev : [...prev, entry]
          );
          soundManager.playPop();
        },
      },
    });

    // 1. Word Cloud throttled batching (250ms)
    let pendingWords: WordCloudEntry[] = [];
    let wordFlushTimer: ReturnType<typeof setTimeout> | null = null;
    const unsubWord = transport.on("word_cloud:submitted", ({ entry }) => {
      pendingWords.push(entry);
      if (!wordFlushTimer) {
        wordFlushTimer = setTimeout(() => {
          const batch = pendingWords;
          pendingWords = [];
          wordFlushTimer = null;
          setWordEntries((prev) => {
            const seen = new Set(prev.map((item) => item.id));
            const uniqueNew = batch.filter((item) => !seen.has(item.id));
            if (uniqueNew.length === 0) return prev;
            const next = [...prev, ...uniqueNew];
            void persistWordEntriesSnapshot(room.id, next);
            soundManager.playPop();
            return next;
          });
        }, 250);
      }
    });

    // 2. Sticky Notes submit & vote toggle
    const unsubStickyAdd = transport.on("sticky:submitted", ({ note }) => {
      setStickyNotes((prev) => {
        if (prev.some((n) => n.id === note.id)) return prev;
        const next = [note, ...prev];
        void persistStickySnapshot(room.id, next);
        transport.emit("sticky:board_sync", {
          notes: next,
          prompt: latestStateRef.current.stickyPrompt,
        });
        soundManager.playPop();
        return next;
      });
    });

    const unsubStickyVote = transport.on("sticky:vote_toggle", ({ noteId, participantId }) => {
      setStickyNotes((prev) => {
        const next = prev.map((n) => {
          if (n.id !== noteId) return n;
          const exists = n.voterIds.includes(participantId);
          return {
            ...n,
            voterIds: exists
              ? n.voterIds.filter((id) => id !== participantId)
              : [...n.voterIds, participantId],
          };
        });
        void persistStickySnapshot(room.id, next);
        transport.emit("sticky:board_sync", {
          notes: next,
          prompt: latestStateRef.current.stickyPrompt,
        });
        return next;
      });
    });

    // 3. Live Q&A submit & upvote toggle
    const unsubQaAdd = transport.on("qa:submitted", ({ question }) => {
      setQaQuestions((prev) => {
        if (prev.some((q) => q.id === question.id)) return prev;
        const enforcedStatus: QaQuestionItem["status"] = latestStateRef.current.qaModeration
          ? "pending"
          : "approved";
        const next: QaQuestionItem[] = [{ ...question, status: enforcedStatus }, ...prev];
        void persistQaSnapshot(room.id, next);
        transport.emit("qa:board_sync", {
          questions: next,
          moderation: latestStateRef.current.qaModeration,
        });
        soundManager.playPop();
        return next;
      });
    });

    const unsubQaVote = transport.on("qa:upvote_toggle", ({ questionId, participantId }) => {
      setQaQuestions((prev) => {
        const next = prev.map((q) => {
          if (q.id !== questionId || q.status !== "approved") return q;
          const exists = q.upvoterIds.includes(participantId);
          return {
            ...q,
            upvoterIds: exists
              ? q.upvoterIds.filter((id) => id !== participantId)
              : [...q.upvoterIds, participantId],
          };
        });
        void persistQaSnapshot(room.id, next);
        transport.emit("qa:board_sync", {
          questions: next,
          moderation: latestStateRef.current.qaModeration,
        });
        return next;
      });
    });

    // 4. Pulse Check throttled batching (250ms, zero DB write spam)
    const pendingPulses = new Map<string, PulseLevel>();
    let pulseFlushTimer: ReturnType<typeof setTimeout> | null = null;
    const unsubPulse = transport.on("pulse:vote", ({ roundId, participantId, level }) => {
      if (roundId !== latestStateRef.current.pulseState.roundId) return;
      pendingPulses.set(participantId, level);
      if (!pulseFlushTimer) {
        pulseFlushTimer = setTimeout(() => {
          const snapshot = new Map(pendingPulses);
          pendingPulses.clear();
          pulseFlushTimer = null;
          setPulseState((prev) => {
            const nextVotes = { ...prev.votes };
            snapshot.forEach((lvl, pid) => {
              nextVotes[pid] = lvl;
            });
            return { ...prev, votes: nextVotes };
          });
        }, 250);
      }
    });

    // 5. Slider / Ranking submission
    const unsubScale = transport.on("scale:submitted", ({ submission }) => {
      setScaleSubmissions((prev) => ({
        ...prev,
        [submission.participantId]: submission,
      }));
    });

    // 6. Buzzer authoritative ms handler (anti-cheat roundId + server arrival time)
    const unsubBuzzer = transport.on("buzzer:press", (press) => {
      setBuzzerState((prev) => {
        if (prev.status !== "open" || !prev.roundId || press.roundId !== prev.roundId) {
          return prev;
        }
        if (prev.presses.some((p) => p.participantId === press.participantId)) {
          return prev;
        }
        const now = Date.now();
        const deltaMs = Math.max(0, now - (prev.unlockedAt ?? now));
        const nextPresses = [
          ...prev.presses,
          {
            participantId: press.participantId,
            participantName: press.participantName,
            receivedAt: now,
            deltaMs,
          },
        ].sort((a, b) => a.receivedAt - b.receivedAt);

        if (prev.presses.length === 0) {
          soundManager.playBuzzerDing();
        }

        const nextState: BuzzerState = {
          ...prev,
          presses: nextPresses,
        };
        transport.emit("buzzer:state_sync", {
          buzzerState: nextState,
          serverTime: now,
        });
        return nextState;
      });
    });

    // 7. Full State Hydration on student join / reconnect
    const unsubStateReq = transport.on("state:request", () => {
      const snap = latestStateRef.current;
      transport.emit("room:state_snapshot", {
        activeActivityType: snap.activeType,
        quizState: snap.quizState,
        wordCloudPrompt: snap.wordPrompt,
        wordCloudLocked: snap.wordLocked,
        stickyNotes: snap.stickyNotes,
        stickyPrompt: snap.stickyPrompt,
        qaQuestions: snap.qaQuestions,
        qaModeration: snap.qaModeration,
        pulseState: snap.pulseState,
        scaleConfig: snap.scaleConfig,
        buzzerState: snap.buzzerState,
        publishedGroups: snap.publishedGroups,
        timerSync: snap.timerSync,
        serverTime: Date.now(),
      });
    });

    transport.connect();
    transportRef.current = transport;

    return () => {
      if (wordFlushTimer) clearTimeout(wordFlushTimer);
      if (pulseFlushTimer) clearTimeout(pulseFlushTimer);
      unsubWord();
      unsubStickyAdd();
      unsubStickyVote();
      unsubQaAdd();
      unsubQaVote();
      unsubPulse();
      unsubScale();
      unsubBuzzer();
      unsubStateReq();
      transport.disconnect();
      transportRef.current = null;
    };
  }, [room]);

  // Dynamic Component Loader theo Activity Plugin Registry
  const ActiveProjectorComponent = useMemo(() => {
    const manifest = ACTIVITY_REGISTRY[activeType];
    return dynamic<ProjectorActivityProps>(manifest.loadProjector, {
      ssr: false,
      loading: () => (
        <div className="flex h-full items-center justify-center text-slate-400">
          Đang tải mô-đun {manifest.shortLabel}...
        </div>
      ),
    });
  }, [activeType]);

  const handleSwitchActivity = useCallback(
    (nextType: ActivityType) => {
      if (!room) return;
      setActiveType(nextType);
      void switchRoomActivity(room.id, nextType, activityIdsRef.current[nextType]).then((actId) => {
        if (actId) activityIdsRef.current[nextType] = actId;
      });
      transportRef.current?.emit("room:activity_changed", {
        activityType: nextType,
        serverTime: Date.now(),
      });
    },
    [room]
  );

  const handleKickStudent = useCallback(
    (student: PresenceMember) => {
      if (!room) return;
      void kickParticipant(room.id, student.participantId);
      transportRef.current?.emit("participant:kicked", {
        participantId: student.participantId,
        reason: "Giáo viên đã mời bạn khỏi phòng học.",
      });
      setOnlineStudents((prev) =>
        prev.filter((s) => s.participantId !== student.participantId)
      );
    },
    [room]
  );

  const handleTimerSyncChange = useCallback((payload: TimerSyncPayload) => {
    setTimerSync(payload);
    transportRef.current?.emit("timer:sync", {
      timer: payload,
      serverTime: Date.now(),
    });
  }, []);

  const handleToggleSound = () => {
    const next = !soundMuted;
    setSoundMuted(next);
    soundManager.setMuted(next);
  };

  const handleToggleFullscreen = async () => {
    if (typeof document === "undefined") return;
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen?.();
      setIsFullscreen(true);
    } else {
      await document.exitFullscreen?.();
      setIsFullscreen(false);
    }
  };

  if (loadingRoom) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-slate-950 text-slate-400">
        Đang tải phòng học...
      </div>
    );
  }

  if (!room) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-slate-950 p-6 text-center text-slate-200">
        <p className="text-xl font-bold">Không tìm thấy phòng học này</p>
        <p className="mt-2 text-sm text-slate-400">
          Hãy tạo phòng học mới từ Bảng điều khiển Giáo viên.
        </p>
        <Link
          href="/dashboard"
          className="mt-6 rounded-sm bg-indigo-600 px-5 py-3 text-sm font-bold text-white hover:bg-indigo-500"
        >
          Về Bảng điều khiển
        </Link>
      </div>
    );
  }

  const joinUrl = `${getAppBaseUrl()}/join?pin=${room.pinCode}`;

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-slate-950 text-slate-50">
      {/* Top Projector Bar */}
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-800/80 bg-slate-900/90 px-4 py-2.5 backdrop-blur">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link
            href="/dashboard"
            className="rounded-sm p-2 text-slate-400 transition hover:bg-slate-800 hover:text-white"
            title="Quay lại Dashboard"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div className="min-w-0">
            <h1 className="truncate text-sm font-extrabold text-white sm:text-base">
              {room.title}
            </h1>
            <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
              <span
                className={`inline-block h-2 w-2 rounded-full ${
                  connectionState === "connected" ? "bg-emerald-400" : "bg-amber-400 animate-pulse"
                }`}
              />
              <span>{connectionState === "connected" ? "Realtime" : "Kết nối..."}</span>
            </div>
          </div>
        </div>

        {/* High-Contrast PIN & QR Trigger */}
        <button
          type="button"
          onClick={() => setQrOpen(true)}
          className="flex items-center gap-2.5 rounded-sm border border-sky-500/40 bg-sky-500/10 px-3.5 py-1.5 transition hover:bg-sky-500/20"
          title="Phóng to mã QR cho cả lớp quét"
        >
          <QrCode className="h-5 w-5 text-sky-400" />
          <div className="text-left">
            <div className="text-[9px] font-bold uppercase tracking-widest text-sky-300">
              Mã PIN
            </div>
            <div className="font-mono text-xl font-black leading-none tracking-[0.2em] text-white sm:text-2xl">
              {room.pinCode}
            </div>
          </div>
        </button>

        {/* Right Controls + Floating Classroom Utilities Triggers */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowTimer((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-sm border px-3 py-2 text-xs font-bold transition ${
              showTimer
                ? "border-indigo-400 bg-indigo-600 text-white"
                : "border-slate-700 bg-slate-800/80 text-slate-200 hover:bg-slate-700"
            }`}
            title="Bật/tắt Đồng hồ đếm ngược nổi"
          >
            <Timer className="h-4 w-4" />
            <span className="hidden lg:inline">Đồng hồ</span>
          </button>

          <button
            type="button"
            onClick={() => setShowNoiseMeter((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-sm border px-3 py-2 text-xs font-bold transition ${
              showNoiseMeter
                ? "border-emerald-400 bg-emerald-600 text-white"
                : "border-slate-700 bg-slate-800/80 text-slate-200 hover:bg-slate-700"
            }`}
            title="Bật/tắt Thanh đo độ ồn (Web Audio API)"
          >
            <Mic className="h-4 w-4" />
            <span className="hidden lg:inline">Độ ồn</span>
          </button>

          <button
            type="button"
            onClick={() => setParticipantsOpen(true)}
            className="flex items-center gap-1.5 rounded-sm border border-slate-700/80 bg-slate-800/80 px-3 py-2 text-xs font-bold text-white transition hover:bg-slate-700"
            title="Xem danh sách học sinh trực tuyến & quản lý (Kick)"
          >
            <Users className="h-4 w-4 text-emerald-400" />
            <span>{onlineStudents.length}</span>
          </button>

          <a
            href={joinUrl}
            target="_blank"
            rel="noreferrer"
            className="hidden items-center gap-1 rounded-sm border border-slate-700 bg-slate-800/80 px-2.5 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-700 xl:inline-flex"
            title="Mở tab Học sinh thử nghiệm"
          >
            Tab HS
            <ExternalLink className="h-3.5 w-3.5 text-sky-400" />
          </a>

          <button
            type="button"
            onClick={handleToggleSound}
            className="rounded-sm border border-slate-700 bg-slate-800/80 p-2 text-slate-300 transition hover:bg-slate-700 hover:text-white"
            aria-label={soundMuted ? "Bật âm thanh" : "Tắt âm thanh"}
          >
            {soundMuted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={handleToggleFullscreen}
            className="rounded-sm border border-slate-700 bg-slate-800/80 p-2 text-slate-300 transition hover:bg-slate-700 hover:text-white"
            aria-label="Toàn màn hình"
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
        </div>
      </header>

      {/* Main Projector Stage */}
      <main className="relative flex-1 overflow-y-auto p-4 sm:p-5">
        <ActiveProjectorComponent
          room={room}
          transport={transportRef.current}
          onlineStudents={onlineStudents}
          wordEntries={wordEntries}
          onWordEntriesChange={(entries) => {
            setWordEntries(entries);
            void persistWordEntriesSnapshot(room.id, entries);
          }}
          wordPrompt={wordPrompt}
          onWordPromptChange={(prompt) => {
            setWordPrompt(prompt);
            transportRef.current?.emit("word_cloud:updated", {
              prompt,
              locked: wordLocked,
            });
          }}
          wordLocked={wordLocked}
          onWordLockedChange={(locked) => {
            setWordLocked(locked);
            transportRef.current?.emit("word_cloud:updated", {
              prompt: wordPrompt,
              locked,
            });
          }}
          quizState={quizState}
          onQuizStateChange={(next) => {
            setQuizState(next);
            transportRef.current?.emit("quiz:state_changed", {
              quizState: next,
              serverTime: Date.now(),
            });
          }}
          stickyNotes={stickyNotes}
          onStickyNotesChange={(notes) => {
            setStickyNotes(notes);
            void persistStickySnapshot(room.id, notes);
            transportRef.current?.emit("sticky:board_sync", {
              notes,
              prompt: stickyPrompt,
            });
          }}
          stickyPrompt={stickyPrompt}
          onStickyPromptChange={(prompt) => {
            setStickyPrompt(prompt);
            transportRef.current?.emit("sticky:board_sync", {
              notes: stickyNotes,
              prompt,
            });
          }}
          qaQuestions={qaQuestions}
          onQaQuestionsChange={(questions) => {
            setQaQuestions(questions);
            void persistQaSnapshot(room.id, questions);
            transportRef.current?.emit("qa:board_sync", {
              questions,
              moderation: qaModeration,
            });
          }}
          qaModeration={qaModeration}
          onQaModerationChange={(enabled) => {
            setQaModeration(enabled);
            transportRef.current?.emit("qa:board_sync", {
              questions: qaQuestions,
              moderation: enabled,
            });
          }}
          pulseState={pulseState}
          onPulseStateChange={(next) => {
            setPulseState(next);
            transportRef.current?.emit("pulse:reset", { pulseState: next });
          }}
          scaleConfig={scaleConfig}
          onScaleConfigChange={(next) => {
            setScaleConfig(next);
            transportRef.current?.emit("scale:config_sync", { config: next });
          }}
          scaleSubmissions={scaleSubmissions}
          onResetScaleSubmissions={() => setScaleSubmissions({})}
          buzzerState={buzzerState}
          onBuzzerStateChange={(next) => {
            setBuzzerState(next);
            transportRef.current?.emit("buzzer:state_sync", {
              buzzerState: next,
              serverTime: Date.now(),
            });
          }}
          publishedGroups={publishedGroups}
          onPublishedGroupsChange={(next) => {
            setPublishedGroups(next);
            transportRef.current?.emit("groups:published", { published: next });
          }}
          soundMuted={soundMuted}
        />
      </main>

      {/* Bottom Activity Switcher Dock (All 9 Interactive Modules) */}
      <footer className="flex shrink-0 items-center justify-center border-t border-slate-800/80 bg-slate-900/90 px-3 py-2 backdrop-blur">
        <div className="flex max-w-full items-center gap-1.5 overflow-x-auto rounded-sm bg-slate-950/90 p-1.5 ring-1 ring-slate-800">
          {ACTIVITY_LIST.map((mod, idx) => {
            const Icon = ACTIVITY_ICONS[mod.type];
            const isActive = activeType === mod.type;
            const prevCat = idx > 0 ? ACTIVITY_LIST[idx - 1].category : mod.category;
            return (
              <div key={mod.type} className="flex items-center gap-1.5">
                {idx > 0 && prevCat !== mod.category && (
                  <div className="mx-0.5 h-6 w-px bg-slate-800" />
                )}
                <button
                  type="button"
                  onClick={() => handleSwitchActivity(mod.type)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-sm px-3 py-2 text-xs font-bold transition ${
                    isActive
                      ? `bg-gradient-to-r ${mod.accentClass} text-white shadow-lg`
                      : "text-slate-400 hover:bg-slate-800 hover:text-white"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{mod.shortLabel}</span>
                </button>
              </div>
            );
          })}
        </div>
      </footer>

      {/* Floating Classroom Utilities Overlay (Timer + Web Audio Noise Meter) */}
      <ClassroomUtilitiesOverlay
        showTimer={showTimer}
        onCloseTimer={() => setShowTimer(false)}
        showNoiseMeter={showNoiseMeter}
        onCloseNoiseMeter={() => setShowNoiseMeter(false)}
        onTimerSyncChange={handleTimerSyncChange}
      />

      <QrJoinModal
        open={qrOpen}
        onClose={() => setQrOpen(false)}
        pinCode={room.pinCode}
        roomTitle={room.title}
        joinUrl={joinUrl}
      />

      <ParticipantsDrawer
        open={participantsOpen}
        onClose={() => setParticipantsOpen(false)}
        students={onlineStudents}
        onKickStudent={handleKickStudent}
      />
    </div>
  );
}
