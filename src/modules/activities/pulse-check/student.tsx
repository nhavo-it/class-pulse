"use client";

import { useEffect, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import type { PulseLevel } from "@/lib/realtime/types";
import type { StudentActivityProps } from "../types";

const OPTIONS: Array<{
  level: PulseLevel;
  title: string;
  subtitle: string;
  activeCls: string;
  idleCls: string;
  dotCls: string;
}> = [
  {
    level: "green",
    title: "Hiểu rõ",
    subtitle: "Em nắm chắc phần này rồi!",
    activeCls: "border-emerald-400 bg-emerald-500/25 ring-2 ring-emerald-400",
    idleCls: "border-slate-800 bg-slate-900/90",
    dotCls: "bg-emerald-400",
  },
  {
    level: "yellow",
    title: "Hơi mơ hồ",
    subtitle: "Thầy/Cô cho thêm ví dụ nhé",
    activeCls: "border-amber-400 bg-amber-500/25 ring-2 ring-amber-400",
    idleCls: "border-slate-800 bg-slate-900/90",
    dotCls: "bg-amber-400",
  },
  {
    level: "red",
    title: "Chưa hiểu",
    subtitle: "Em cần giảng lại chậm hơn",
    activeCls: "border-rose-400 bg-rose-500/25 ring-2 ring-rose-400",
    idleCls: "border-slate-800 bg-slate-900/90",
    dotCls: "bg-rose-400",
  },
];

export default function PulseCheckStudent({
  participant,
  transport,
  pulseState,
}: StudentActivityProps) {
  const [selected, setSelected] = useState<PulseLevel | null>(null);
  const [lockedUntil, setLockedUntil] = useState(0);

  // Reset lựa chọn khi giáo viên mở lượt đo mới
  useEffect(() => {
    setSelected(null);
  }, [pulseState.roundId]);

  const handleVote = (level: PulseLevel) => {
    const now = Date.now();
    if (now < lockedUntil && level !== selected) return;

    setSelected(level);
    setLockedUntil(now + 1200);
    transport?.emit("pulse:vote", {
      roundId: pulseState.roundId,
      participantId: participant.id,
      level,
      ts: now,
    });

    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate(20);
    }
  };

  return (
    <div className="flex flex-1 flex-col justify-center gap-4">
      <div className="text-center">
        <span className="inline-block rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-300">
          Đèn tín hiệu hiểu bài
        </span>
        <h2 className="mt-2.5 text-xl font-extrabold text-white">{pulseState.prompt}</h2>
        <p className="mt-1 text-xs text-slate-400">
          Bấm chọn trạng thái hiện tại của bạn (có thể đổi bất cứ lúc nào)
        </p>
      </div>

      <div className="mt-2 space-y-3.5">
        {OPTIONS.map((opt) => {
          const isSelected = selected === opt.level;
          return (
            <button
              key={opt.level}
              type="button"
              onClick={() => handleVote(opt.level)}
              className={`flex min-h-[88px] w-full items-center justify-between rounded-3xl border px-5 py-4 text-left transition active:scale-[0.98] ${
                isSelected ? opt.activeCls : opt.idleCls
              }`}
            >
              <div className="flex items-center gap-4">
                <span className={`h-6 w-6 shrink-0 rounded-full ${opt.dotCls} shadow-lg`} />
                <div>
                  <div className="text-xl font-black text-white">{opt.title}</div>
                  <div className="text-xs font-medium text-slate-300">{opt.subtitle}</div>
                </div>
              </div>
              {isSelected && <CheckCircle2 className="h-7 w-7 shrink-0 text-white" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
