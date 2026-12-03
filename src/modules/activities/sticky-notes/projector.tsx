"use client";

import { useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  EyeOff,
  FolderKanban,
  GripVertical,
  Heart,
  LayoutGrid,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { soundManager } from "@/lib/audio/sound-manager";
import type { StickyNoteItem } from "@/lib/realtime/types";
import { generateId } from "@/lib/utils";
import type { ProjectorActivityProps } from "../types";

const SAMPLE_NOTES: Array<{ content: string; color: string; clusterLabel: string }> = [
  { content: "Tăng cường bài tập thực hành nhóm trên lớp", color: "#FEF08A", clusterLabel: "Phương pháp học" },
  { content: "Thêm mini-game ôn tập cuối mỗi tiết", color: "#BAE6FD", clusterLabel: "Tương tác" },
  { content: "Dùng sơ đồ tư duy để tóm tắt bài nhanh hơn", color: "#BBF7D0", clusterLabel: "Phương pháp học" },
  { content: "Có phần hỏi đáp ẩn danh để bạn ngại phát biểu vẫn hỏi được", color: "#FBCFE8", clusterLabel: "Tương tác" },
];

export default function StickyNotesProjector({
  stickyNotes,
  onStickyNotesChange,
  stickyPrompt,
  onStickyPromptChange,
}: ProjectorActivityProps) {
  const [viewMode, setViewMode] = useState<"clusters" | "freeform">("clusters");
  const [clusters, setClusters] = useState<string[]>([
    "Chưa phân nhóm",
    "Phương pháp học",
    "Tương tác",
  ]);
  const [newClusterName, setNewClusterName] = useState("");
  const [editingPrompt, setEditingPrompt] = useState(false);
  const [draftPrompt, setDraftPrompt] = useState(stickyPrompt);
  const [draggingId, setDraggingId] = useState<string | null>(null);

  const boardRef = useRef<HTMLDivElement | null>(null);
  const dragOffsetRef = useRef({ dx: 0, dy: 0 });

  const visibleNotes = useMemo(
    () =>
      stickyNotes
        .filter((n) => !n.hidden)
        .sort((a, b) => b.voterIds.length - a.voterIds.length || b.createdAt - a.createdAt),
    [stickyNotes]
  );

  const allClusterNames = useMemo(() => {
    const set = new Set(clusters);
    visibleNotes.forEach((n) => set.add(n.clusterLabel || "Chưa phân nhóm"));
    return Array.from(set);
  }, [clusters, visibleNotes]);

  const handleAddCluster = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newClusterName.trim();
    if (!clean || allClusterNames.includes(clean)) return;
    setClusters((prev) => [...prev, clean]);
    setNewClusterName("");
  };

  const handleAssignCluster = (noteId: string, clusterLabel: string) => {
    const next = stickyNotes.map((n) => (n.id === noteId ? { ...n, clusterLabel } : n));
    onStickyNotesChange(next);
  };

  const handleHideNote = (noteId: string) => {
    const next = stickyNotes.map((n) => (n.id === noteId ? { ...n, hidden: true } : n));
    onStickyNotesChange(next);
  };

  const handleSeedDemo = () => {
    const seeded: StickyNoteItem[] = SAMPLE_NOTES.map((item, i) => ({
      id: generateId(),
      content: item.content,
      color: item.color,
      participantId: `demo-${i}`,
      participantName: `Học sinh ${i + 1}`,
      clusterLabel: item.clusterLabel,
      x: 40 + (i % 2) * 280,
      y: 30 + Math.floor(i / 2) * 180,
      voterIds: i === 0 ? ["u1", "u2", "u3"] : i === 1 ? ["u1", "u2"] : [],
      createdAt: Date.now() - i * 1000,
    }));
    onStickyNotesChange([...stickyNotes, ...seeded]);
    soundManager.playPop();
  };

  // Freeform Pointer Dragging (60fps, zero heavy dependency)
  const handlePointerDown = (e: React.PointerEvent, note: StickyNoteItem) => {
    if (viewMode !== "freeform" || !boardRef.current) return;
    const rect = boardRef.current.getBoundingClientRect();
    dragOffsetRef.current = {
      dx: e.clientX - rect.left - note.x,
      dy: e.clientY - rect.top - note.y,
    };
    setDraggingId(note.id);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent, noteId: string) => {
    if (draggingId !== noteId || !boardRef.current) return;
    const rect = boardRef.current.getBoundingClientRect();
    const x = Math.max(8, Math.min(rect.width - 240, e.clientX - rect.left - dragOffsetRef.current.dx));
    const y = Math.max(8, Math.min(rect.height - 150, e.clientY - rect.top - dragOffsetRef.current.dy));
    onStickyNotesChange(stickyNotes.map((n) => (n.id === noteId ? { ...n, x, y } : n)));
  };

  const handlePointerUp = () => {
    setDraggingId(null);
  };

  return (
    <div className="mx-auto flex h-full max-w-7xl flex-col gap-4">
      {/* Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-slate-800 bg-slate-900/85 px-6 py-4">
        <div className="min-w-0 flex-1">
          {editingPrompt ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (draftPrompt.trim()) onStickyPromptChange(draftPrompt.trim());
                setEditingPrompt(false);
              }}
              className="flex items-center gap-2"
            >
              <input
                value={draftPrompt}
                onChange={(e) => setDraftPrompt(e.target.value)}
                autoFocus
                className="w-full rounded-xl border border-indigo-500 bg-slate-950 px-3 py-2 text-lg font-bold text-white outline-none"
              />
              <button
                type="submit"
                className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-bold text-white"
              >
                Lưu
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => {
                setDraftPrompt(stickyPrompt);
                setEditingPrompt(true);
              }}
              className="group text-left"
            >
              <div className="text-xs font-bold uppercase tracking-widest text-amber-400">
                Tường ý tưởng (Sticky Notes) • {visibleNotes.length} thẻ
              </div>
              <h2 className="mt-0.5 text-2xl font-extrabold text-white group-hover:text-amber-300">
                {stickyPrompt}
              </h2>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl bg-slate-950 p-1 ring-1 ring-slate-800">
            <button
              type="button"
              onClick={() => setViewMode("clusters")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold ${
                viewMode === "clusters" ? "bg-indigo-600 text-white" : "text-slate-400 hover:text-white"
              }`}
            >
              <FolderKanban className="h-3.5 w-3.5" />
              Gom nhóm
            </button>
            <button
              type="button"
              onClick={() => setViewMode("freeform")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold ${
                viewMode === "freeform" ? "bg-indigo-600 text-white" : "text-slate-400 hover:text-white"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Kéo thả tự do
            </button>
          </div>

          <button
            type="button"
            onClick={handleSeedDemo}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-bold text-slate-200 hover:bg-slate-700"
          >
            <Sparkles className="h-4 w-4 text-amber-400" />
            Thẻ mẫu
          </button>

          <button
            type="button"
            onClick={() => onStickyNotesChange([])}
            className="inline-flex items-center gap-1 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-bold text-rose-300 hover:bg-rose-500/20"
          >
            <Trash2 className="h-4 w-4" />
            Xóa
          </button>
        </div>
      </div>

      {/* Mode 1: Cluster Columns */}
      {viewMode === "clusters" ? (
        <div className="flex flex-1 flex-col gap-3 overflow-hidden">
          <form onSubmit={handleAddCluster} className="flex items-center gap-2">
            <input
              value={newClusterName}
              onChange={(e) => setNewClusterName(e.target.value)}
              placeholder="Tạo nhóm mới để gom thẻ (VD: Giải pháp kỹ thuật)..."
              className="w-72 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-white placeholder-slate-500 outline-none focus:border-indigo-400"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-xl bg-slate-800 px-3 py-2 text-xs font-bold text-slate-200 hover:bg-slate-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Thêm nhóm
            </button>
          </form>

          <div className="grid flex-1 gap-4 overflow-y-auto md:grid-cols-2 lg:grid-cols-3">
            {allClusterNames.map((clusterName) => {
              const items = visibleNotes.filter(
                (n) => (n.clusterLabel || "Chưa phân nhóm") === clusterName
              );
              return (
                <div
                  key={clusterName}
                  className="flex flex-col gap-3 rounded-3xl border border-slate-800 bg-slate-900/60 p-4"
                >
                  <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
                    <h3 className="text-sm font-extrabold text-white">{clusterName}</h3>
                    <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-xs font-bold text-slate-300">
                      {items.length}
                    </span>
                  </div>

                  <div className="space-y-3">
                    {items.map((note) => (
                      <motion.div
                        key={note.id}
                        layout
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        style={{ backgroundColor: note.color }}
                        className="group relative rounded-2xl p-4 text-slate-900 shadow-lg"
                      >
                        <p className="text-base font-bold leading-snug">{note.content}</p>
                        <div className="mt-3 flex items-center justify-between gap-2 text-xs font-bold text-slate-700">
                          <span className="truncate">{note.participantName}</span>
                          <div className="flex items-center gap-2">
                            <select
                              value={note.clusterLabel || "Chưa phân nhóm"}
                              onChange={(e) => handleAssignCluster(note.id, e.target.value)}
                              className="rounded-lg bg-black/10 px-1.5 py-0.5 text-[11px] font-bold text-slate-900 outline-none"
                              title="Chuyển nhóm"
                            >
                              {allClusterNames.map((c) => (
                                <option key={c} value={c}>
                                  {c}
                                </option>
                              ))}
                            </select>
                            <span className="inline-flex items-center gap-1 rounded-full bg-black/10 px-2 py-0.5">
                              <Heart className="h-3.5 w-3.5 fill-rose-600 text-rose-600" />
                              {note.voterIds.length}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleHideNote(note.id)}
                              className="rounded-lg p-1 text-slate-700 opacity-60 hover:bg-black/15 hover:opacity-100"
                              title="Ẩn thẻ này"
                            >
                              <EyeOff className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </motion.div>
                    ))}
                    {items.length === 0 && (
                      <p className="py-6 text-center text-xs text-slate-600">
                        Chưa có thẻ nào trong nhóm này
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* Mode 2: Freeform Drag Canvas */
        <div
          ref={boardRef}
          className="relative flex-1 overflow-hidden rounded-3xl border border-slate-800 bg-[radial-gradient(#1e293b_1px,transparent_1px)] bg-slate-950 [background-size:24px_24px]"
        >
          {visibleNotes.length === 0 ? (
            <div className="flex h-full items-center justify-center text-slate-500">
              Kéo thả thẻ ý tưởng tự do tại đây sau khi học sinh gửi lên...
            </div>
          ) : (
            visibleNotes.map((note) => (
              <div
                key={note.id}
                onPointerDown={(e) => handlePointerDown(e, note)}
                onPointerMove={(e) => handlePointerMove(e, note.id)}
                onPointerUp={handlePointerUp}
                style={{
                  backgroundColor: note.color,
                  transform: `translate3d(${note.x}px, ${note.y}px, 0)`,
                }}
                className={`absolute left-0 top-0 w-60 select-none rounded-2xl p-4 text-slate-900 shadow-xl ${
                  draggingId === note.id ? "z-30 cursor-grabbing ring-4 ring-white" : "z-10 cursor-grab"
                }`}
              >
                <div className="mb-1 flex items-center justify-between text-slate-600">
                  <GripVertical className="h-4 w-4" />
                  <span className="inline-flex items-center gap-1 rounded-full bg-black/10 px-2 py-0.5 text-xs font-bold text-slate-800">
                    <Heart className="h-3 w-3 fill-rose-600 text-rose-600" />
                    {note.voterIds.length}
                  </span>
                </div>
                <p className="text-sm font-bold leading-snug">{note.content}</p>
                <p className="mt-2 text-[11px] font-semibold text-slate-700">
                  — {note.participantName}
                </p>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
