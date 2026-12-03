"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Mic,
  MicOff,
  Music,
  Pause,
  Play,
  RotateCcw,
  Timer,
  Volume2,
  X,
} from "lucide-react";
import { ClassroomNoiseMeter } from "@/lib/audio/noise-meter";
import { soundManager } from "@/lib/audio/sound-manager";
import type { TimerSyncPayload } from "@/lib/realtime/types";

interface ClassroomUtilitiesProps {
  showTimer: boolean;
  onCloseTimer: () => void;
  showNoiseMeter: boolean;
  onCloseNoiseMeter: () => void;
  onTimerSyncChange: (payload: TimerSyncPayload) => void;
}

function formatMMSS(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}

export function ClassroomUtilitiesOverlay({
  showTimer,
  onCloseTimer,
  showNoiseMeter,
  onCloseNoiseMeter,
  onTimerSyncChange,
}: ClassroomUtilitiesProps) {
  // ==================== COUNTDOWN TIMER STATE ====================
  const [durationSec, setDurationSec] = useState(180);
  const [remainingSec, setRemainingSec] = useState(180);
  const [running, setRunning] = useState(false);
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const [syncToStudents, setSyncToStudents] = useState(true);
  const [ambientMusic, setAmbientMusic] = useState(false);

  const musicCtxRef = useRef<AudioContext | null>(null);

  // Ambient Focus Music (Web Audio soft chord pad, zero asset download)
  useEffect(() => {
    if (!running || !ambientMusic || !showTimer) {
      if (musicCtxRef.current) {
        musicCtxRef.current.close().catch(() => {});
        musicCtxRef.current = null;
      }
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.035, ctx.currentTime);
    masterGain.connect(ctx.destination);

    // Warm Cmaj7 focus drone
    const freqs = [261.63, 329.63, 392.0, 493.88];
    const oscs = freqs.map((f) => {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(f, ctx.currentTime);
      osc.connect(masterGain);
      osc.start();
      return osc;
    });

    musicCtxRef.current = ctx;

    return () => {
      oscs.forEach((o) => {
        try {
          o.stop();
        } catch {
          // ignore
        }
      });
      ctx.close().catch(() => {});
      musicCtxRef.current = null;
    };
  }, [running, ambientMusic, showTimer]);

  // Countdown tick loop
  useEffect(() => {
    if (!running || !endsAt) return;
    const interval = setInterval(() => {
      const rem = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
      setRemainingSec(rem);
      if (rem <= 0) {
        setRunning(false);
        setEndsAt(null);
        soundManager.playAlarmBell();
        onTimerSyncChange({
          visible: syncToStudents && showTimer,
          running: false,
          endsAt: null,
          remainingSec: 0,
          durationSec,
          label: "Hết giờ!",
        });
      }
    }, 200);
    return () => clearInterval(interval);
  }, [running, endsAt, durationSec, syncToStudents, showTimer, onTimerSyncChange]);

  const emitTimer = (next: {
    visible?: boolean;
    running: boolean;
    endsAt: number | null;
    remainingSec: number;
    durationSec: number;
  }) => {
    onTimerSyncChange({
      visible: next.visible ?? (syncToStudents && showTimer),
      running: next.running,
      endsAt: next.endsAt,
      remainingSec: next.remainingSec,
      durationSec: next.durationSec,
      label: "Thời gian hoạt động",
    });
  };

  const handleToggleRun = () => {
    if (running) {
      setRunning(false);
      setEndsAt(null);
      emitTimer({ running: false, endsAt: null, remainingSec, durationSec });
    } else {
      const base = remainingSec > 0 ? remainingSec : durationSec;
      const nextEnds = Date.now() + base * 1000;
      setRemainingSec(base);
      setEndsAt(nextEnds);
      setRunning(true);
      emitTimer({ running: true, endsAt: nextEnds, remainingSec: base, durationSec });
    }
  };

  const handleSetPreset = (sec: number) => {
    setRunning(false);
    setEndsAt(null);
    setDurationSec(sec);
    setRemainingSec(sec);
    emitTimer({ running: false, endsAt: null, remainingSec: sec, durationSec: sec });
  };

  const handleCloseTimerPanel = () => {
    setRunning(false);
    setEndsAt(null);
    emitTimer({ visible: false, running: false, endsAt: null, remainingSec, durationSec });
    onCloseTimer();
  };

  // ==================== WEB AUDIO NOISE METER STATE ====================
  const [micActive, setMicActive] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [level, setLevel] = useState(0);
  const [sensitivity, setSensitivity] = useState(1.2);
  const [threshold, setThreshold] = useState(72);
  const [isTooLoud, setIsTooLoud] = useState(false);

  const meterRef = useRef<ClassroomNoiseMeter | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const loudSinceRef = useRef<number | null>(null);
  const lastAlarmRef = useRef<number>(0);
  const sensitivityRef = useRef(sensitivity);
  const thresholdRef = useRef(threshold);

  useEffect(() => {
    sensitivityRef.current = sensitivity;
    thresholdRef.current = threshold;
  }, [sensitivity, threshold]);

  const stopMic = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    meterRef.current?.stop();
    meterRef.current = null;
    setMicActive(false);
    setLevel(0);
    setIsTooLoud(false);
    loudSinceRef.current = null;
  };

  useEffect(() => {
    if (!showNoiseMeter) {
      stopMic();
    }
    return () => stopMic();
  }, [showNoiseMeter]);

  const startMic = async () => {
    setMicError(null);
    try {
      const meter = new ClassroomNoiseMeter();
      await meter.start();
      meterRef.current = meter;
      setMicActive(true);

      const historyBars = new Array<number>(32).fill(0);
      let frameCount = 0;

      const drawLoop = () => {
        if (!meterRef.current) return;
        const currentLevel = meterRef.current.readLevel(sensitivityRef.current);
        frameCount += 1;

        // Cập nhật state React ở nhịp nhẹ (~10Hz) trong khi Canvas vẽ đủ 60fps
        if (frameCount % 6 === 0) {
          setLevel(currentLevel);
        }

        const now = performance.now();
        if (currentLevel >= thresholdRef.current) {
          if (loudSinceRef.current === null) loudSinceRef.current = now;
          // Chỉ cảnh báo nếu vượt ngưỡng liên tục > 1.5 giây (tránh tiếng vỗ tay/rơi bút)
          if (now - loudSinceRef.current > 1500) {
            setIsTooLoud(true);
            if (now - lastAlarmRef.current > 4000) {
              lastAlarmRef.current = now;
              soundManager.playAlarmBell();
            }
          }
        } else {
          loudSinceRef.current = null;
          setIsTooLoud(false);
        }

        // Vẽ equalizer 60fps lên HTML5 Canvas
        const canvas = canvasRef.current;
        if (canvas) {
          const ctx = canvas.getContext("2d");
          if (ctx) {
            const w = canvas.width;
            const h = canvas.height;
            ctx.clearRect(0, 0, w, h);

            if (frameCount % 3 === 0) {
              historyBars.shift();
              historyBars.push(currentLevel);
            }

            // Vạch ngưỡng cảnh báo
            const threshY = h - (thresholdRef.current / 100) * h;
            ctx.strokeStyle = "rgba(244, 63, 94, 0.7)";
            ctx.setLineDash([5, 5]);
            ctx.beginPath();
            ctx.moveTo(0, threshY);
            ctx.lineTo(w, threshY);
            ctx.stroke();
            ctx.setLineDash([]);

            const barW = w / historyBars.length - 3;
            historyBars.forEach((val, idx) => {
              const barH = Math.max(4, (val / 100) * (h - 6));
              const x = idx * (barW + 3);
              const y = h - barH;
              ctx.fillStyle =
                val >= thresholdRef.current
                  ? "#f43f5e"
                  : val >= thresholdRef.current * 0.7
                  ? "#fbbf24"
                  : "#34d399";
              ctx.fillRect(x, y, barW, barH);
            });
          }
        }

        rafRef.current = requestAnimationFrame(drawLoop);
      };

      rafRef.current = requestAnimationFrame(drawLoop);
    } catch (err) {
      setMicError(
        err instanceof Error
          ? err.message
          : "Không thể truy cập micro. Hãy cấp quyền Micro trên trình duyệt."
      );
      stopMic();
    }
  };

  if (!showTimer && !showNoiseMeter) return null;

  const timerPct = durationSec > 0 ? Math.round((remainingSec / durationSec) * 100) : 0;

  return (
    <div className="pointer-events-none fixed bottom-20 right-5 z-40 flex flex-col items-end gap-3">
      {/* Floating Countdown Timer */}
      {showTimer && (
        <div className="pointer-events-auto w-80 rounded-3xl border border-indigo-500/40 bg-slate-900/95 p-5 shadow-2xl backdrop-blur-md">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-indigo-300">
              <Timer className="h-4 w-4" />
              Đồng hồ đếm ngược
            </div>
            <button
              type="button"
              onClick={handleCloseTimerPanel}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div
            className={`mt-3 text-center font-mono text-6xl font-black tracking-wider ${
              remainingSec <= 10 && running ? "text-rose-400 animate-pulse" : "text-white"
            }`}
          >
            {formatMMSS(remainingSec)}
          </div>

          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              style={{ width: `${timerPct}%` }}
              className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-sky-400 transition-all duration-200"
            />
          </div>

          <div className="mt-4 grid grid-cols-4 gap-1.5">
            {[60, 180, 300, 600].map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => handleSetPreset(sec)}
                className="rounded-lg bg-slate-800 py-1.5 text-xs font-bold text-slate-300 hover:bg-slate-700 hover:text-white"
              >
                {sec / 60}p
              </button>
            ))}
          </div>

          <div className="mt-4 flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggleRun}
              className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2.5 text-sm font-extrabold text-white ${
                running ? "bg-amber-600 hover:bg-amber-500" : "bg-indigo-600 hover:bg-indigo-500"
              }`}
            >
              {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 fill-current" />}
              {running ? "Tạm dừng" : "Bắt đầu"}
            </button>
            <button
              type="button"
              onClick={() => handleSetPreset(durationSec)}
              className="rounded-xl bg-slate-800 p-2.5 text-slate-300 hover:bg-slate-700 hover:text-white"
              title="Đặt lại"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-slate-800 pt-3 text-[11px] font-semibold text-slate-400">
            <label className="flex cursor-pointer items-center gap-1.5">
              <input
                type="checkbox"
                checked={ambientMusic}
                onChange={(e) => setAmbientMusic(e.target.checked)}
                className="accent-indigo-500"
              />
              <Music className="h-3.5 w-3.5 text-indigo-400" />
              Nhạc nền
            </label>
            <label className="flex cursor-pointer items-center gap-1.5">
              <input
                type="checkbox"
                checked={syncToStudents}
                onChange={(e) => {
                  setSyncToStudents(e.target.checked);
                  emitTimer({
                    visible: e.target.checked,
                    running,
                    endsAt,
                    remainingSec,
                    durationSec,
                  });
                }}
                className="accent-sky-500"
              />
              Hiện trên máy HS
            </label>
          </div>
        </div>
      )}

      {/* Floating Web Audio Noise Meter */}
      {showNoiseMeter && (
        <div
          className={`pointer-events-auto w-80 rounded-3xl border p-5 shadow-2xl backdrop-blur-md transition ${
            isTooLoud
              ? "border-rose-500 bg-rose-950/95 ring-4 ring-rose-500/40"
              : "border-emerald-500/40 bg-slate-900/95"
          }`}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-emerald-300">
              <Volume2 className="h-4 w-4" />
              Thanh đo độ ồn (Local Mic)
            </div>
            <button
              type="button"
              onClick={() => {
                stopMic();
                onCloseNoiseMeter();
              }}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-3 overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 p-2">
            <canvas ref={canvasRef} width={270} height={84} className="w-full" />
          </div>

          <div className="mt-2.5 flex items-center justify-between text-xs font-bold">
            <span className={isTooLoud ? "text-rose-300 animate-pulse" : "text-slate-300"}>
              {isTooLoud ? "QUÁ ỒN! Cả lớp giữ trật tự!" : micActive ? "Đang đo trực tiếp..." : "Micro đang tắt"}
            </span>
            <span className="font-mono text-base font-black text-white">{level} dB*</span>
          </div>

          {micError && (
            <div className="mt-2.5 flex items-start gap-2 rounded-xl bg-rose-500/15 p-2.5 text-[11px] text-rose-300">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{micError}</span>
            </div>
          )}

          <div className="mt-3 space-y-2 text-[11px] text-slate-400">
            <div className="flex items-center justify-between gap-2">
              <span>Độ nhạy micro</span>
              <input
                type="range"
                min={0.5}
                max={2.5}
                step={0.1}
                value={sensitivity}
                onChange={(e) => setSensitivity(Number(e.target.value))}
                className="w-32 accent-emerald-400"
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <span>Ngưỡng cảnh báo ({threshold})</span>
              <input
                type="range"
                min={35}
                max={95}
                step={5}
                value={threshold}
                onChange={(e) => setThreshold(Number(e.target.value))}
                className="w-32 accent-rose-400"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={micActive ? stopMic : startMic}
            className={`mt-3.5 inline-flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-extrabold text-white ${
              micActive ? "bg-rose-600 hover:bg-rose-500" : "bg-emerald-600 hover:bg-emerald-500"
            }`}
          >
            {micActive ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            {micActive ? "Tắt Micro" : "Bật Micro đo độ ồn"}
          </button>
        </div>
      )}
    </div>
  );
}
