"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import confetti from "canvas-confetti";
import { motion } from "framer-motion";
import {
  CheckCircle2,
  ChevronRight,
  Clock,
  Play,
  Plus,
  RotateCcw,
  Trophy,
  Users,
} from "lucide-react";
import { calculateQuizScore } from "@/lib/algorithms/quiz-scoring";
import { soundManager } from "@/lib/audio/sound-manager";
import {
  DEFAULT_DEMO_QUIZ,
  getDemoQuizQuestions,
  saveDemoQuizQuestions,
} from "@/lib/realtime/demo-store";
import type {
  LeaderboardEntry,
  QuizOption,
  QuizPublicQuestion,
  QuizQuestion,
  QuizRuntimeState,
} from "@/lib/realtime/types";
import { generateId } from "@/lib/utils";
import type { ProjectorActivityProps } from "../types";

const OPTION_STYLES: Record<
  QuizOption["id"],
  { bg: string; shape: string; bar: string }
> = {
  A: { bg: "bg-rose-600", shape: "▲", bar: "bg-rose-500" },
  B: { bg: "bg-sky-600", shape: "◆", bar: "bg-sky-500" },
  C: { bg: "bg-amber-500", shape: "●", bar: "bg-amber-400" },
  D: { bg: "bg-emerald-600", shape: "■", bar: "bg-emerald-500" },
};

function toPublicQuestion(q: QuizQuestion): QuizPublicQuestion {
  return {
    id: q.id,
    order: q.order,
    prompt: q.prompt,
    options: q.options,
    timeLimitSec: q.timeLimitSec,
    basePoints: q.basePoints,
  };
}

export default function LiveQuizProjector({
  room,
  transport,
  onlineStudents,
  quizState,
  onQuizStateChange,
}: ProjectorActivityProps) {
  const [questions, setQuestions] = useState<QuizQuestion[]>(DEFAULT_DEMO_QUIZ);
  const [timeLeftSec, setTimeLeftSec] = useState(0);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newPrompt, setNewPrompt] = useState("");
  const [newOptA, setNewOptA] = useState("");
  const [newOptB, setNewOptB] = useState("");
  const [newOptC, setNewOptC] = useState("");
  const [newOptD, setNewOptD] = useState("");
  const [newCorrect, setNewCorrect] = useState<QuizOption["id"]>("A");

  // Authoritative score & answer tracking in host memory (synced to DB RPC in Supabase mode)
  const scoresMapRef = useRef(
    new Map<string, { displayName: string; totalScore: number; lastDelta: number }>()
  );
  const answeredThisQuestionRef = useRef(new Set<string>());
  const optionStatsRef = useRef<Record<QuizOption["id"], number>>({ A: 0, B: 0, C: 0, D: 0 });
  const quizStateRef = useRef(quizState);
  const questionsRef = useRef(questions);

  useEffect(() => {
    quizStateRef.current = quizState;
  }, [quizState]);

  useEffect(() => {
    questionsRef.current = questions;
  }, [questions]);

  useEffect(() => {
    setQuestions(getDemoQuizQuestions(room.id));
  }, [room.id]);

  const buildLeaderboard = useCallback((): LeaderboardEntry[] => {
    return Array.from(scoresMapRef.current.entries())
      .map(([participantId, val]) => ({
        participantId,
        displayName: val.displayName,
        totalScore: val.totalScore,
        lastDelta: val.lastDelta,
      }))
      .sort((a, b) => b.totalScore - a.totalScore)
      .slice(0, 10);
  }, []);

  const revealCurrentQuestion = useCallback(() => {
    const current = quizStateRef.current;
    const q = questionsRef.current[current.currentIndex];
    if (!q || current.phase !== "question") return;

    const nextState: QuizRuntimeState = {
      ...current,
      phase: "reveal",
      revealedCorrectOptionId: q.correctOptionId,
      optionStats: { ...optionStatsRef.current },
      answeredCount: answeredThisQuestionRef.current.size,
      leaderboard: buildLeaderboard(),
    };
    onQuizStateChange(nextState);
    soundManager.playCountdownBeep(true);
  }, [buildLeaderboard, onQuizStateChange]);

  // Listen for student answers via Realtime
  useEffect(() => {
    if (!transport) return;

    const unsub = transport.on("quiz:answer_submitted", (payload) => {
      const state = quizStateRef.current;
      if (state.phase !== "question" || !state.currentQuestion) return;
      if (payload.questionId !== state.currentQuestion.id) return;
      if (answeredThisQuestionRef.current.has(payload.participantId)) return;

      const fullQ = questionsRef.current[state.currentIndex];
      if (!fullQ) return;

      answeredThisQuestionRef.current.add(payload.participantId);
      optionStatsRef.current[payload.optionId] =
        (optionStatsRef.current[payload.optionId] || 0) + 1;

      const elapsedMs = state.startedAt ? Math.max(0, Date.now() - state.startedAt) : 0;
      const isCorrect = payload.optionId === fullQ.correctOptionId;
      const awarded = calculateQuizScore({
        isCorrect,
        basePoints: fullQ.basePoints,
        timeLimitSec: fullQ.timeLimitSec,
        elapsedMs,
      });

      const prevScore = scoresMapRef.current.get(payload.participantId);
      scoresMapRef.current.set(payload.participantId, {
        displayName: payload.participantName,
        totalScore: (prevScore?.totalScore ?? 0) + awarded,
        lastDelta: awarded,
      });

      transport.emit("quiz:answer_ack", {
        participantId: payload.participantId,
        questionId: payload.questionId,
        accepted: true,
        isCorrect,
        scoreAwarded: awarded,
      });

      onQuizStateChange({
        ...state,
        answeredCount: answeredThisQuestionRef.current.size,
        optionStats: { ...optionStatsRef.current },
      });
    });

    return () => unsub();
  }, [transport, onQuizStateChange]);

  // Countdown tick loop khi câu hỏi đang mở
  useEffect(() => {
    if (quizState.phase !== "question" || !quizState.endsAt) return;
    let lastBeepSec = -1;

    const interval = setInterval(() => {
      const remainingMs = Math.max(0, (quizState.endsAt ?? 0) - Date.now());
      const remainingSec = Math.ceil(remainingMs / 1000);
      setTimeLeftSec(remainingSec);

      if (remainingSec > 0 && remainingSec <= 3 && remainingSec !== lastBeepSec) {
        lastBeepSec = remainingSec;
        soundManager.playCountdownBeep(false);
      }

      if (remainingMs <= 0) {
        clearInterval(interval);
        revealCurrentQuestion();
      }
    }, 150);

    return () => clearInterval(interval);
  }, [quizState.phase, quizState.endsAt, revealCurrentQuestion]);

  const startQuestionAtIndex = (index: number) => {
    const q = questions[index];
    if (!q) return;

    // Reset delta cho lượt mới
    scoresMapRef.current.forEach((val, key) => {
      scoresMapRef.current.set(key, { ...val, lastDelta: 0 });
    });
    answeredThisQuestionRef.current.clear();
    optionStatsRef.current = { A: 0, B: 0, C: 0, D: 0 };

    const now = Date.now();
    const endsAt = now + q.timeLimitSec * 1000;
    setTimeLeftSec(q.timeLimitSec);

    onQuizStateChange({
      phase: "question",
      currentIndex: index,
      currentQuestion: toPublicQuestion(q),
      startedAt: now,
      endsAt,
      revealedCorrectOptionId: null,
      optionStats: { A: 0, B: 0, C: 0, D: 0 },
      answeredCount: 0,
      leaderboard: buildLeaderboard(),
    });
  };

  const handleStartQuiz = () => {
    scoresMapRef.current.clear();
    startQuestionAtIndex(0);
  };

  const handleShowLeaderboard = () => {
    const isLast = quizState.currentIndex >= questions.length - 1;
    const nextPhase = isLast ? "finished" : "leaderboard";
    onQuizStateChange({
      ...quizState,
      phase: nextPhase,
      leaderboard: buildLeaderboard(),
    });

    if (isLast) {
      soundManager.playFanfare();
      confetti({ particleCount: 120, spread: 80, origin: { y: 0.6 } });
    }
  };

  const handleResetLobby = () => {
    scoresMapRef.current.clear();
    answeredThisQuestionRef.current.clear();
    onQuizStateChange({
      phase: "lobby",
      currentIndex: 0,
      currentQuestion: null,
      startedAt: null,
      endsAt: null,
      revealedCorrectOptionId: null,
      optionStats: { A: 0, B: 0, C: 0, D: 0 },
      answeredCount: 0,
      leaderboard: [],
    });
  };

  const handleAddQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPrompt.trim() || !newOptA.trim() || !newOptB.trim()) return;
    const created: QuizQuestion = {
      id: generateId(),
      order: questions.length + 1,
      prompt: newPrompt.trim(),
      options: [
        { id: "A", text: newOptA.trim() },
        { id: "B", text: newOptB.trim() },
        { id: "C", text: newOptC.trim() || "Phương án C" },
        { id: "D", text: newOptD.trim() || "Phương án D" },
      ],
      correctOptionId: newCorrect,
      timeLimitSec: 20,
      basePoints: 1000,
    };
    const next = [...questions, created];
    setQuestions(next);
    saveDemoQuizQuestions(room.id, next);
    setNewPrompt("");
    setNewOptA("");
    setNewOptB("");
    setNewOptC("");
    setNewOptD("");
    setShowAddForm(false);
  };

  // ==================== VIEW 1: LOBBY ====================
  if (quizState.phase === "lobby") {
    return (
      <div className="mx-auto grid h-full max-w-6xl gap-6 lg:grid-cols-[1fr_380px]">
        <div className="flex flex-col justify-between rounded-3xl border border-slate-800 bg-gradient-to-br from-emerald-950/50 via-slate-900 to-slate-900 p-8">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-300">
              <Trophy className="h-3.5 w-3.5" />
              Live Quiz Đua Điểm
            </span>
            <h2 className="mt-4 text-4xl font-black text-white">
              Sẵn sàng thi đua cùng cả lớp!
            </h2>
            <p className="mt-2 max-w-xl text-base text-slate-300">
              Bộ đề hiện có <strong className="text-white">{questions.length} câu hỏi</strong>.
              Điểm được tính tự động theo độ chính xác và tốc độ phản hồi đến mili-giây.
            </p>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={handleStartQuiz}
              disabled={questions.length === 0}
              className="inline-flex items-center gap-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 px-8 py-4 text-xl font-black text-white shadow-xl shadow-emerald-600/30 transition hover:brightness-110 active:scale-95"
            >
              <Play className="h-6 w-6 fill-current" />
              Bắt đầu Quiz ({questions.length} câu)
            </button>
            <div className="flex items-center gap-2 rounded-2xl border border-slate-700 bg-slate-800/80 px-4 py-3 text-sm font-bold text-slate-200">
              <Users className="h-5 w-5 text-sky-400" />
              {onlineStudents.length} học sinh đã sẵn sàng
            </div>
          </div>
        </div>

        {/* Question Manager Side Panel */}
        <aside className="flex flex-col gap-3 rounded-3xl border border-slate-800 bg-slate-900/80 p-5">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-white">Danh sách câu hỏi ({questions.length})</h3>
            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-500"
            >
              <Plus className="h-3.5 w-3.5" />
              Thêm câu
            </button>
          </div>

          {showAddForm ? (
            <form onSubmit={handleAddQuestion} className="space-y-2.5 text-xs">
              <textarea
                value={newPrompt}
                onChange={(e) => setNewPrompt(e.target.value)}
                rows={2}
                placeholder="Nội dung câu hỏi..."
                required
                className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-white outline-none"
              />
              <input
                value={newOptA}
                onChange={(e) => setNewOptA(e.target.value)}
                placeholder="Đáp án A"
                required
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white outline-none"
              />
              <input
                value={newOptB}
                onChange={(e) => setNewOptB(e.target.value)}
                placeholder="Đáp án B"
                required
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white outline-none"
              />
              <input
                value={newOptC}
                onChange={(e) => setNewOptC(e.target.value)}
                placeholder="Đáp án C"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white outline-none"
              />
              <input
                value={newOptD}
                onChange={(e) => setNewOptD(e.target.value)}
                placeholder="Đáp án D"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white outline-none"
              />
              <div className="flex items-center justify-between pt-1">
                <span className="font-semibold text-slate-400">Đáp án đúng:</span>
                <select
                  value={newCorrect}
                  onChange={(e) => setNewCorrect(e.target.value as QuizOption["id"])}
                  className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-bold text-emerald-400"
                >
                  <option value="A">A</option>
                  <option value="B">B</option>
                  <option value="C">C</option>
                  <option value="D">D</option>
                </select>
              </div>
              <button
                type="submit"
                className="w-full rounded-xl bg-emerald-600 py-2.5 font-bold text-white hover:bg-emerald-500"
              >
                Lưu câu hỏi
              </button>
            </form>
          ) : (
            <div className="flex-1 space-y-2.5 overflow-y-auto pr-1">
              {questions.map((q, idx) => (
                <div
                  key={q.id}
                  className="rounded-2xl border border-slate-800 bg-slate-950/80 p-3.5"
                >
                  <div className="flex items-center justify-between text-[11px] font-bold text-slate-400">
                    <span>Câu {idx + 1}</span>
                    <span className="text-emerald-400">Đáp án: {q.correctOptionId}</span>
                  </div>
                  <p className="mt-1 text-sm font-semibold text-slate-200 line-clamp-2">
                    {q.prompt}
                  </p>
                </div>
              ))}
            </div>
          )}
        </aside>
      </div>
    );
  }

  // ==================== VIEW 2 & 3: QUESTION & REVEAL ====================
  if (
    (quizState.phase === "question" || quizState.phase === "reveal") &&
    quizState.currentQuestion
  ) {
    const q = quizState.currentQuestion;
    const isReveal = quizState.phase === "reveal";
    const totalVotes = Math.max(
      1,
      Object.values(quizState.optionStats).reduce((s, n) => s + n, 0)
    );

    return (
      <div className="mx-auto flex h-full max-w-6xl flex-col justify-between gap-5">
        {/* Top Meta & Countdown */}
        <div className="flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-900/90 px-6 py-4">
          <div className="text-sm font-extrabold text-slate-300">
            Câu {quizState.currentIndex + 1} / {questions.length}
          </div>

          <div className="flex items-center gap-3">
            {!isReveal ? (
              <div
                className={`inline-flex items-center gap-2 rounded-2xl px-5 py-2 font-mono text-2xl font-black ${
                  timeLeftSec <= 5
                    ? "bg-rose-500/20 text-rose-400 animate-pulse"
                    : "bg-indigo-500/20 text-indigo-300"
                }`}
              >
                <Clock className="h-6 w-6" />
                {timeLeftSec}s
              </div>
            ) : (
              <span className="inline-flex items-center gap-2 rounded-2xl bg-emerald-500/20 px-4 py-2 text-sm font-black text-emerald-300">
                <CheckCircle2 className="h-5 w-5" />
                Đáp án đúng: {quizState.revealedCorrectOptionId}
              </span>
            )}
          </div>

          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-slate-800 px-3.5 py-2 text-sm font-bold text-white">
              Đã nộp: <span className="text-sky-400">{quizState.answeredCount}</span>
            </div>
            {!isReveal ? (
              <button
                type="button"
                onClick={revealCurrentQuestion}
                className="rounded-xl bg-amber-500 px-4 py-2 text-sm font-extrabold text-slate-950 hover:bg-amber-400"
              >
                Chốt & Hiện đáp án
              </button>
            ) : (
              <button
                type="button"
                onClick={handleShowLeaderboard}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-5 py-2 text-sm font-extrabold text-slate-950 hover:bg-emerald-400"
              >
                Bảng xếp hạng
                <ChevronRight className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Question Prompt */}
        <div className="flex flex-1 flex-col justify-center rounded-3xl border border-slate-800 bg-slate-900/70 px-8 py-6 text-center">
          <h2 className="text-3xl font-black leading-snug text-white sm:text-4xl">
            {q.prompt}
          </h2>

          {/* Answer Distribution Bar Chart on Reveal */}
          {isReveal && (
            <div className="mx-auto mt-8 grid w-full max-w-2xl grid-cols-4 items-end gap-4 h-36">
              {q.options.map((opt) => {
                const count = quizState.optionStats[opt.id] || 0;
                const pct = Math.round((count / totalVotes) * 100);
                const isCorrect = opt.id === quizState.revealedCorrectOptionId;
                return (
                  <div key={opt.id} className="flex h-full flex-col items-center justify-end gap-1.5">
                    <span className="text-sm font-black text-white">{count}</span>
                    <motion.div
                      initial={{ height: 4 }}
                      animate={{ height: `${Math.max(10, pct)}%` }}
                      transition={{ type: "spring", stiffness: 200, damping: 20 }}
                      className={`w-full rounded-t-xl ${OPTION_STYLES[opt.id].bar} ${
                        isCorrect ? "ring-4 ring-white" : "opacity-55"
                      }`}
                    />
                    <span className="text-xs font-extrabold text-slate-300">
                      {OPTION_STYLES[opt.id].shape} {opt.id}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* 4 High-Contrast Options Grid */}
        <div className="grid gap-4 sm:grid-cols-2">
          {q.options.map((opt) => {
            const style = OPTION_STYLES[opt.id];
            const isCorrect = isReveal && opt.id === quizState.revealedCorrectOptionId;
            const dimmed = isReveal && !isCorrect;
            return (
              <div
                key={opt.id}
                className={`flex items-center gap-4 rounded-2xl p-5 text-white shadow-lg transition ${
                  style.bg
                } ${dimmed ? "opacity-35" : "opacity-100"} ${
                  isCorrect ? "ring-4 ring-white scale-[1.01]" : ""
                }`}
              >
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-black/25 text-2xl font-black">
                  {style.shape}
                </div>
                <span className="text-xl font-extrabold leading-tight">{opt.text}</span>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // ==================== VIEW 4: LEADERBOARD / FINISHED ====================
  const isFinished = quizState.phase === "finished";
  return (
    <div className="mx-auto flex h-full max-w-4xl flex-col justify-between gap-6 rounded-3xl border border-slate-800 bg-slate-900/80 p-8">
      <div className="flex items-center justify-between">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-amber-400">
            {isFinished ? "Tổng kết chung cuộc" : "Bảng xếp hạng trực tiếp"}
          </span>
          <h2 className="mt-1 text-3xl font-black text-white">
            {isFinished ? "Vinh danh Top xuất sắc nhất!" : `Sau câu ${quizState.currentIndex + 1}`}
          </h2>
        </div>

        {isFinished ? (
          <button
            type="button"
            onClick={handleResetLobby}
            className="inline-flex items-center gap-2 rounded-2xl bg-indigo-600 px-5 py-3 text-sm font-extrabold text-white hover:bg-indigo-500"
          >
            <RotateCcw className="h-4 w-4" />
            Chơi lại từ đầu
          </button>
        ) : (
          <button
            type="button"
            onClick={() => startQuestionAtIndex(quizState.currentIndex + 1)}
            className="inline-flex items-center gap-2 rounded-2xl bg-emerald-500 px-6 py-3 text-base font-extrabold text-slate-950 hover:bg-emerald-400"
          >
            Câu tiếp theo
            <ChevronRight className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Smooth FLIP-animated Leaderboard */}
      <div className="flex-1 space-y-3 overflow-y-auto py-2">
        {quizState.leaderboard.length === 0 ? (
          <div className="flex h-full items-center justify-center text-slate-400">
            Chưa có học sinh nào ghi điểm trong lượt này.
          </div>
        ) : (
          quizState.leaderboard.map((entry, idx) => (
            <motion.div
              key={entry.participantId}
              layout
              layoutId={`lb-${entry.participantId}`}
              transition={{ type: "spring", stiffness: 260, damping: 25 }}
              className={`flex items-center justify-between rounded-2xl border px-5 py-4 ${
                idx === 0
                  ? "border-amber-400/50 bg-amber-500/15"
                  : idx === 1
                  ? "border-slate-400/40 bg-slate-800/90"
                  : idx === 2
                  ? "border-orange-500/40 bg-orange-500/10"
                  : "border-slate-800 bg-slate-950/70"
              }`}
            >
              <div className="flex items-center gap-4">
                <div
                  className={`flex h-10 w-10 items-center justify-center rounded-xl text-lg font-black ${
                    idx === 0
                      ? "bg-amber-400 text-slate-950"
                      : idx === 1
                      ? "bg-slate-300 text-slate-950"
                      : idx === 2
                      ? "bg-orange-400 text-slate-950"
                      : "bg-slate-800 text-slate-300"
                  }`}
                >
                  #{idx + 1}
                </div>
                <span className="text-xl font-extrabold text-white">{entry.displayName}</span>
              </div>
              <div className="flex items-center gap-3">
                {entry.lastDelta > 0 && (
                  <span className="rounded-lg bg-emerald-500/20 px-2.5 py-1 text-xs font-extrabold text-emerald-300">
                    +{entry.lastDelta}
                  </span>
                )}
                <span className="font-mono text-2xl font-black text-white">
                  {entry.totalScore}
                </span>
              </div>
            </motion.div>
          ))
        )}
      </div>
    </div>
  );
}
