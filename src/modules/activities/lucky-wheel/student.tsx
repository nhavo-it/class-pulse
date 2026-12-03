"use client";

import { useEffect, useState } from "react";
import { Dices, Sparkles, Trophy } from "lucide-react";
import type { StudentActivityProps } from "../types";

export default function LuckyWheelStudent({
  participant,
  transport,
}: StudentActivityProps) {
  const [status, setStatus] = useState<"idle" | "spinning" | "result">("idle");
  const [winnerName, setWinnerName] = useState<string | null>(null);

  useEffect(() => {
    if (!transport) return;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const unsub = transport.on("wheel:spin", (payload) => {
      setStatus("spinning");
      setWinnerName(null);
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        setStatus("result");
        setWinnerName(payload.winnerName);
        if (
          payload.winnerName.toLowerCase() === participant.displayName.toLowerCase() &&
          typeof navigator !== "undefined" &&
          "vibrate" in navigator
        ) {
          navigator.vibrate([120, 60, 180]);
        }
      }, payload.durationMs);
    });

    return () => {
      if (timer) clearTimeout(timer);
      unsub();
    };
  }, [transport, participant.displayName]);

  const isMe =
    winnerName !== null &&
    winnerName.trim().toLowerCase() === participant.displayName.trim().toLowerCase();

  return (
    <div className="flex flex-1 flex-col items-center justify-center text-center">
      <div className="w-full rounded-3xl border border-slate-800 bg-slate-900/90 p-8">
        {status === "spinning" ? (
          <>
            <div className="mx-auto flex h-20 w-20 animate-spin items-center justify-center rounded-full bg-amber-500/20 text-amber-400">
              <Dices className="h-10 w-10" />
            </div>
            <h2 className="mt-6 text-2xl font-extrabold text-white">Vòng quay đang quay!</h2>
            <p className="mt-2 text-sm text-slate-400">
              Hướng mắt lên màn hình chiếu để xem ai là người may mắn...
            </p>
          </>
        ) : status === "result" && winnerName ? (
          <>
            <div
              className={`mx-auto flex h-20 w-20 items-center justify-center rounded-3xl ${
                isMe ? "bg-emerald-500/20 text-emerald-400" : "bg-amber-500/20 text-amber-400"
              }`}
            >
              <Trophy className="h-10 w-10" />
            </div>
            <p className="mt-5 text-xs font-bold uppercase tracking-widest text-amber-400">
              {isMe ? "Chính là bạn!" : "Kết quả vòng quay"}
            </p>
            <h2 className="mt-2 text-3xl font-black text-white">{winnerName}</h2>
            <p className="mt-2 text-sm text-slate-400">
              {isMe
                ? "Chúc mừng bạn đã được chọn! Hãy chuẩn bị trả lời nhé."
                : "Chờ lượt quay tiếp theo từ giáo viên."}
            </p>
          </>
        ) : (
          <>
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-amber-500/15 text-amber-400">
              <Sparkles className="h-10 w-10" />
            </div>
            <h2 className="mt-6 text-2xl font-extrabold text-white">Vòng quay may mắn</h2>
            <p className="mt-2 text-sm text-slate-400">
              Giáo viên đang chuẩn bị vòng quay trên màn hình chiếu. Chúc bạn may mắn!
            </p>
          </>
        )}
      </div>
    </div>
  );
}
