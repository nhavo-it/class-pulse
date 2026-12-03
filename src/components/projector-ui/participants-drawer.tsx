"use client";

import { UserX, Users, X } from "lucide-react";
import type { PresenceMember } from "@/lib/realtime/types";

interface ParticipantsDrawerProps {
  open: boolean;
  onClose: () => void;
  students: PresenceMember[];
  onKickStudent: (student: PresenceMember) => void;
}

export function ParticipantsDrawer({
  open,
  onClose,
  students,
  onKickStudent,
}: ParticipantsDrawerProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/70 backdrop-blur-sm"
      onClick={onClose}
    >
      <aside
        className="flex h-full w-full max-w-sm flex-col border-l border-slate-800 bg-slate-900 p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-emerald-400" />
            <h2 className="text-base font-extrabold text-white">
              Học sinh trực tuyến ({students.length})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
            aria-label="Đóng danh sách"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 flex-1 space-y-2 overflow-y-auto">
          {students.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">
              Chưa có học sinh nào đang trực tuyến trong phòng.
            </div>
          ) : (
            students.map((student) => (
              <div
                key={student.participantId}
                className="flex items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-950/70 px-3.5 py-2.5"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-400" />
                  <span className="truncate text-sm font-bold text-slate-100">
                    {student.displayName}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onKickStudent(student)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-xs font-bold text-rose-300 transition hover:bg-rose-500/25"
                  title="Mời học sinh này ra khỏi phòng"
                >
                  <UserX className="h-3.5 w-3.5" />
                  Kick
                </button>
              </div>
            ))
          )}
        </div>
      </aside>
    </div>
  );
}
