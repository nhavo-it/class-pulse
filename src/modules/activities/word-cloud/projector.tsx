"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { EyeOff, Lock, Sparkles, Trash2, Unlock } from "lucide-react";
import { soundManager } from "@/lib/audio/sound-manager";
import { generateId } from "@/lib/utils";
import type { ProjectorActivityProps } from "../types";

const CLOUD_COLORS = [
  "#38bdf8", // sky-400
  "#818cf8", // indigo-400
  "#34d399", // emerald-400
  "#fbbf24", // amber-400
  "#f472b6", // pink-400
  "#a78bfa", // violet-400
  "#2dd4bf", // teal-400
  "#fb7185", // rose-400
];

const SAMPLE_WORDS = [
  "Hào hứng",
  "Sáng tạo",
  "Realtime",
  "Sáng tạo",
  "Tập trung",
  "Hào hứng",
  "Sáng tạo",
  "Tuyệt vời",
  "Hợp tác",
  "Realtime",
  "Vui vẻ",
  "Chủ động",
];

function hashString(input: string): number {
  let h = 0;
  for (let i = 0; i < input.length; i += 1) {
    h = (h * 31 + input.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

interface AggregatedWord {
  key: string;
  label: string;
  count: number;
  color: string;
  rotation: number;
  fontSizeRem: number;
}

export default function WordCloudProjector({
  wordEntries,
  onWordEntriesChange,
  wordPrompt,
  onWordPromptChange,
  wordLocked,
  onWordLockedChange,
}: ProjectorActivityProps) {
  const [editingPrompt, setEditingPrompt] = useState(false);
  const [draftPrompt, setDraftPrompt] = useState(wordPrompt);

  const visibleEntries = useMemo(
    () => wordEntries.filter((entry) => !entry.hidden),
    [wordEntries]
  );

  const aggregatedWords = useMemo<AggregatedWord[]>(() => {
    const map = new Map<string, { label: string; count: number }>();
    visibleEntries.forEach((entry) => {
      const key = entry.word.trim().toLowerCase();
      if (!key) return;
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(key, { label: entry.word.trim(), count: 1 });
      }
    });

    const items = Array.from(map.entries()).map(([key, val]) => ({
      key,
      label: val.label,
      count: val.count,
    }));

    const maxCount = items.reduce((m, item) => Math.max(m, item.count), 1);
    const minCount = items.reduce((m, item) => Math.min(m, item.count), maxCount);

    // Sắp xếp từ tần suất cao ra giữa (tạo cảm giác đám mây cân đối)
    items.sort((a, b) => b.count - a.count);
    const balanced: typeof items = [];
    items.forEach((item, idx) => {
      if (idx % 2 === 0) balanced.push(item);
      else balanced.unshift(item);
    });

    return balanced.map((item) => {
      const h = hashString(item.key);
      const ratio = maxCount === minCount ? 0.6 : (item.count - minCount) / (maxCount - minCount);
      const fontSizeRem = Number((1.35 + ratio * 3.15).toFixed(2));
      const rotation = h % 7 === 0 ? -4 : h % 7 === 1 ? 4 : 0;
      return {
        ...item,
        color: CLOUD_COLORS[h % CLOUD_COLORS.length],
        rotation,
        fontSizeRem,
      };
    });
  }, [visibleEntries]);

  const handleHideWord = (normalizedKey: string) => {
    const next = wordEntries.map((entry) =>
      entry.word.trim().toLowerCase() === normalizedKey ? { ...entry, hidden: true } : entry
    );
    onWordEntriesChange(next);
  };

  const handleSeedDemo = () => {
    const seeded = SAMPLE_WORDS.map((word) => ({
      id: generateId(),
      word,
      participantId: "demo-seed",
      participantName: "Mẫu",
      createdAt: Date.now(),
    }));
    onWordEntriesChange([...wordEntries, ...seeded]);
    soundManager.playPop();
  };

  const handleSavePrompt = (e: React.FormEvent) => {
    e.preventDefault();
    if (draftPrompt.trim()) {
      onWordPromptChange(draftPrompt.trim());
    }
    setEditingPrompt(false);
  };

  return (
    <div className="mx-auto flex h-full max-w-6xl flex-col gap-4">
      {/* Header Prompt & Teacher Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-slate-800 bg-slate-900/80 px-6 py-4">
        <div className="min-w-0 flex-1">
          {editingPrompt ? (
            <form onSubmit={handleSavePrompt} className="flex items-center gap-2">
              <input
                type="text"
                value={draftPrompt}
                onChange={(e) => setDraftPrompt(e.target.value)}
                autoFocus
                className="w-full rounded-xl border border-indigo-500 bg-slate-950 px-3 py-2 text-lg font-bold text-white outline-none"
              />
              <button
                type="submit"
                className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-bold text-white hover:bg-indigo-500"
              >
                Lưu
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => {
                setDraftPrompt(wordPrompt);
                setEditingPrompt(true);
              }}
              className="group text-left"
              title="Bấm để sửa câu hỏi Word Cloud"
            >
              <div className="text-xs font-bold uppercase tracking-widest text-sky-400">
                Word Cloud • {visibleEntries.length} lượt gửi
              </div>
              <h2 className="mt-0.5 text-2xl font-extrabold text-white group-hover:text-sky-300 sm:text-3xl">
                {wordPrompt}
              </h2>
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleSeedDemo}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-bold text-slate-200 transition hover:bg-slate-700"
          >
            <Sparkles className="h-4 w-4 text-amber-400" />
            Thêm từ mẫu
          </button>
          <button
            type="button"
            onClick={() => onWordLockedChange(!wordLocked)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
              wordLocked
                ? "bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/40"
                : "border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700"
            }`}
          >
            {wordLocked ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4" />}
            {wordLocked ? "Đã khóa gửi" : "Đang mở"}
          </button>
          <button
            type="button"
            onClick={() => onWordEntriesChange([])}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs font-bold text-rose-300 transition hover:bg-rose-500/20"
            title="Xóa toàn bộ đám mây từ"
          >
            <Trash2 className="h-4 w-4" />
            Xóa
          </button>
        </div>
      </div>

      {/* Main Animated Word Cloud Stage */}
      <div className="relative flex flex-1 items-center justify-center overflow-hidden rounded-3xl border border-slate-800/90 bg-gradient-to-b from-slate-900/90 to-slate-950 p-6 sm:p-10">
        {aggregatedWords.length === 0 ? (
          <div className="text-center">
            <p className="text-2xl font-bold text-slate-400">
              Đang chờ học sinh gửi từ khóa...
            </p>
            <p className="mt-2 text-sm text-slate-500">
              Từ khóa xuất hiện nhiều lần sẽ tự động phóng to nổi bật theo thời gian thực.
            </p>
          </div>
        ) : (
          <div className="flex max-w-5xl flex-wrap items-center justify-center gap-x-6 gap-y-4">
            <AnimatePresence mode="popLayout">
              {aggregatedWords.map((item) => (
                <motion.button
                  key={item.key}
                  layout
                  initial={{ opacity: 0.65, scale: 0.85 }}
                  animate={{ opacity: 1, scale: 1, rotate: item.rotation }}
                  exit={{ opacity: 0, scale: 0.6 }}
                  transition={{ duration: 0.25, ease: "easeOut" }}
                  type="button"
                  onClick={() => handleHideWord(item.key)}
                  style={{
                    fontSize: `${item.fontSizeRem}rem`,
                    color: item.color,
                    textShadow: "0 2px 14px rgba(0, 0, 0, 0.45)",
                  }}
                  className="group relative cursor-pointer select-none rounded-2xl bg-slate-800/45 px-4 py-1.5 font-black leading-none tracking-tight ring-1 ring-white/10 transition hover:bg-slate-800/90"
                  title={`"${item.label}" (${item.count} lượt) — Bấm để ẩn từ này`}
                >
                  <span style={{ color: item.color }}>{item.label}</span>
                  {item.count > 1 && (
                    <span className="ml-1.5 align-super text-xs font-bold text-slate-300">
                      ×{item.count}
                    </span>
                  )}
                  <span className="pointer-events-none absolute -right-2 -top-2 hidden rounded-full bg-rose-600 p-1 text-white shadow group-hover:inline-flex">
                    <EyeOff className="h-3 w-3" />
                  </span>
                </motion.button>
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>
    </div>
  );
}
