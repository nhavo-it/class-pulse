"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { ListOrdered, Plus, RotateCcw, SlidersHorizontal, Trash2 } from "lucide-react";
import type { ScaleMode } from "@/lib/realtime/types";
import { generateId } from "@/lib/utils";
import type { ProjectorActivityProps } from "../types";

export default function SliderRankingProjector({
  scaleConfig,
  onScaleConfigChange,
  scaleSubmissions,
  onResetScaleSubmissions,
}: ProjectorActivityProps) {
  const [newItemLabel, setNewItemLabel] = useState("");
  const submissionsList = useMemo(
    () => Object.values(scaleSubmissions).filter((s) => s.mode === scaleConfig.mode),
    [scaleSubmissions, scaleConfig.mode]
  );

  // Tính trung bình cho Slider mode
  const sliderAverages = useMemo(() => {
    return scaleConfig.items.map((item) => {
      const values = submissionsList
        .map((s) => s.sliderValues?.[item.id])
        .filter((v): v is number => typeof v === "number");
      const avg =
        values.length > 0 ? values.reduce((a, b) => a + b, 0) / values.length : 0;
      return { ...item, avg: Number(avg.toFixed(1)), count: values.length };
    });
  }, [scaleConfig.items, submissionsList]);

  // Tính điểm Borda Count cho Ranking mode (hạng 1 được N điểm, hạng cuối 1 điểm)
  const rankingResults = useMemo(() => {
    const n = scaleConfig.items.length;
    const scoreMap = new Map<string, number>();
    scaleConfig.items.forEach((it) => scoreMap.set(it.id, 0));

    submissionsList.forEach((sub) => {
      sub.rankingOrder?.forEach((itemId, idx) => {
        const pts = Math.max(1, n - idx);
        scoreMap.set(itemId, (scoreMap.get(itemId) ?? 0) + pts);
      });
    });

    const maxScore = Math.max(1, ...Array.from(scoreMap.values()));
    return scaleConfig.items
      .map((item) => ({
        ...item,
        bordaScore: scoreMap.get(item.id) ?? 0,
        pct: Math.round(((scoreMap.get(item.id) ?? 0) / maxScore) * 100),
      }))
      .sort((a, b) => b.bordaScore - a.bordaScore);
  }, [scaleConfig.items, submissionsList]);

  const handleSwitchMode = (mode: ScaleMode) => {
    onScaleConfigChange({
      ...scaleConfig,
      mode,
      prompt:
        mode === "slider"
          ? "Đánh giá mức độ đồng ý (1 = Hoàn toàn không, 10 = Rất đồng ý)"
          : "Sắp xếp thứ tự ưu tiên các chủ đề ôn tập tuần tới",
    });
  };

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItemLabel.trim() || scaleConfig.items.length >= 6) return;
    onScaleConfigChange({
      ...scaleConfig,
      items: [...scaleConfig.items, { id: generateId(), label: newItemLabel.trim() }],
    });
    setNewItemLabel("");
  };

  const handleRemoveItem = (id: string) => {
    if (scaleConfig.items.length <= 2) return;
    onScaleConfigChange({
      ...scaleConfig,
      items: scaleConfig.items.filter((it) => it.id !== id),
    });
  };

  return (
    <div className="mx-auto grid h-full max-w-6xl gap-6 lg:grid-cols-[1fr_320px]">
      {/* Left: Live Chart Visualization */}
      <div className="flex flex-col gap-5 rounded-3xl border border-slate-800 bg-slate-900/80 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-cyan-400">
              {scaleConfig.mode === "slider" ? "Thang đo mức độ (Slider)" : "Xếp hạng ưu tiên (Borda Ranking)"} • {submissionsList.length} phản hồi
            </span>
            <h2 className="mt-1 text-2xl font-black text-white">{scaleConfig.prompt}</h2>
          </div>

          <div className="flex rounded-xl bg-slate-950 p-1 ring-1 ring-slate-800">
            <button
              type="button"
              onClick={() => handleSwitchMode("slider")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold ${
                scaleConfig.mode === "slider"
                  ? "bg-cyan-600 text-white"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Thang đo
            </button>
            <button
              type="button"
              onClick={() => handleSwitchMode("ranking")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold ${
                scaleConfig.mode === "ranking"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <ListOrdered className="h-3.5 w-3.5" />
              Xếp hạng
            </button>
          </div>
        </div>

        <div className="flex flex-1 flex-col justify-center space-y-5">
          {scaleConfig.mode === "slider"
            ? sliderAverages.map((row) => {
                const widthPct =
                  row.count > 0
                    ? Math.round(((row.avg - scaleConfig.min) / (scaleConfig.max - scaleConfig.min)) * 100)
                    : 0;
                return (
                  <div key={row.id} className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-lg font-bold text-white">{row.label}</span>
                      <span className="font-mono text-2xl font-black text-cyan-400">
                        {row.count > 0 ? `${row.avg} / ${scaleConfig.max}` : "—"}
                      </span>
                    </div>
                    <div className="h-5 w-full overflow-hidden rounded-full bg-slate-950 ring-1 ring-slate-800">
                      <motion.div
                        animate={{ width: `${Math.max(row.count > 0 ? 6 : 0, widthPct)}%` }}
                        transition={{ type: "spring", stiffness: 180, damping: 22 }}
                        className="h-full rounded-full bg-gradient-to-r from-sky-500 to-cyan-400"
                      />
                    </div>
                  </div>
                );
              })
            : rankingResults.map((row, idx) => (
                <motion.div
                  key={row.id}
                  layout
                  transition={{ type: "spring", stiffness: 240, damping: 24 }}
                  className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span
                        className={`flex h-9 w-9 items-center justify-center rounded-xl text-base font-black ${
                          idx === 0
                            ? "bg-amber-400 text-slate-950"
                            : "bg-slate-800 text-slate-200"
                        }`}
                      >
                        #{idx + 1}
                      </span>
                      <span className="text-lg font-bold text-white">{row.label}</span>
                    </div>
                    <span className="font-mono text-lg font-black text-indigo-400">
                      {row.bordaScore} điểm
                    </span>
                  </div>
                  <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-900">
                    <motion.div
                      animate={{ width: `${submissionsList.length > 0 ? Math.max(8, row.pct) : 0}%` }}
                      className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-400"
                    />
                  </div>
                </motion.div>
              ))}
        </div>
      </div>

      {/* Right: Items Editor */}
      <aside className="flex flex-col gap-4 rounded-3xl border border-slate-800 bg-slate-900/80 p-5">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-white">Tiêu chí / Phương án</h3>
          <button
            type="button"
            onClick={onResetScaleSubmissions}
            className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1.5 text-xs font-bold text-slate-300 hover:bg-slate-700"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset phiếu
          </button>
        </div>

        <div className="flex-1 space-y-2 overflow-y-auto">
          {scaleConfig.items.map((item, idx) => (
            <div
              key={item.id}
              className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950 px-3 py-2.5 text-sm text-slate-200"
            >
              <span className="truncate font-semibold">
                {idx + 1}. {item.label}
              </span>
              <button
                type="button"
                onClick={() => handleRemoveItem(item.id)}
                disabled={scaleConfig.items.length <= 2}
                className="text-slate-500 hover:text-rose-400 disabled:opacity-30"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>

        <form onSubmit={handleAddItem} className="flex gap-2">
          <input
            value={newItemLabel}
            onChange={(e) => setNewItemLabel(e.target.value)}
            placeholder="Thêm phương án (tối đa 6)..."
            className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white outline-none"
          />
          <button
            type="submit"
            disabled={scaleConfig.items.length >= 6}
            className="rounded-xl bg-cyan-600 px-3 py-2 text-white hover:bg-cyan-500 disabled:opacity-40"
          >
            <Plus className="h-4 w-4" />
          </button>
        </form>
      </aside>
    </div>
  );
}
