"use client";

import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, CheckCircle2, Send } from "lucide-react";
import type { StudentActivityProps } from "../types";

export default function SliderRankingStudent({
  participant,
  transport,
  scaleConfig,
}: StudentActivityProps) {
  const [sliderValues, setSliderValues] = useState<Record<string, number>>({});
  const [order, setOrder] = useState<string[]>([]);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    const initialSliders: Record<string, number> = {};
    const mid = Math.round((scaleConfig.min + scaleConfig.max) / 2);
    scaleConfig.items.forEach((it) => {
      initialSliders[it.id] = mid;
    });
    setSliderValues(initialSliders);
    setOrder(scaleConfig.items.map((it) => it.id));
    setSubmitted(false);
  }, [scaleConfig.items, scaleConfig.mode, scaleConfig.min, scaleConfig.max]);

  const moveItem = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= order.length) return;
    const next = [...order];
    [next[idx], next[target]] = [next[target], next[idx]];
    setOrder(next);
    setSubmitted(false);
  };

  const handleSubmit = () => {
    transport?.emit("scale:submitted", {
      submission: {
        participantId: participant.id,
        mode: scaleConfig.mode,
        sliderValues: scaleConfig.mode === "slider" ? sliderValues : undefined,
        rankingOrder: scaleConfig.mode === "ranking" ? order : undefined,
        submittedAt: Date.now(),
      },
    });
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate(20);
    }
    setSubmitted(true);
  };

  return (
    <div className="flex flex-1 flex-col justify-between gap-4">
      <div className="rounded-3xl border border-slate-800 bg-slate-900/90 p-5">
        <span className="inline-block rounded-full bg-cyan-500/15 px-3 py-1 text-xs font-bold text-cyan-300">
          {scaleConfig.mode === "slider" ? "Thang đo đánh giá" : "Xếp hạng ưu tiên"}
        </span>
        <h2 className="mt-2.5 text-lg font-extrabold text-white">{scaleConfig.prompt}</h2>

        {scaleConfig.mode === "slider" ? (
          <div className="mt-5 space-y-5">
            {scaleConfig.items.map((item) => {
              const val = sliderValues[item.id] ?? 5;
              return (
                <div key={item.id} className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-slate-200">{item.label}</span>
                    <span className="rounded-lg bg-cyan-500/20 px-2.5 py-0.5 font-mono text-base font-black text-cyan-300">
                      {val}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={scaleConfig.min}
                    max={scaleConfig.max}
                    value={val}
                    onChange={(e) => {
                      setSliderValues((prev) => ({
                        ...prev,
                        [item.id]: Number(e.target.value),
                      }));
                      setSubmitted(false);
                    }}
                    className="h-3 w-full cursor-pointer accent-cyan-400"
                  />
                </div>
              );
            })}
          </div>
        ) : (
          <div className="mt-5 space-y-2.5">
            <p className="text-xs text-slate-400">
              Bấm mũi tên để đưa phương án bạn ưu tiên nhất lên vị trí #1
            </p>
            {order.map((itemId, idx) => {
              const item = scaleConfig.items.find((it) => it.id === itemId);
              if (!item) return null;
              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-950 p-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-xs font-black text-white">
                      #{idx + 1}
                    </span>
                    <span className="truncate text-sm font-bold text-white">{item.label}</span>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => moveItem(idx, -1)}
                      disabled={idx === 0}
                      className="rounded-lg bg-slate-800 p-2 text-slate-200 active:bg-slate-700 disabled:opacity-30"
                      aria-label="Lên trên"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveItem(idx, 1)}
                      disabled={idx === order.length - 1}
                      className="rounded-lg bg-slate-800 p-2 text-slate-200 active:bg-slate-700 disabled:opacity-30"
                      aria-label="Xuống dưới"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={handleSubmit}
        className={`flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl px-5 py-4 text-base font-extrabold text-white shadow-lg transition active:scale-[0.98] ${
          submitted
            ? "bg-emerald-600"
            : "bg-gradient-to-r from-cyan-500 to-indigo-600"
        }`}
      >
        {submitted ? (
          <>
            <CheckCircle2 className="h-5 w-5" />
            Đã gửi đánh giá (bấm lại để cập nhật)
          </>
        ) : (
          <>
            <Send className="h-5 w-5" />
            Gửi kết quả lên màn chiếu
          </>
        )}
      </button>
    </div>
  );
}
