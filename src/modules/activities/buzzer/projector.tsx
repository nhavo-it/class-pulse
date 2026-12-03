"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { BellRing, Lock, Play, RotateCcw, ShieldCheck, Zap } from "lucide-react";
import { openBuzzerRoundDb } from "@/lib/data/room-repository";
import type { ProjectorActivityProps } from "../types";

export default function BuzzerProjector({
  room,
  buzzerState,
  onBuzzerStateChange,
  onlineStudents,
}: ProjectorActivityProps) {
  const [autoLockOnFirst, setAutoLockOnFirst] = useState(false);

  const handleOpenRound = async () => {
    const round = await openBuzzerRoundDb(room.id);
    onBuzzerStateChange({
      roundId: round.roundId,
      status: "open",
      unlockedAt: round.unlockedAt,
      presses: [],
    });
  };

  const handleLockRound = () => {
    onBuzzerStateChange({
      ...buzzerState,
      status: "locked",
    });
  };

  const handleResetIdle = () => {
    onBuzzerStateChange({
      roundId: null,
      status: "idle",
      unlockedAt: null,
      presses: [],
    });
  };

  const winner = buzzerState.presses[0] ?? null;

  return (
    <div className="mx-auto flex h-full max-w-5xl flex-col justify-between gap-6">
      {/* Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-slate-800 bg-slate-900/85 px-6 py-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-rose-400">
            <BellRing className="h-3.5 w-3.5" />
            Nút bấm giành quyền (Buzzer) • Chính xác đến mili-giây
          </div>
          <h2 className="mt-1 text-2xl font-black text-white">
            {buzzerState.status === "open"
              ? "CHUÔNG ĐANG MỞ — Ai bấm nhanh nhất?"
              : buzzerState.status === "locked"
              ? "Đã khóa chuông"
              : "Sẵn sàng mở vòng bấm chuông mới"}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label className="hidden items-center gap-2 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-300 sm:flex">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            Chống bấm sớm & giả mạo đồng hồ
          </label>
          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-300">
            <input
              type="checkbox"
              checked={autoLockOnFirst}
              onChange={(e) => setAutoLockOnFirst(e.target.checked)}
              className="h-4 w-4 accent-rose-500"
            />
            Chỉ lấy 1 người
          </label>
        </div>
      </div>

      {/* Main Winner Spotlight & Top 5 Ranking */}
      <div className="grid flex-1 gap-6 md:grid-cols-[1.2fr_1fr]">
        <div className="flex flex-col items-center justify-center rounded-3xl border border-slate-800 bg-gradient-to-b from-slate-900/90 to-slate-950 p-8 text-center">
          {winner ? (
            <motion.div
              key={winner.participantId}
              initial={{ scale: 0.75, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: "spring", stiffness: 320, damping: 20 }}
              className="w-full"
            >
              <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-rose-500/20 text-rose-400 ring-2 ring-rose-500/50">
                <Zap className="h-10 w-10 fill-current" />
              </div>
              <p className="mt-4 text-xs font-bold uppercase tracking-widest text-amber-400">
                Người bấm nhanh nhất (#1)
              </p>
              <h3 className="mt-2 text-5xl font-black text-white">{winner.participantName}</h3>
              <div className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-emerald-500/15 px-5 py-2 font-mono text-2xl font-black text-emerald-300">
                {winner.deltaMs} ms
              </div>
            </motion.div>
          ) : (
            <div>
              <div
                className={`mx-auto flex h-28 w-28 items-center justify-center rounded-full ${
                  buzzerState.status === "open"
                    ? "animate-pulse bg-rose-600/25 text-rose-400 ring-4 ring-rose-500/40"
                    : "bg-slate-800 text-slate-500"
                }`}
              >
                <BellRing className="h-12 w-12" />
              </div>
              <p className="mt-5 text-xl font-bold text-slate-300">
                {buzzerState.status === "open"
                  ? `Đang chờ ${onlineStudents.length || "các"} học sinh bấm chuông...`
                  : "Bấm nút 'Mở chuông' bên dưới để bắt đầu lượt giành quyền"}
              </p>
            </div>
          )}

          {/* Action Buttons */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            {buzzerState.status !== "open" ? (
              <button
                type="button"
                onClick={handleOpenRound}
                className="inline-flex items-center gap-2.5 rounded-2xl bg-gradient-to-r from-rose-600 to-amber-500 px-8 py-4 text-lg font-black text-white shadow-xl shadow-rose-600/30 transition hover:brightness-110 active:scale-95"
              >
                <Play className="h-5 w-5 fill-current" />
                Mở chuông ngay
              </button>
            ) : (
              <button
                type="button"
                onClick={handleLockRound}
                className="inline-flex items-center gap-2 rounded-2xl bg-slate-800 px-6 py-4 text-base font-extrabold text-white hover:bg-slate-700"
              >
                <Lock className="h-5 w-5 text-amber-400" />
                Khóa chuông
              </button>
            )}

            <button
              type="button"
              onClick={handleResetIdle}
              className="inline-flex items-center gap-2 rounded-2xl border border-slate-700 bg-slate-900 px-5 py-4 text-base font-bold text-slate-300 hover:bg-slate-800 hover:text-white"
            >
              <RotateCcw className="h-5 w-5" />
              Reset
            </button>
          </div>
        </div>

        {/* Right: Top 5 Order Table */}
        <aside className="flex flex-col rounded-3xl border border-slate-800 bg-slate-900/80 p-6">
          <h3 className="text-base font-extrabold text-white">
            Thứ tự bấm nhanh nhất ({buzzerState.presses.length})
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Ghi nhận theo thời gian server (`clock_timestamp`)
          </p>

          <div className="mt-4 flex-1 space-y-2.5 overflow-y-auto">
            {(autoLockOnFirst ? buzzerState.presses.slice(0, 1) : buzzerState.presses.slice(0, 8)).map(
              (press, idx) => {
                const gapMs = winner ? press.deltaMs - winner.deltaMs : 0;
                return (
                  <motion.div
                    key={press.participantId}
                    initial={{ opacity: 0, x: 16 }}
                    animate={{ opacity: 1, x: 0 }}
                    className={`flex items-center justify-between rounded-2xl border px-4 py-3 ${
                      idx === 0
                        ? "border-amber-400/50 bg-amber-500/15"
                        : "border-slate-800 bg-slate-950/70"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={`flex h-8 w-8 items-center justify-center rounded-lg text-sm font-black ${
                          idx === 0 ? "bg-amber-400 text-slate-950" : "bg-slate-800 text-slate-300"
                        }`}
                      >
                        #{idx + 1}
                      </span>
                      <span className="font-bold text-white">{press.participantName}</span>
                    </div>
                    <span className="font-mono text-sm font-extrabold text-emerald-400">
                      {idx === 0 ? `${press.deltaMs} ms` : `+${gapMs} ms`}
                    </span>
                  </motion.div>
                );
              }
            )}
            {buzzerState.presses.length === 0 && (
              <div className="flex h-40 items-center justify-center text-sm text-slate-500">
                Chưa có lượt bấm nào
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
