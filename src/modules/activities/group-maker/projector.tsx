"use client";

import { useEffect, useState } from "react";
import * as XLSX from "xlsx";
import { motion } from "framer-motion";
import {
  FileSpreadsheet,
  History,
  Send,
  Shuffle,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";
import {
  generateSmartGroups,
  type GroupingHistoryRecord,
} from "@/lib/algorithms/smart-grouping";
import { soundManager } from "@/lib/audio/sound-manager";
import {
  DEFAULT_WHEEL_NAMES,
  getDemoGroupingHistory,
  getDemoWheelNames,
} from "@/lib/realtime/demo-store";
import { persistGroupingRecord } from "@/lib/data/room-repository";
import { generateId } from "@/lib/utils";
import type { ProjectorActivityProps } from "../types";

const GROUP_COLORS = [
  "border-sky-500/40 bg-sky-950/30",
  "border-emerald-500/40 bg-emerald-950/30",
  "border-amber-500/40 bg-amber-950/30",
  "border-violet-500/40 bg-violet-950/30",
  "border-rose-500/40 bg-rose-950/30",
  "border-cyan-500/40 bg-cyan-950/30",
];

export default function GroupMakerProjector({
  room,
  onlineStudents,
  publishedGroups,
  onPublishedGroupsChange,
}: ProjectorActivityProps) {
  const [rawNames, setRawNames] = useState(DEFAULT_WHEEL_NAMES.join("\n"));
  const [mode, setMode] = useState<"by_group_count" | "by_group_size">("by_group_count");
  const [value, setValue] = useState(4);
  const [history, setHistory] = useState<GroupingHistoryRecord[]>([]);
  const [broadcasted, setBroadcasted] = useState(false);

  useEffect(() => {
    const savedNames = getDemoWheelNames(room.id);
    setRawNames(savedNames.join("\n"));
    setHistory(getDemoGroupingHistory(room.id));
  }, [room.id]);

  const parsedMembers = rawNames
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const handleGenerate = () => {
    if (parsedMembers.length < 2) return;
    const result = generateSmartGroups({
      members: parsedMembers,
      mode,
      value,
      history,
    });

    const newRecord: GroupingHistoryRecord = {
      id: generateId(),
      createdAt: Date.now(),
      groups: result.groups,
    };
    const nextHistory = [newRecord, ...history].slice(0, 12);
    setHistory(nextHistory);
    void persistGroupingRecord(room.id, newRecord, nextHistory);

    onPublishedGroupsChange({
      publishedAt: Date.now(),
      freshnessPct: result.freshnessPct,
      groups: result.groups,
    });
    soundManager.playFanfare();
    setBroadcasted(true);
    setTimeout(() => setBroadcasted(false), 2500);
  };

  const handleExcelImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: "array" });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1 });
      const imported = rows
        .map((r) => String(r[0] ?? "").trim())
        .filter((cell) => cell.length > 0 && !/^(stt|họ và tên|họ tên|name)$/i.test(cell));
      if (imported.length > 0) setRawNames(imported.join("\n"));
    } finally {
      e.target.value = "";
    }
  };

  const handleUseOnline = () => {
    if (onlineStudents.length === 0) return;
    setRawNames(onlineStudents.map((s) => s.displayName).join("\n"));
  };

  const handleClearHistory = () => {
    setHistory([]);
    void persistGroupingRecord(room.id, { id: generateId(), createdAt: Date.now(), groups: [] }, []);
  };

  return (
    <div className="mx-auto grid h-full max-w-7xl gap-6 lg:grid-cols-[1fr_330px]">
      {/* Left: Groups Result Grid */}
      <div className="flex flex-col gap-4 rounded-3xl border border-slate-800 bg-slate-900/75 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-teal-400">
              Chia nhóm thông minh • Tự tránh trùng nhóm cũ
            </span>
            <h2 className="mt-1 text-2xl font-black text-white">
              {publishedGroups
                ? `${publishedGroups.groups.length} nhóm thảo luận (${parsedMembers.length} học sinh)`
                : "Thiết lập & bấm Chia nhóm ngẫu nhiên"}
            </h2>
          </div>

          {publishedGroups && (
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500/15 px-3.5 py-2 text-xs font-extrabold text-emerald-300 ring-1 ring-emerald-500/30">
                <Sparkles className="h-4 w-4" />
                Độ mới cặp thành viên: {publishedGroups.freshnessPct}%
              </span>
              {broadcasted && (
                <span className="inline-flex items-center gap-1 rounded-xl bg-sky-500/20 px-3 py-2 text-xs font-bold text-sky-300">
                  <Send className="h-3.5 w-3.5" />
                  Đã gửi tới điện thoại HS
                </span>
              )}
            </div>
          )}
        </div>

        {!publishedGroups ? (
          <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-800 p-10 text-center">
            <Shuffle className="h-12 w-12 text-slate-600" />
            <p className="mt-4 text-lg font-bold text-slate-300">
              Thuật toán tối ưu cặp giúp học sinh làm quen bạn mới mỗi tiết học
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Chọn số nhóm hoặc số người/nhóm ở bảng bên phải rồi bấm Chia nhóm.
            </p>
          </div>
        ) : (
          <div className="grid flex-1 gap-4 overflow-y-auto sm:grid-cols-2 xl:grid-cols-3">
            {publishedGroups.groups.map((grp, idx) => (
              <motion.div
                key={`${publishedGroups.publishedAt}-${grp.groupIndex}`}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.04 }}
                className={`flex flex-col rounded-2xl border p-4 ${
                  GROUP_COLORS[idx % GROUP_COLORS.length]
                }`}
              >
                <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                  <h3 className="text-lg font-black text-white">{grp.groupName}</h3>
                  <span className="rounded-lg bg-slate-950/60 px-2.5 py-0.5 text-xs font-bold text-slate-300">
                    {grp.members.length} bạn
                  </span>
                </div>
                <ul className="mt-3 space-y-1.5">
                  {grp.members.map((member) => (
                    <li
                      key={member}
                      className="rounded-xl bg-slate-950/50 px-3 py-2 text-sm font-bold text-slate-100"
                    >
                      {member}
                    </li>
                  ))}
                </ul>
              </motion.div>
            ))}
          </div>
        )}
      </div>

      {/* Right: Controls & History */}
      <aside className="flex flex-col gap-4 rounded-3xl border border-slate-800 bg-slate-900/85 p-5">
        <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-950 p-1 ring-1 ring-slate-800">
          <button
            type="button"
            onClick={() => setMode("by_group_count")}
            className={`rounded-lg py-2 text-xs font-bold ${
              mode === "by_group_count" ? "bg-teal-600 text-white" : "text-slate-400"
            }`}
          >
            Theo số nhóm
          </button>
          <button
            type="button"
            onClick={() => setMode("by_group_size")}
            className={`rounded-lg py-2 text-xs font-bold ${
              mode === "by_group_size" ? "bg-teal-600 text-white" : "text-slate-400"
            }`}
          >
            Người / nhóm
          </button>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-950 px-4 py-3">
          <span className="text-xs font-bold text-slate-300">
            {mode === "by_group_count" ? "Tổng số nhóm:" : "Số người mỗi nhóm:"}
          </span>
          <input
            type="number"
            min={2}
            max={20}
            value={value}
            onChange={(e) => setValue(Math.max(2, Math.min(20, Number(e.target.value) || 2)))}
            className="w-16 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-center font-mono text-base font-black text-teal-400 outline-none"
          />
        </div>

        <button
          type="button"
          onClick={handleGenerate}
          disabled={parsedMembers.length < 2}
          className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-teal-500 to-emerald-600 py-3.5 text-base font-black text-white shadow-lg shadow-teal-600/25 transition hover:brightness-110 active:scale-95 disabled:opacity-40"
        >
          <Shuffle className="h-5 w-5" />
          Chia nhóm & Phát xuống lớp
        </button>

        <div className="grid grid-cols-2 gap-2">
          <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 py-2 text-xs font-bold text-slate-200 hover:bg-slate-700">
            <FileSpreadsheet className="h-4 w-4 text-emerald-400" />
            Nhập Excel
            <input type="file" accept=".xlsx,.xls,.csv" onChange={handleExcelImport} className="hidden" />
          </label>
          <button
            type="button"
            onClick={handleUseOnline}
            disabled={onlineStudents.length === 0}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 py-2 text-xs font-bold text-slate-200 hover:bg-slate-700 disabled:opacity-40"
          >
            <Users className="h-4 w-4 text-sky-400" />
            HS Online ({onlineStudents.length})
          </button>
        </div>

        <textarea
          value={rawNames}
          onChange={(e) => setRawNames(e.target.value)}
          rows={7}
          className="flex-1 resize-none rounded-2xl border border-slate-700 bg-slate-950 p-3 text-xs leading-relaxed text-slate-200 outline-none focus:border-teal-400"
        />

        <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/80 px-3 py-2.5 text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-400">
            <History className="h-3.5 w-3.5 text-teal-400" />
            Đã lưu {history.length} lần chia gần nhất
          </span>
          {history.length > 0 && (
            <button
              type="button"
              onClick={handleClearHistory}
              className="text-rose-400 hover:text-rose-300"
              title="Xóa lịch sử tránh trùng"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </aside>
    </div>
  );
}
