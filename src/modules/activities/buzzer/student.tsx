"use client";

import { useEffect, useState } from "react";
import { BellRing, Lock, Trophy } from "lucide-react";
import { pressBuzzerRpc } from "@/lib/data/room-repository";
import { generateId } from "@/lib/utils";
import type { StudentActivityProps } from "../types";

export default function BuzzerStudent({
  participant,
  transport,
  buzzerState,
}: StudentActivityProps) {
  const [pressedRoundId, setPressedRoundId] = useState<string | null>(null);

  useEffect(() => {
    if (buzzerState.status === "idle") {
      setPressedRoundId(null);
    }
  }, [buzzerState.status, buzzerState.roundId]);

  const myPressIndex = buzzerState.presses.findIndex(
    (p) => p.participantId === participant.id
  );
  const myPress = myPressIndex >= 0 ? buzzerState.presses[myPressIndex] : null;
  const hasPressedThisRound =
    Boolean(buzzerState.roundId && pressedRoundId === buzzerState.roundId) || Boolean(myPress);
  const canPress = buzzerState.status === "open" && Boolean(buzzerState.roundId) && !hasPressedThisRound;

  const handlePress = () => {
    if (!canPress || !buzzerState.roundId) return;
    setPressedRoundId(buzzerState.roundId);
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate([40, 30, 80]);
    }
    void pressBuzzerRpc(buzzerState.roundId);
    transport?.emit("buzzer:press", {
      roundId: buzzerState.roundId,
      participantId: participant.id,
      participantName: participant.displayName,
      clientRequestId: generateId(),
    });
  };

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
      <div>
        <span className="inline-block rounded-full bg-rose-500/15 px-3 py-1 text-xs font-bold text-rose-300">
          Chuông giành quyền (Buzzer)
        </span>
        <h2 className="mt-2 text-xl font-extrabold text-white">
          {buzzerState.status === "open"
            ? hasPressedThisRound
              ? "Đã bấm chuông!"
              : "BẤM NGAY!"
            : buzzerState.status === "locked"
            ? "Chuông đã khóa"
            : "Chuẩn bị tinh thần..."}
        </h2>
      </div>

      {/* Giant Tactile Buzzer Button */}
      <button
        type="button"
        onClick={handlePress}
        disabled={!canPress}
        className={`relative flex h-60 w-60 flex-col items-center justify-center rounded-full border-8 shadow-2xl transition active:scale-90 ${
          canPress
            ? "border-rose-300/60 bg-gradient-to-b from-rose-500 to-red-700 text-white shadow-rose-600/50"
            : hasPressedThisRound
            ? "border-emerald-400/50 bg-emerald-600/25 text-emerald-300"
            : "border-slate-700 bg-slate-900 text-slate-500"
        }`}
      >
        {canPress ? (
          <>
            <BellRing className="h-16 w-16" />
            <span className="mt-2 text-2xl font-black tracking-wider">BẤM!</span>
          </>
        ) : hasPressedThisRound ? (
          <>
            <Trophy className="h-14 w-14 text-amber-400" />
            <span className="mt-2 text-2xl font-black text-white">
              {myPress ? `Hạng #${myPressIndex + 1}` : "Đã ghi nhận"}
            </span>
            {myPress && (
              <span className="mt-1 font-mono text-sm font-bold text-emerald-300">
                {myPress.deltaMs} ms
              </span>
            )}
          </>
        ) : (
          <>
            <Lock className="h-12 w-12" />
            <span className="mt-2 text-sm font-bold">Chờ giáo viên mở</span>
          </>
        )}
      </button>

      {buzzerState.presses[0] && (
        <div className="w-full rounded-2xl border border-slate-800 bg-slate-900/90 px-4 py-3 text-sm">
          <span className="text-slate-400">Nhanh nhất hiện tại: </span>
          <strong className="text-amber-400">{buzzerState.presses[0].participantName}</strong>
          <span className="ml-2 font-mono text-xs text-emerald-400">
            ({buzzerState.presses[0].deltaMs} ms)
          </span>
        </div>
      )}
    </div>
  );
}
