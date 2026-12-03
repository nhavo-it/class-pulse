"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Check,
  CheckCircle2,
  MessageSquare,
  Pin,
  ShieldAlert,
  Sparkles,
  ThumbsUp,
  X,
} from "lucide-react";
import { soundManager } from "@/lib/audio/sound-manager";
import type { QaQuestionItem } from "@/lib/realtime/types";
import { generateId } from "@/lib/utils";
import type { ProjectorActivityProps } from "../types";

export default function LiveQaProjector({
  qaQuestions,
  onQaQuestionsChange,
  qaModeration,
  onQaModerationChange,
}: ProjectorActivityProps) {
  const [tab, setTab] = useState<"approved" | "pending" | "answered">("approved");

  const pendingCount = useMemo(
    () => qaQuestions.filter((q) => q.status === "pending").length,
    [qaQuestions]
  );

  const filteredList = useMemo(() => {
    return qaQuestions
      .filter((q) => q.status === tab)
      .sort((a, b) => {
        if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
        if (b.upvoterIds.length !== a.upvoterIds.length) {
          return b.upvoterIds.length - a.upvoterIds.length;
        }
        return a.createdAt - b.createdAt;
      });
  }, [qaQuestions, tab]);

  const updateQuestion = (id: string, patch: Partial<QaQuestionItem>) => {
    onQaQuestionsChange(qaQuestions.map((q) => (q.id === id ? { ...q, ...patch } : q)));
  };

  const handleSeedDemo = () => {
    const samples: QaQuestionItem[] = [
      {
        id: generateId(),
        content: "Thầy/Cô có thể giải thích lại sự khác nhau giữa Broadcast và Postgres Changes không ạ?",
        participantId: "demo-1",
        authorLabel: "Ẩn danh",
        isAnonymous: true,
        status: "approved",
        isPinned: false,
        upvoterIds: ["s1", "s2", "s3", "s4"],
        createdAt: Date.now() - 3000,
      },
      {
        id: generateId(),
        content: "Bài tập tuần này nộp trước thứ mấy và có được làm nhóm 3 người không ạ?",
        participantId: "demo-2",
        authorLabel: "Ẩn danh",
        isAnonymous: true,
        status: qaModeration ? "pending" : "approved",
        isPinned: false,
        upvoterIds: ["s1", "s2"],
        createdAt: Date.now() - 1500,
      },
    ];
    onQaQuestionsChange([...samples, ...qaQuestions]);
    soundManager.playPop();
  };

  return (
    <div className="mx-auto flex h-full max-w-5xl flex-col gap-4">
      {/* Header & Moderation Switch */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-slate-800 bg-slate-900/85 px-6 py-4">
        <div>
          <div className="text-xs font-bold uppercase tracking-widest text-violet-400">
            Live Q&A • Hỏi đáp ẩn danh & Upvote
          </div>
          <h2 className="mt-0.5 text-2xl font-extrabold text-white">
            Câu hỏi từ cả lớp (tự đẩy nhiều bình chọn lên đầu)
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs font-bold text-slate-200">
            <ShieldAlert className={`h-4 w-4 ${qaModeration ? "text-amber-400" : "text-slate-500"}`} />
            <span>Kiểm duyệt trước khi chiếu</span>
            <input
              type="checkbox"
              checked={qaModeration}
              onChange={(e) => onQaModerationChange(e.target.checked)}
              className="h-4 w-4 accent-violet-500"
            />
          </label>

          <button
            type="button"
            onClick={handleSeedDemo}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-bold text-slate-200 hover:bg-slate-700"
          >
            <Sparkles className="h-4 w-4 text-amber-400" />
            Câu mẫu
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setTab("approved")}
          className={`rounded-xl px-4 py-2 text-sm font-bold transition ${
            tab === "approved"
              ? "bg-violet-600 text-white"
              : "bg-slate-900 text-slate-400 hover:text-white"
          }`}
        >
          Đang chiếu ({qaQuestions.filter((q) => q.status === "approved").length})
        </button>
        <button
          type="button"
          onClick={() => setTab("pending")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition ${
            tab === "pending"
              ? "bg-amber-500 text-slate-950"
              : "bg-slate-900 text-slate-400 hover:text-white"
          }`}
        >
          Chờ duyệt
          {pendingCount > 0 && (
            <span className="rounded-full bg-rose-600 px-2 py-0.5 text-xs font-black text-white">
              {pendingCount}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setTab("answered")}
          className={`rounded-xl px-4 py-2 text-sm font-bold transition ${
            tab === "answered"
              ? "bg-emerald-600 text-white"
              : "bg-slate-900 text-slate-400 hover:text-white"
          }`}
        >
          Đã trả lời ({qaQuestions.filter((q) => q.status === "answered").length})
        </button>
      </div>

      {/* Ranked Questions List */}
      <div className="flex-1 space-y-3 overflow-y-auto pr-1">
        {filteredList.length === 0 ? (
          <div className="flex h-64 flex-col items-center justify-center rounded-3xl border border-dashed border-slate-800 text-center text-slate-500">
            <MessageSquare className="h-10 w-10 opacity-50" />
            <p className="mt-3 text-base font-semibold">Chưa có câu hỏi nào ở mục này</p>
          </div>
        ) : (
          filteredList.map((q) => (
            <motion.div
              key={q.id}
              layout
              transition={{ type: "spring", stiffness: 260, damping: 24 }}
              className={`flex items-start justify-between gap-4 rounded-3xl border p-5 ${
                q.isPinned
                  ? "border-violet-400/60 bg-violet-950/40 shadow-lg shadow-violet-950/40"
                  : "border-slate-800 bg-slate-900/80"
              }`}
            >
              <div className="flex items-start gap-4">
                <div className="flex min-w-[64px] flex-col items-center justify-center rounded-2xl bg-slate-950 px-3 py-2.5 ring-1 ring-slate-800">
                  <ThumbsUp className="h-5 w-5 text-violet-400" />
                  <span className="mt-1 font-mono text-xl font-black text-white">
                    {q.upvoterIds.length}
                  </span>
                </div>
                <div>
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-400">
                    <span>{q.isAnonymous ? "Học sinh ẩn danh" : q.authorLabel}</span>
                    {q.isPinned && (
                      <span className="rounded-full bg-violet-500/20 px-2 py-0.5 text-violet-300">
                        Đang ghim
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 text-xl font-bold leading-snug text-white sm:text-2xl">
                    {q.content}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {tab === "pending" ? (
                  <>
                    <button
                      type="button"
                      onClick={() => updateQuestion(q.id, { status: "approved" })}
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-500"
                    >
                      <Check className="h-4 w-4" />
                      Duyệt chiếu
                    </button>
                    <button
                      type="button"
                      onClick={() => updateQuestion(q.id, { status: "rejected" })}
                      className="rounded-xl bg-rose-600/20 p-2 text-rose-300 hover:bg-rose-600/30"
                      title="Từ chối"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </>
                ) : tab === "approved" ? (
                  <>
                    <button
                      type="button"
                      onClick={() => updateQuestion(q.id, { isPinned: !q.isPinned })}
                      className={`rounded-xl p-2.5 transition ${
                        q.isPinned
                          ? "bg-violet-600 text-white"
                          : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                      }`}
                      title="Ghim lên đầu"
                    >
                      <Pin className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateQuestion(q.id, { status: "answered", isPinned: false })
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-500"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Đã trả lời
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => updateQuestion(q.id, { status: "approved" })}
                    className="rounded-xl bg-slate-800 px-3 py-2 text-xs font-bold text-slate-300 hover:bg-slate-700"
                  >
                    Mở lại
                  </button>
                )}
              </div>
            </motion.div>
          ))
        )}
      </div>
    </div>
  );
}
