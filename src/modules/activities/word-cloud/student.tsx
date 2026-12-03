"use client";

import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Lock, Send } from "lucide-react";
import { checkProfanity } from "@/lib/moderation/profanity-filter";
import { generateId } from "@/lib/utils";
import type { StudentActivityProps } from "../types";

export default function WordCloudStudent({
  participant,
  transport,
  wordPrompt,
  wordLocked,
}: StudentActivityProps) {
  const [word, setWord] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [cooldownSec, setCooldownSec] = useState(0);
  const [sentHistory, setSentHistory] = useState<string[]>([]);
  const [justSent, setJustSent] = useState(false);

  useEffect(() => {
    if (cooldownSec <= 0) return;
    const timer = setTimeout(() => setCooldownSec((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(timer);
  }, [cooldownSec]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (wordLocked) {
      setError("Giáo viên đã tạm khóa gửi từ khóa.");
      return;
    }
    if (cooldownSec > 0) return;

    const result = checkProfanity(word);
    if (!result.sanitized) {
      setError("Vui lòng nhập ít nhất 1 từ khóa.");
      return;
    }
    if (result.sanitized.length > 40) {
      setError("Từ khóa tối đa 40 ký tự.");
      return;
    }
    if (!result.isClean) {
      setError("Từ khóa vi phạm bộ lọc nội dung lớp học. Vui lòng nhập từ lịch sự.");
      return;
    }

    transport?.emit("word_cloud:submitted", {
      entry: {
        id: generateId(),
        word: result.sanitized,
        participantId: participant.id,
        participantName: participant.displayName,
        createdAt: Date.now(),
      },
    });

    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate(15);
    }

    setSentHistory((prev) => [result.sanitized, ...prev].slice(0, 6));
    setWord("");
    setCooldownSec(3);
    setJustSent(true);
    setTimeout(() => setJustSent(false), 1800);
  };

  return (
    <div className="flex flex-1 flex-col justify-between gap-6 py-2">
      <div className="rounded-3xl border border-slate-800 bg-slate-900/90 p-5">
        <span className="inline-block rounded-full bg-sky-500/15 px-3 py-1 text-xs font-bold text-sky-400">
          Word Cloud
        </span>
        <h2 className="mt-3 text-xl font-extrabold leading-snug text-white">{wordPrompt}</h2>

        {wordLocked ? (
          <div className="mt-6 flex items-center gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm font-medium text-amber-300">
            <Lock className="h-5 w-5 shrink-0" />
            <span>Giáo viên đang tạm khóa gửi từ mới. Hãy theo dõi màn hình chiếu nhé!</span>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <input
              type="text"
              value={word}
              onChange={(e) => setWord(e.target.value)}
              maxLength={40}
              placeholder="Nhập 1 - 3 từ ngắn gọn..."
              className="w-full rounded-2xl border border-slate-700 bg-slate-950 px-4 py-4 text-lg font-semibold text-white placeholder-slate-500 outline-none focus:border-sky-400 focus:ring-4 focus:ring-sky-500/20"
            />

            {error && (
              <div className="flex items-start gap-2 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs font-medium text-rose-300">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {justSent && (
              <div className="flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs font-bold text-emerald-300">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>Đã gửi lên màn chiếu!</span>
              </div>
            )}

            <button
              type="submit"
              disabled={cooldownSec > 0 || !word.trim()}
              className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-600 px-5 py-4 text-base font-extrabold text-white shadow-lg shadow-indigo-600/25 transition active:scale-[0.98] disabled:opacity-50"
            >
              <Send className="h-5 w-5" />
              {cooldownSec > 0 ? `Chờ ${cooldownSec}s để gửi tiếp...` : "Gửi lên màn hình"}
            </button>
          </form>
        )}
      </div>

      {sentHistory.length > 0 && (
        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/50 p-4">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Từ bạn đã gửi ({sentHistory.length})
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {sentHistory.map((item, idx) => (
              <span
                key={`${item}-${idx}`}
                className="rounded-xl bg-slate-800 px-3 py-1.5 text-sm font-semibold text-sky-300"
              >
                {item}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
