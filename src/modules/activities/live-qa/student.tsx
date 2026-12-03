"use client";

import { useState } from "react";
import { AlertCircle, CheckCircle2, EyeOff, Send, ThumbsUp } from "lucide-react";
import { checkProfanity } from "@/lib/moderation/profanity-filter";
import { generateId } from "@/lib/utils";
import type { StudentActivityProps } from "../types";

export default function LiveQaStudent({
  participant,
  transport,
  qaQuestions,
  qaModeration,
}: StudentActivityProps) {
  const [content, setContent] = useState("");
  const [isAnonymous, setIsAnonymous] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sentNotice, setSentNotice] = useState<string | null>(null);

  const visibleQuestions = qaQuestions
    .filter((q) => q.status === "approved" || q.status === "answered")
    .sort((a, b) => {
      if (a.status !== b.status) return a.status === "approved" ? -1 : 1;
      if (b.upvoterIds.length !== a.upvoterIds.length) {
        return b.upvoterIds.length - a.upvoterIds.length;
      }
      return b.createdAt - a.createdAt;
    });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const checked = checkProfanity(content);
    if (!checked.sanitized || checked.sanitized.length < 3) {
      setError("Câu hỏi cần tối thiểu 3 ký tự.");
      return;
    }
    if (!checked.isClean) {
      setError("Câu hỏi chứa từ ngữ không phù hợp. Vui lòng diễn đạt lại.");
      return;
    }

    transport?.emit("qa:submitted", {
      question: {
        id: generateId(),
        content: checked.sanitized,
        participantId: participant.id,
        authorLabel: isAnonymous ? "Ẩn danh" : participant.displayName,
        isAnonymous,
        status: qaModeration ? "pending" : "approved",
        isPinned: false,
        upvoterIds: [participant.id],
        createdAt: Date.now(),
      },
    });

    setContent("");
    setSentNotice(
      qaModeration
        ? "Đã gửi câu hỏi! Đang chờ giáo viên duyệt trước khi hiện lên màn chiếu."
        : "Đã gửi câu hỏi thành công!"
    );
    setTimeout(() => setSentNotice(null), 3500);
  };

  const handleToggleUpvote = (questionId: string) => {
    transport?.emit("qa:upvote_toggle", {
      questionId,
      participantId: participant.id,
    });
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate(12);
    }
  };

  return (
    <div className="flex flex-1 flex-col gap-4">
      <div className="rounded-3xl border border-slate-800 bg-slate-900/90 p-4">
        <span className="inline-block rounded-full bg-violet-500/15 px-2.5 py-0.5 text-[11px] font-bold text-violet-300">
          Hỏi đáp trực tiếp (Live Q&A)
        </span>
        <form onSubmit={handleSubmit} className="mt-3 space-y-3">
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            rows={2}
            maxLength={350}
            placeholder="Đặt câu hỏi cho giáo viên..."
            className="w-full resize-none rounded-2xl border border-slate-700 bg-slate-950 p-3.5 text-sm font-medium text-white placeholder-slate-500 outline-none focus:border-violet-400"
          />

          <div className="flex items-center justify-between gap-2">
            <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-300">
              <input
                type="checkbox"
                checked={isAnonymous}
                onChange={(e) => setIsAnonymous(e.target.checked)}
                className="h-4 w-4 accent-violet-500"
              />
              <EyeOff className="h-3.5 w-3.5 text-violet-400" />
              Gửi ẩn danh
            </label>

            <button
              type="submit"
              disabled={!content.trim()}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2 text-sm font-extrabold text-white transition active:scale-95 disabled:opacity-40"
            >
              <Send className="h-4 w-4" />
              Gửi câu hỏi
            </button>
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-xl bg-rose-500/15 p-2.5 text-xs text-rose-300">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {sentNotice && (
            <div className="flex items-center gap-2 rounded-xl bg-emerald-500/15 p-2.5 text-xs font-semibold text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{sentNotice}</span>
            </div>
          )}
        </form>
      </div>

      {/* Upvote Feed */}
      <div className="flex-1 space-y-2.5 overflow-y-auto pb-4">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
          Câu hỏi đang mở ({visibleQuestions.length})
        </p>
        {visibleQuestions.map((q) => {
          const voted = q.upvoterIds.includes(participant.id);
          return (
            <div
              key={q.id}
              className={`flex items-start justify-between gap-3 rounded-2xl border p-3.5 ${
                q.status === "answered"
                  ? "border-emerald-500/20 bg-emerald-950/20 opacity-75"
                  : "border-slate-800 bg-slate-900/80"
              }`}
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white">{q.content}</p>
                <div className="mt-1.5 flex items-center gap-2 text-[11px] text-slate-400">
                  <span>{q.isAnonymous ? "Ẩn danh" : q.authorLabel}</span>
                  {q.status === "answered" && (
                    <span className="font-bold text-emerald-400">• Đã trả lời</span>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleToggleUpvote(q.id)}
                disabled={q.status === "answered"}
                className={`inline-flex min-h-[42px] shrink-0 flex-col items-center justify-center rounded-xl px-3 py-1.5 text-xs font-black transition active:scale-95 ${
                  voted
                    ? "bg-violet-600 text-white"
                    : "bg-slate-800 text-slate-300"
                }`}
              >
                <ThumbsUp className="h-3.5 w-3.5" />
                <span>{q.upvoterIds.length}</span>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
