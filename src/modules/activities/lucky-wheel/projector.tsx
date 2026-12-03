"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import confetti from "canvas-confetti";
import * as XLSX from "xlsx";
import {
  FileSpreadsheet,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
  Users,
  X,
} from "lucide-react";
import { soundManager } from "@/lib/audio/sound-manager";
import {
  DEFAULT_WHEEL_NAMES,
  getDemoWheelNames,
  saveDemoWheelNames,
} from "@/lib/realtime/demo-store";
import { generateId } from "@/lib/utils";
import type { ProjectorActivityProps } from "../types";

const SLICE_PALETTE = [
  "#6366f1",
  "#0ea5e9",
  "#10b981",
  "#f59e0b",
  "#ec4899",
  "#8b5cf6",
  "#14b8a6",
  "#f43f5e",
];

function parseMultilineNames(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

export default function LuckyWheelProjector({
  room,
  transport,
  onlineStudents,
}: ProjectorActivityProps) {
  const [names, setNames] = useState<string[]>(DEFAULT_WHEEL_NAMES);
  const [rawText, setRawText] = useState(DEFAULT_WHEEL_NAMES.join("\n"));
  const [excludeWinner, setExcludeWinner] = useState(true);
  const [winnersHistory, setWinnersHistory] = useState<string[]>([]);
  const [spinning, setSpinning] = useState(false);
  const [winnerModal, setWinnerModal] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const angleRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const lastSliceIdxRef = useRef(-1);

  useEffect(() => {
    const saved = getDemoWheelNames(room.id);
    setNames(saved);
    setRawText(saved.join("\n"));
  }, [room.id]);

  // Vẽ vòng quay 60fps trên HTML5 Canvas 2D (tối ưu máy chiếu HiDPI)
  const drawWheel = useCallback((currentAngle: number, items: string[]) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const size = Math.min(canvas.parentElement?.clientWidth || 480, 520);
    if (canvas.width !== size * dpr || canvas.height !== size * dpr) {
      canvas.width = size * dpr;
      canvas.height = size * dpr;
      canvas.style.width = `${size}px`;
      canvas.style.height = `${size}px`;
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, size, size);

    const cx = size / 2;
    const cy = size / 2;
    const radius = size / 2 - 18;
    const count = Math.max(items.length, 1);
    const sliceArc = (Math.PI * 2) / count;

    // Viền ngoài phát sáng nhẹ
    ctx.beginPath();
    ctx.arc(cx, cy, radius + 8, 0, Math.PI * 2);
    ctx.fillStyle = "#1e293b";
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#38bdf8";
    ctx.stroke();

    for (let i = 0; i < count; i += 1) {
      const startAngle = currentAngle + i * sliceArc;
      const endAngle = startAngle + sliceArc;

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, radius, startAngle, endAngle);
      ctx.closePath();
      ctx.fillStyle = SLICE_PALETTE[i % SLICE_PALETTE.length];
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#0f172a";
      ctx.stroke();

      // Vẽ tên học sinh sắc nét
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(startAngle + sliceArc / 2);
      ctx.textAlign = "right";
      ctx.fillStyle = "#ffffff";
      const fontSize = count > 24 ? 11 : count > 14 ? 13 : 16;
      ctx.font = `700 ${fontSize}px system-ui, -apple-system, sans-serif`;
      const label = items[i] || "Trống";
      const truncated = label.length > 20 ? `${label.slice(0, 18)}…` : label;
      ctx.fillText(truncated, radius - 16, fontSize / 3);
      ctx.restore();
    }

    // Tâm vòng quay
    ctx.beginPath();
    ctx.arc(cx, cy, 28, 0, Math.PI * 2);
    ctx.fillStyle = "#0f172a";
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#f8fafc";
    ctx.stroke();

    // Kim chỉ bên phải (0 radian)
    ctx.beginPath();
    ctx.moveTo(cx + radius - 6, cy);
    ctx.lineTo(cx + radius + 16, cy - 14);
    ctx.lineTo(cx + radius + 16, cy + 14);
    ctx.closePath();
    ctx.fillStyle = "#fbbf24";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#0f172a";
    ctx.stroke();

    ctx.restore();
  }, []);

  useEffect(() => {
    drawWheel(angleRef.current, names);
    const handleResize = () => drawWheel(angleRef.current, names);
    window.addEventListener("resize", handleResize);
    return () => {
      window.removeEventListener("resize", handleResize);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [drawWheel, names]);

  const computeWinnerIndex = (angle: number, count: number): number => {
    const sliceArc = (Math.PI * 2) / count;
    const normalized = (((-angle) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    return Math.floor(normalized / sliceArc) % count;
  };

  const handleSpin = () => {
    if (spinning || names.length === 0) return;
    setSpinning(true);
    setWinnerModal(null);

    const durationMs = 4600;
    const startAngle = angleRef.current;
    const extraSpins = 6 + Math.random() * 4;
    const targetAngle = startAngle + extraSpins * Math.PI * 2 + Math.random() * Math.PI * 2;
    const predictedIdx = computeWinnerIndex(targetAngle, names.length);
    const winnerName = names[predictedIdx];

    transport?.emit("wheel:spin", {
      spinId: generateId(),
      winnerName,
      targetAngleRad: targetAngle,
      durationMs,
    });

    const startTime = performance.now();

    const animate = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      // Cubic ease-out cho cảm giác giảm tốc vật lý mượt mà 60fps
      const eased = 1 - Math.pow(1 - t, 3);
      const current = startAngle + (targetAngle - startAngle) * eased;
      angleRef.current = current;
      drawWheel(current, names);

      const currentIdx = computeWinnerIndex(current, names.length);
      if (currentIdx !== lastSliceIdxRef.current) {
        lastSliceIdxRef.current = currentIdx;
        soundManager.playWheelTick(0.85 + (1 - t) * 0.4);
      }

      if (t < 1) {
        rafRef.current = requestAnimationFrame(animate);
      } else {
        setSpinning(false);
        setWinnerModal(winnerName);
        setWinnersHistory((prev) => [winnerName, ...prev]);
        soundManager.playFanfare();

        const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
        const lowCpu = (navigator.hardwareConcurrency || 4) <= 4;
        if (!reducedMotion) {
          confetti({
            particleCount: lowCpu ? 55 : 130,
            spread: 75,
            origin: { y: 0.55 },
          });
        }
      }
    };

    rafRef.current = requestAnimationFrame(animate);
  };

  const handleConfirmWinner = () => {
    if (winnerModal && excludeWinner) {
      const next = names.filter((n, idx) => idx !== names.indexOf(winnerModal));
      setNames(next);
      setRawText(next.join("\n"));
      saveDemoWheelNames(room.id, next);
    }
    setWinnerModal(null);
  };

  const handleTextApply = (val: string) => {
    setRawText(val);
    const parsed = parseMultilineNames(val);
    setNames(parsed);
    saveDemoWheelNames(room.id, parsed);
  };

  const handleExcelImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const workbook = XLSX.read(buf, { type: "array" });
      const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<unknown[]>(firstSheet, { header: 1 });
      const imported = rows
        .map((row) => String(row[0] ?? "").trim())
        .filter((cell) => cell.length > 0 && !/^(stt|họ và tên|họ tên|name)$/i.test(cell));

      if (imported.length > 0) {
        setNames(imported);
        setRawText(imported.join("\n"));
        saveDemoWheelNames(room.id, imported);
      }
    } finally {
      e.target.value = "";
    }
  };

  const handleLoadOnlineStudents = () => {
    if (onlineStudents.length === 0) return;
    const onlineNames = onlineStudents.map((s) => s.displayName);
    setNames(onlineNames);
    setRawText(onlineNames.join("\n"));
    saveDemoWheelNames(room.id, onlineNames);
  };

  return (
    <div className="mx-auto grid h-full max-w-6xl gap-6 lg:grid-cols-[1fr_340px]">
      {/* Left: 2D Canvas Wheel Stage */}
      <div className="relative flex flex-col items-center justify-center rounded-3xl border border-slate-800 bg-slate-900/70 p-6">
        <div className="flex w-full items-center justify-center">
          <canvas ref={canvasRef} className="max-w-full drop-shadow-2xl" />
        </div>

        <button
          type="button"
          onClick={handleSpin}
          disabled={spinning || names.length === 0}
          className="mt-6 inline-flex items-center gap-3 rounded-2xl bg-gradient-to-r from-amber-500 to-rose-600 px-10 py-4 text-xl font-black uppercase tracking-wider text-white shadow-xl shadow-rose-600/30 transition hover:brightness-110 active:scale-95 disabled:opacity-50"
        >
          <Play className="h-6 w-6 fill-current" />
          {spinning ? "Đang quay..." : "Quay số ngay"}
        </button>

        {/* Winner Celebration Overlay */}
        {winnerModal && (
          <div className="absolute inset-0 z-20 flex items-center justify-center rounded-3xl bg-slate-950/85 p-6 backdrop-blur-sm">
            <div className="relative w-full max-w-md rounded-3xl border border-amber-400/40 bg-slate-900 p-8 text-center shadow-2xl">
              <button
                type="button"
                onClick={() => setWinnerModal(null)}
                className="absolute right-4 top-4 rounded-xl p-2 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-400">
                <Trophy className="h-9 w-9" />
              </div>
              <p className="mt-4 text-xs font-bold uppercase tracking-widest text-amber-400">
                Chúc mừng người được chọn
              </p>
              <h3 className="mt-2 text-4xl font-black text-white">{winnerModal}</h3>
              <div className="mt-7 flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={handleConfirmWinner}
                  className="rounded-xl bg-amber-500 px-6 py-3 text-sm font-extrabold text-slate-950 transition hover:bg-amber-400"
                >
                  {excludeWinner ? "Loại khỏi vòng quay & Tiếp tục" : "Tiếp tục quay"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Right: Roster Input, Excel Import & Options */}
      <aside className="flex flex-col gap-4 rounded-3xl border border-slate-800 bg-slate-900/80 p-5">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-bold text-white">Danh sách lớp ({names.length})</h3>
            <p className="text-xs text-slate-400">Mỗi dòng 1 học sinh</p>
          </div>
          <button
            type="button"
            onClick={() => handleTextApply(DEFAULT_WHEEL_NAMES.join("\n"))}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white"
            title="Khôi phục danh sách mẫu"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-bold text-slate-200 transition hover:bg-slate-700">
            <FileSpreadsheet className="h-4 w-4 text-emerald-400" />
            Nhập Excel
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleExcelImport}
              className="hidden"
            />
          </label>
          <button
            type="button"
            onClick={handleLoadOnlineStudents}
            disabled={onlineStudents.length === 0}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-bold text-slate-200 transition hover:bg-slate-700 disabled:opacity-40"
          >
            <Users className="h-4 w-4 text-sky-400" />
            HS Online ({onlineStudents.length})
          </button>
        </div>

        <textarea
          value={rawText}
          onChange={(e) => handleTextApply(e.target.value)}
          rows={10}
          placeholder="Dán danh sách lớp vào đây..."
          className="flex-1 resize-none rounded-2xl border border-slate-700 bg-slate-950 p-3 text-sm leading-relaxed text-slate-100 outline-none focus:border-amber-400"
        />

        <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 px-3.5 py-2.5 text-xs font-semibold text-slate-300">
          <span>Tự loại trừ người đã trúng</span>
          <input
            type="checkbox"
            checked={excludeWinner}
            onChange={(e) => setExcludeWinner(e.target.checked)}
            className="h-4 w-4 accent-amber-500"
          />
        </label>

        {winnersHistory.length > 0 && (
          <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-3">
            <div className="flex items-center gap-1.5 text-xs font-bold text-amber-400">
              <Sparkles className="h-3.5 w-3.5" />
              Đã trúng ({winnersHistory.length})
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {winnersHistory.slice(0, 8).map((w, i) => (
                <span
                  key={`${w}-${i}`}
                  className="rounded-lg bg-slate-800 px-2 py-1 text-xs font-medium text-slate-200"
                >
                  {i + 1}. {w}
                </span>
              ))}
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
