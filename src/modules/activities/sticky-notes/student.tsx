"use client";

import { useState } from "react";
import { AlertCircle, Heart, Send } from "lucide-react";
import { checkProfanity } from "@/lib/moderation/profanity-filter";
import { generateId } from "@/lib/utils";
import type { StudentActivityProps } from "../types";

const NOTE_COLORS = [
  { hex: "#FEF08A", label: "Vàng" },
  { hex: "#BAE6FD", label: "Xanh dương" },
  { hex: "#BBF7D0", label: "Xanh lá" },
  { hex: "#FBCFE8", label: "Hồng" },
  { hex: "#DDD6FE", label: "Tím" },
];

export default function StickyNotesStudent({
  participant,
  transport,
  stickyNotes,
  stickyPrompt,
}: StudentActivityProps) {
  const [content, setContent] = useState("");
  const [color, setColor] = useState(NOTE_COLORS[0].hex);
  const [error, setError] = useState<string | null>(null);

  const visibleNotes = stickyNotes
    .filter((n) => !n.hidden)
    .sort((a, b) => b.voterIds.length - a.voterIds.length || b.createdAt - a.createdAt);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const checked = checkProfanity(content);
    if (!checked.sanitized) {
      setError("Hãy viết ý kiến của bạn trước khi dán lên tường.");
      return;
    }
    if (!checked.isClean) {
      setError("Nội dung chứa từ ngữ không phù hợp với lớp học.");
      return;
    }

    transport?.emit("sticky:submitted", {
      note: {
        id: generateId(),
        content: checked.sanitized,
        color,
        participantId: participant.id,
        participantName: participant.displayName,
        clusterLabel: "Chưa phân nhóm",
        x: 40 + Math.floor(Math.random() * 340),
        y: 40 + Math.floor(Math.random() * 220),
        voterIds: [],
        createdAt: Date.now(),
      },
    });

    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate(15);
    }
    setContent("");
  };

  const handleToggleHeart = (noteId: string) => {
    transport?.emit("sticky:vote_toggle", {
      noteId,
      participantId: participant.id,
    });
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate(10);
    }
  };

  return (
    <div className="flex flex-1 flex-col gap-4">
      <div className="rounded-3xl border border-slate-800 bg-slate-900/90 p-4">
        <span className="inline-block rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-300">
          Tường ý tưởng
        </span>
        <h2 className="mt-2 text-lg font-extrabold text-white">{stickyPrompt}</h2>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            rows={2}
            maxLength={200}
            placeholder="Viết ý kiến ngắn gọn để dán lên bảng..."
            className="w-full resize-none rounded-2xl border border-slate-700 bg-slate-950 p-3.5 text-sm font-medium text-white placeholder-slate-500 outline-none focus:border-amber-400"
          />

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {NOTE_COLORS.map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  onClick={() => setColor(c.hex)}
                  style={{ backgroundColor: c.hex }}
                  aria-label={c.label}
                  className={`h-7 w-7 rounded-full transition ${
                    color === c.hex ? "scale-110 ring-2 ring-white ring-offset-2 ring-offset-slate-900" : "opacity-75"
                  }`}
                />
              ))}
            </div>

            <button
              type="submit"
              disabled={!content.trim()}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-sm font-extrabold text-slate-950 transition active:scale-95 disabled:opacity-40"
            >
              <Send className="h-4 w-4" />
              Dán thẻ
            </button>
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-xl bg-rose-500/15 p-2.5 text-xs text-rose-300">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </form>
      </div>

      {/* Live Feed để cả lớp thả tim */}
      <div className="flex-1 space-y-2.5 overflow-y-auto pb-4">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
          Thẻ của cả lớp ({visibleNotes.length}) — Bấm tim để bình chọn
        </p>
        {visibleNotes.map((note) => {
          const liked = note.voterIds.includes(participant.id);
          return (
            <div
              key={note.id}
              style={{ borderLeftColor: note.color }}
              className="flex items-start justify-between gap-3 rounded-2xl border border-slate-800 border-l-4 bg-slate-900/80 p-3.5"
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white">{note.content}</p>
                <p className="mt-1 text-[11px] text-slate-400">{note.participantName}</p>
              </div>
              <button
                type="button"
                onClick={() => handleToggleHeart(note.id)}
                className={`inline-flex min-h-[40px] shrink-0 items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold transition active:scale-95 ${
                  liked
                    ? "bg-rose-500/20 text-rose-300 ring-1 ring-rose-500/40"
                    : "bg-slate-800 text-slate-300"
                }`}
              >
                <Heart className={`h-4 w-4 ${liked ? "fill-rose-400 text-rose-400" : ""}`} />
                {note.voterIds.length}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
