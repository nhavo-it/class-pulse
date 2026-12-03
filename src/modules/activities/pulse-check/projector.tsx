"use client";

import { useMemo } from "react";
import { motion } from "framer-motion";
import { Activity, RotateCcw, Sparkles } from "lucide-react";
import type { PulseLevel } from "@/lib/realtime/types";
import { generateId } from "@/lib/utils";
import type { ProjectorActivityProps } from "../types";

const LEVELS: Array<{
  id: PulseLevel;
  label: string;
  desc: string;
  barCls: string;
  cardCls: string;
  dotCls: string;
}> = [
  {
    id: "green",
    label: "Hiểu rõ",
    desc: "Sẵn sàng sang phần tiếp theo",
    barCls: "bg-emerald-500",
    cardCls: "border-emerald-500/40 bg-emerald-950/30",
    dotCls: "bg-emerald-400",
  },
  {
    id: "yellow",
    label: "Hơi mơ hồ",
    desc: "Cần thêm ví dụ minh họa",
    barCls: "bg-amber-400",
    cardCls: "border-amber-400/40 bg-amber-950/30",
    dotCls: "bg-amber-400",
  },
  {
    id: "red",
    label: "Chưa hiểu",
    desc: "Cần giảng lại chậm hơn",
    barCls: "bg-rose-500",
    cardCls: "border-rose-500/40 bg-rose-950/30",
    dotCls: "bg-rose-400",
  },
];

export default function PulseCheckProjector({
  pulseState,
  onPulseStateChange,
  onlineStudents,
}: ProjectorActivityProps) {
  const stats = useMemo(() => {
    const counts: Record<PulseLevel, number> = { green: 0, yellow: 0, red: 0 };
    Object.values(pulseState.votes).forEach((lvl) => {
      counts[lvl] += 1;
    });
    const total = counts.green + counts.yellow + counts.red;
    return {
      counts,
      total,
      pct: {
        green: total ? Math.round((counts.green / total) * 100) : 0,
        yellow: total ? Math.round((counts.yellow / total) * 100) : 0,
        red: total ? Math.round((counts.red / total) * 100) : 0,
      },
    };
  }, [pulseState.votes]);

  const handleReset = () => {
    onPulseStateChange({
      roundId: generateId(),
      prompt: pulseState.prompt,
      votes: {},
    });
  };

  const handleSimulate = () => {
    const simulated: Record<string, PulseLevel> = { ...pulseState.votes };
    const pool: PulseLevel[] = ["green", "green", "green", "yellow", "yellow", "red"];
    for (let i = 0; i < 18; i += 1) {
      simulated[`sim-${i}`] = pool[Math.floor(Math.random() * pool.length)];
    }
    onPulseStateChange({ ...pulseState, votes: simulated });
  };

  return (
    <div className="mx-auto flex h-full max-w-6xl flex-col justify-between gap-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-slate-800 bg-slate-900/85 px-6 py-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-emerald-400">
            <Activity className="h-3.5 w-3.5" />
            Đèn tín hiệu hiểu bài (Pulse Check)
          </div>
          <h2 className="mt-1 text-2xl font-black text-white sm:text-3xl">
            {pulseState.prompt}
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <div className="rounded-xl bg-slate-950 px-4 py-2 text-sm font-bold text-slate-300 ring-1 ring-slate-800">
            Đã bấm: <span className="text-white">{stats.total}</span>
            {onlineStudents.length > 0 && ` / ${onlineStudents.length}`}
          </div>
          <button
            type="button"
            onClick={handleSimulate}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-bold text-slate-200 hover:bg-slate-700"
          >
            <Sparkles className="h-4 w-4 text-amber-400" />
            Mô phỏng
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-500"
          >
            <RotateCcw className="h-4 w-4" />
            Đo lượt mới
          </button>
        </div>
      </div>

      {/* Stacked Live Percentage Bar */}
      <div className="rounded-3xl border border-slate-800 bg-slate-900/70 p-6">
        <div className="flex h-12 w-full overflow-hidden rounded-2xl bg-slate-950 p-1 ring-1 ring-slate-800">
          {stats.total === 0 ? (
            <div className="flex w-full items-center justify-center text-sm font-semibold text-slate-500">
              Đang chờ tín hiệu từ điện thoại học sinh...
            </div>
          ) : (
            LEVELS.map((lvl) => {
              const pct = stats.pct[lvl.id];
              if (pct === 0) return null;
              return (
                <motion.div
                  key={lvl.id}
                  layout
                  initial={{ width: 0 }}
                  animate={{ width: `${pct}%` }}
                  transition={{ type: "spring", stiffness: 200, damping: 24 }}
                  className={`flex items-center justify-center text-sm font-black text-slate-950 first:rounded-l-xl last:rounded-r-xl ${lvl.barCls}`}
                >
                  {pct >= 10 ? `${pct}%` : ""}
                </motion.div>
              );
            })
          )}
        </div>
      </div>

      {/* 3 Giant High-Contrast Cards */}
      <div className="grid flex-1 gap-5 md:grid-cols-3">
        {LEVELS.map((lvl) => {
          const pct = stats.pct[lvl.id];
          const count = stats.counts[lvl.id];
          return (
            <div
              key={lvl.id}
              className={`flex flex-col justify-between rounded-3xl border p-6 ${lvl.cardCls}`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className={`h-5 w-5 rounded-full ${lvl.dotCls} shadow-lg`} />
                  <h3 className="text-2xl font-black text-white">{lvl.label}</h3>
                </div>
                <span className="rounded-xl bg-slate-950/60 px-3 py-1 font-mono text-lg font-extrabold text-white">
                  {count}
                </span>
              </div>

              <div className="my-6 text-center">
                <div className="font-mono text-6xl font-black text-white">{pct}%</div>
                <p className="mt-2 text-sm font-medium text-slate-300">{lvl.desc}</p>
              </div>

              <div className="h-3 w-full overflow-hidden rounded-full bg-slate-950/80">
                <motion.div
                  animate={{ width: `${pct}%` }}
                  transition={{ type: "spring", stiffness: 180, damping: 22 }}
                  className={`h-full rounded-full ${lvl.barCls}`}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
