"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, ArrowLeft, ArrowRight, ShieldCheck, Zap } from "lucide-react";
import { checkProfanity } from "@/lib/moderation/profanity-filter";
import {
  getDemoRoomByPin,
  saveStudentSession,
  upsertDemoParticipant,
} from "@/lib/realtime/demo-store";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { isDemoMode } from "@/lib/supabase/env";
import { generateId } from "@/lib/utils";

function StudentJoinForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pinCode, setPinCode] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const pinFromQr = searchParams.get("pin");
    if (pinFromQr) {
      setPinCode(pinFromQr.replace(/\D/g, "").slice(0, 6));
    }
  }, [searchParams]);

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanPin = pinCode.replace(/\D/g, "");
    if (cleanPin.length !== 6) {
      setError("Vui lòng nhập đủ mã PIN gồm 6 chữ số trên màn hình chiếu.");
      return;
    }

    const profanity = checkProfanity(displayName);
    if (!profanity.sanitized || profanity.sanitized.length < 1) {
      setError("Vui lòng nhập tên của bạn để vào lớp.");
      return;
    }
    if (profanity.sanitized.length > 30) {
      setError("Tên hiển thị tối đa 30 ký tự.");
      return;
    }
    if (!profanity.isClean) {
      setError("Tên chứa từ ngữ không phù hợp. Vui lòng chọn tên khác.");
      return;
    }

    setSubmitting(true);

    try {
      const supabase = !isDemoMode() ? getSupabaseBrowserClient() : null;

      if (supabase) {
        // Production Flow: Supabase Anonymous Auth + RPC join_room_by_pin
        const { data: sessionData } = await supabase.auth.getSession();
        if (!sessionData.session) {
          const { error: anonErr } = await supabase.auth.signInAnonymously();
          if (anonErr) throw new Error("Không thể khởi tạo phiên ẩn danh. Hãy bật Anonymous Sign-Ins trong Supabase.");
        }

        const { data, error: rpcError } = await supabase.rpc("join_room_by_pin", {
          p_pin_code: cleanPin,
          p_display_name: profanity.sanitized,
          p_avatar_seed: profanity.sanitized.slice(0, 2).toUpperCase(),
        });

        if (rpcError || !data || !data[0]) {
          throw new Error(rpcError?.message || "Mã PIN không hợp lệ hoặc lớp học đã kết thúc.");
        }

        const joined = data[0];
        saveStudentSession({
          roomId: joined.room_id,
          pinCode: cleanPin,
          roomTitle: joined.room_title,
          participantId: joined.participant_id,
          displayName: joined.display_name,
        });

        router.push(`/room/${joined.room_id}`);
        return;
      }

      // Local Demo Mode Flow (Zero-config multi-tab realtime)
      const room = getDemoRoomByPin(cleanPin);
      if (!room) {
        setError("Không tìm thấy phòng học có mã PIN này. Hãy tạo phòng ở trang Giáo viên trước.");
        setSubmitting(false);
        return;
      }

      const participantId = generateId();
      upsertDemoParticipant(room.id, {
        id: participantId,
        roomId: room.id,
        displayName: profanity.sanitized,
        avatarSeed: profanity.sanitized.slice(0, 2).toUpperCase(),
        totalScore: 0,
        isKicked: false,
        joinedAt: Date.now(),
      });

      saveStudentSession({
        roomId: room.id,
        pinCode: room.pinCode,
        roomTitle: room.title,
        participantId,
        displayName: profanity.sanitized,
      });

      router.push(`/room/${room.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Đã có lỗi xảy ra khi vào lớp.");
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col bg-slate-950 px-5 py-6 text-slate-50">
      <div className="mx-auto flex w-full max-w-md items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-sm font-medium text-slate-400 active:bg-slate-800"
        >
          <ArrowLeft className="h-4 w-4" />
          Trang chủ
        </Link>
        <div className="flex items-center gap-1.5 text-sm font-bold text-white">
          <Zap className="h-4 w-4 text-sky-400" />
          ClassPulse
        </div>
      </div>

      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-8">
        <div className="rounded-3xl border border-slate-800 bg-slate-900/90 p-6 shadow-2xl">
          <h1 className="text-center text-2xl font-extrabold text-white">Vào phòng học</h1>
          <p className="mt-1.5 text-center text-sm text-slate-400">
            Không cần đăng nhập — chỉ cần mã PIN và tên của bạn
          </p>

          <form onSubmit={handleJoin} className="mt-7 space-y-5">
            <div>
              <label htmlFor="pin-input" className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-400">
                Mã PIN 6 số
              </label>
              <input
                id="pin-input"
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={6}
                value={pinCode}
                onChange={(e) => setPinCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="000000"
                autoComplete="off"
                className="w-full rounded-2xl border border-slate-700 bg-slate-950 px-4 py-4 text-center font-mono text-3xl font-extrabold tracking-[0.35em] text-sky-400 placeholder-slate-700 outline-none focus:border-sky-400 focus:ring-4 focus:ring-sky-500/20"
              />
            </div>

            <div>
              <label htmlFor="name-input" className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-400">
                Tên của bạn
              </label>
              <input
                id="name-input"
                type="text"
                maxLength={30}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="VD: Minh Anh"
                autoComplete="name"
                className="w-full rounded-2xl border border-slate-700 bg-slate-950 px-4 py-4 text-lg font-semibold text-white placeholder-slate-600 outline-none focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/20"
              />
            </div>

            {error && (
              <div className="flex items-start gap-2.5 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-sm text-rose-300">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-600 px-6 py-4 text-lg font-extrabold text-white shadow-lg shadow-indigo-600/30 transition active:scale-[0.98] disabled:opacity-60"
            >
              {submitting ? "Đang vào lớp..." : "Tham gia ngay"}
              <ArrowRight className="h-5 w-5" />
            </button>
          </form>

          <div className="mt-6 flex items-center justify-center gap-2 text-xs text-slate-500">
            <ShieldCheck className="h-4 w-4 text-emerald-500" />
            Phiên ẩn danh bảo mật theo từng phòng học
          </div>
        </div>
      </div>
    </div>
  );
}

export default function StudentJoinPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center bg-slate-950 text-slate-400">
          Đang tải...
        </div>
      }
    >
      <StudentJoinForm />
    </Suspense>
  );
}
