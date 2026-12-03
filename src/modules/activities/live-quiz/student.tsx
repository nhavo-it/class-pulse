"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Clock, Trophy, XCircle } from "lucide-react";
import type { QuizOption } from "@/lib/realtime/types";
import { generateId } from "@/lib/utils";
import type { StudentActivityProps } from "../types";

const BUTTON_STYLES: Record<QuizOption["id"], { cls: string; shape: string }> = {
  A: { cls: "bg-rose-600 active:bg-rose-500", shape: "▲" },
  B: { cls: "bg-sky-600 active:bg-sky-500", shape: "◆" },
  C: { cls: "bg-amber-500 active:bg-amber-400 text-slate-950", shape: "●" },
  D: { cls: "bg-emerald-600 active:bg-emerald-500", shape: "■" },
};

export default function LiveQuizStudent({
  participant,
  transport,
  quizState,
  clockOffsetMs,
}: StudentActivityProps) {
  const [selectedByQuestion, setSelectedByQuestion] = useState<
    Record<string, QuizOption["id"]>
  >({});
  const [ackByQuestion, setAckByQuestion] = useState<
    Record<string, { isCorrect: boolean; scoreAwarded: number }>
  >({});
  const [timeLeftSec, setTimeLeftSec] = useState(0);

  useEffect(() => {
    if (!transport) return;
    const unsub = transport.on("quiz:answer_ack", (ack) => {
      if (ack.participantId !== participant.id) return;
      setAckByQuestion((prev) => ({
        ...prev,
        [ack.questionId]: {
          isCorrect: ack.isCorrect,
          scoreAwarded: ack.scoreAwarded,
        },
      }));
    });
    return () => unsub();
  }, [transport, participant.id]);

  // Đồng bộ đồng hồ đếm ngược có bù clockOffsetMs
  useEffect(() => {
    if (quizState.phase !== "question" || !quizState.endsAt) return;
    const tick = () => {
      const syncedNow = Date.now() + clockOffsetMs;
      const left = Math.max(0, Math.ceil((quizState.endsAt! - syncedNow) / 1000));
      setTimeLeftSec(left);
    };
    tick();
    const timer = setInterval(tick, 200);
    return () => clearInterval(timer);
  }, [quizState.phase, quizState.endsAt, clockOffsetMs]);

  const currentQ = quizState.currentQuestion;
  const selectedOption = currentQ ? selectedByQuestion[currentQ.id] : undefined;
  const myAck = currentQ ? ackByQuestion[currentQ.id] : undefined;

  const handleSelectOption = (optionId: QuizOption["id"]) => {
    if (!currentQ || quizState.phase !== "question" || selectedOption) return;

    setSelectedByQuestion((prev) => ({ ...prev, [currentQ.id]: optionId }));
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate(25);
    }

    transport?.emit("quiz:answer_submitted", {
      questionId: currentQ.id,
      participantId: participant.id,
      participantName: participant.displayName,
      optionId,
      clientRequestId: generateId(),
      submittedAt: Date.now(),
    });
  };

  // 1. Lobby
  if (quizState.phase === "lobby") {
    return (
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <div className="w-full rounded-3xl border border-slate-800 bg-slate-900/90 p-8">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-500/20 text-emerald-400">
            <Trophy className="h-8 w-8" />
          </div>
          <h2 className="mt-5 text-2xl font-extrabold text-white">Đã sẵn sàng đua điểm!</h2>
          <p className="mt-2 text-sm text-slate-400">
            Chờ giáo viên bấm bắt đầu Live Quiz trên màn hình chiếu...
          </p>
        </div>
      </div>
    );
  }

  // 2. Active Question — Giant 2x2 Mobile Tactile Buttons
  if (quizState.phase === "question" && currentQ) {
    return (
      <div className="flex flex-1 flex-col gap-4">
        <div className="flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-900 px-4 py-3">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Câu {quizState.currentIndex + 1}
          </span>
          <span
            className={`inline-flex items-center gap-1.5 font-mono text-lg font-black ${
              timeLeftSec <= 5 ? "text-rose-400" : "text-sky-400"
            }`}
          >
            <Clock className="h-4 w-4" />
            {timeLeftSec}s
          </span>
        </div>

        <p className="rounded-2xl bg-slate-900/60 p-4 text-base font-bold leading-snug text-white">
          {currentQ.prompt}
        </p>

        {selectedOption ? (
          <div className="flex flex-1 flex-col items-center justify-center rounded-3xl border border-sky-500/30 bg-sky-500/10 p-6 text-center">
            <CheckCircle2 className="h-14 w-14 text-sky-400" />
            <h3 className="mt-4 text-xl font-extrabold text-white">
              Đã khóa đáp án {selectedOption}!
            </h3>
            <p className="mt-1.5 text-sm text-slate-300">
              Chờ hết giờ để xem kết quả và bảng xếp hạng...
            </p>
          </div>
        ) : (
          <div className="grid flex-1 grid-cols-2 gap-3">
            {currentQ.options.map((opt) => {
              const style = BUTTON_STYLES[opt.id];
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSelectOption(opt.id)}
                  className={`flex min-h-[120px] flex-col items-center justify-center gap-2 rounded-2xl p-4 text-center text-white shadow-lg transition active:scale-95 ${style.cls}`}
                >
                  <span className="text-3xl font-black leading-none">{style.shape}</span>
                  <span className="text-sm font-extrabold leading-tight line-clamp-3">
                    {opt.text}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // 3. Reveal Result
  if (quizState.phase === "reveal" && currentQ) {
    const isCorrect =
      myAck?.isCorrect ??
      (selectedOption !== undefined &&
        selectedOption === quizState.revealedCorrectOptionId);
    const points = myAck?.scoreAwarded ?? 0;

    return (
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <div
          className={`w-full rounded-3xl border p-8 ${
            isCorrect
              ? "border-emerald-500/40 bg-emerald-500/15"
              : "border-rose-500/40 bg-rose-500/15"
          }`}
        >
          {isCorrect ? (
            <CheckCircle2 className="mx-auto h-16 w-16 text-emerald-400" />
          ) : (
            <XCircle className="mx-auto h-16 w-16 text-rose-400" />
          )}
          <h2 className="mt-4 text-3xl font-black text-white">
            {isCorrect ? "Chính xác!" : selectedOption ? "Chưa chính xác" : "Hết giờ!"}
          </h2>
          {isCorrect ? (
            <p className="mt-2 font-mono text-2xl font-black text-emerald-300">
              +{points} điểm
            </p>
          ) : (
            <p className="mt-2 text-sm text-slate-300">
              Đáp án đúng là <strong className="text-white">{quizState.revealedCorrectOptionId}</strong>
            </p>
          )}
        </div>
      </div>
    );
  }

  // 4. Leaderboard / Finished
  const myRankIdx = quizState.leaderboard.findIndex(
    (entry) => entry.participantId === participant.id
  );
  const myEntry = myRankIdx >= 0 ? quizState.leaderboard[myRankIdx] : null;

  return (
    <div className="flex flex-1 flex-col items-center justify-center text-center">
      <div className="w-full rounded-3xl border border-amber-500/30 bg-slate-900/90 p-8">
        <Trophy className="mx-auto h-14 w-14 text-amber-400" />
        <p className="mt-4 text-xs font-bold uppercase tracking-widest text-amber-400">
          {quizState.phase === "finished" ? "Kết thúc Live Quiz" : "Bảng xếp hạng"}
        </p>
        {myEntry ? (
          <>
            <h2 className="mt-2 text-4xl font-black text-white">Hạng #{myRankIdx + 1}</h2>
            <p className="mt-2 font-mono text-2xl font-bold text-emerald-400">
              {myEntry.totalScore} điểm
            </p>
          </>
        ) : (
          <h2 className="mt-2 text-2xl font-extrabold text-white">
            Theo dõi Top bảng xếp hạng trên màn chiếu!
          </h2>
        )}
      </div>
    </div>
  );
}
