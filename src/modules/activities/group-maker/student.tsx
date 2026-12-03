"use client";

import { Users } from "lucide-react";
import type { StudentActivityProps } from "../types";

export default function GroupMakerStudent({
  participant,
  publishedGroups,
}: StudentActivityProps) {
  if (!publishedGroups || publishedGroups.groups.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <div className="w-full rounded-3xl border border-slate-800 bg-slate-900/90 p-8">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-teal-500/20 text-teal-400">
            <Users className="h-8 w-8" />
          </div>
          <h2 className="mt-5 text-2xl font-extrabold text-white">Chia nhóm thảo luận</h2>
          <p className="mt-2 text-sm text-slate-400">
            Giáo viên đang chia nhóm trên màn chiếu. Khi xong, nhóm của bạn sẽ hiện ngay tại đây!
          </p>
        </div>
      </div>
    );
  }

  const normalizedMe = participant.displayName.trim().toLowerCase();
  const myGroup = publishedGroups.groups.find((g) =>
    g.members.some((m) => m.trim().toLowerCase() === normalizedMe)
  );

  return (
    <div className="flex flex-1 flex-col gap-4 overflow-y-auto pb-4">
      {myGroup ? (
        <div className="rounded-3xl border border-teal-400/50 bg-teal-950/40 p-6 text-center shadow-lg">
          <span className="text-xs font-bold uppercase tracking-widest text-teal-300">
            Nhóm của bạn là
          </span>
          <h2 className="mt-1 text-4xl font-black text-white">{myGroup.groupName}</h2>
          <p className="mt-3 text-xs font-bold uppercase tracking-wider text-slate-400">
            Thành viên cùng nhóm
          </p>
          <div className="mt-2.5 flex flex-wrap justify-center gap-2">
            {myGroup.members.map((member) => (
              <span
                key={member}
                className={`rounded-xl px-3 py-1.5 text-sm font-bold ${
                  member.trim().toLowerCase() === normalizedMe
                    ? "bg-teal-500 text-slate-950"
                    : "bg-slate-900 text-slate-100"
                }`}
              >
                {member}
              </span>
            ))}
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 text-center text-sm text-slate-300">
          Danh sách chia nhóm của lớp ({publishedGroups.groups.length} nhóm)
        </div>
      )}

      <div className="space-y-2.5">
        {publishedGroups.groups.map((g) => (
          <div
            key={g.groupIndex}
            className="rounded-2xl border border-slate-800 bg-slate-900/75 p-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-white">{g.groupName}</h3>
              <span className="text-xs font-semibold text-slate-400">
                {g.members.length} thành viên
              </span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
              {g.members.join(" • ")}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
