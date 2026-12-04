"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ExternalLink,
  LogOut,
  Plus,
  Presentation,
  QrCode,
  Sparkles,
  Users,
  Zap,
} from "lucide-react";
import { createTeacherRoom, fetchTeacherRooms } from "@/lib/data/room-repository";
import type { RoomInfo } from "@/lib/realtime/types";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { isDemoMode } from "@/lib/supabase/env";

export default function TeacherDashboardPage() {
  const router = useRouter();
  const [rooms, setRooms] = useState<RoomInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [newTitle, setNewTitle] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [teacherEmail, setTeacherEmail] = useState<string | null>(null);

  const demo = isDemoMode();

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const supabase = getSupabaseBrowserClient();
        if (!supabase) {
          router.replace("/login");
          return;
        }
        const { data } = await supabase.auth.getUser();
        if (!data.user || data.user.is_anonymous) {
          router.replace("/login?next=/dashboard");
          return;
        }
        if (active && data.user.email) {
          setTeacherEmail(data.user.email);
        }
        const list = await fetchTeacherRooms();
        if (active) setRooms(list);
      } finally {
        if (active) setLoading(false);
      }
    }
    init();
    return () => {
      active = false;
    };
  }, [router]);

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setCreating(true);
    try {
      const created = await createTeacherRoom(newTitle || "Tiết học tương tác");
      setNewTitle("");
      router.push(`/projector/${created.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể tạo phòng học mới.");
      setCreating(false);
    }
  };

  const handleQuickDemo = async () => {
    setError(null);
    setCreating(true);
    try {
      const created = await createTeacherRoom("Lớp 10A1 — Khởi động & Ôn tập");
      router.push(`/projector/${created.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể tạo phòng mẫu.");
      setCreating(false);
    }
  };

  const handleSignOut = async () => {
    const supabase = getSupabaseBrowserClient();
    await supabase?.auth.signOut();
    router.push("/login");
  };

  return (
    <div className="min-h-dvh bg-slate-950 text-slate-50">
      <header className="w-full border-b border-slate-800/80 bg-slate-900/60 backdrop-blur">
        <div className="flex w-full items-center justify-between px-6 py-4 lg:px-12">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="rounded-sm p-2 text-slate-400 transition hover:bg-slate-800 hover:text-white"
              aria-label="Quay lại trang chủ"
            >
              <ArrowLeft className="h-5 w-5" />
            </Link>
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-sm bg-gradient-to-br from-indigo-500 to-sky-500">
                <Zap className="h-4 w-4 text-white" />
              </div>
              <div>
                <h1 className="text-lg font-bold leading-tight">ClassPulse — Giáo viên</h1>
                <p className="text-xs text-slate-400">
                  {demo
                    ? "Chế độ Local Demo Realtime (đa tab trình duyệt)"
                    : teacherEmail
                    ? `Google: ${teacherEmail}`
                    : "Đã kết nối Supabase Cloud"}
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/join"
              target="_blank"
              className="inline-flex items-center gap-1.5 rounded-sm border border-slate-700 bg-slate-800/80 px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-700"
            >
              <QrCode className="h-4 w-4 text-sky-400" />
              Mở tab Học sinh
              <ExternalLink className="h-3.5 w-3.5 opacity-70" />
            </Link>

            {!demo && (
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-1.5 rounded-sm border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-300 transition hover:bg-slate-800 hover:text-white"
                title="Đăng xuất tài khoản Google"
              >
                <LogOut className="h-4 w-4 text-rose-400" />
                Đăng xuất
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="w-full px-6 py-8 lg:px-12">
        {/* Create Room Panel */}
        <section className="rounded-sm border border-indigo-500/30 bg-gradient-to-br from-indigo-950/60 via-slate-900 to-slate-900 p-6 sm:p-8">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
            <div className="max-w-xl">
              <div className="inline-flex items-center gap-1.5 rounded-sm bg-indigo-500/15 px-3 py-1 text-xs font-semibold text-indigo-300">
                <Sparkles className="h-3.5 w-3.5" />
                Khởi tạo phòng học trong 1 giây
              </div>
              <h2 className="mt-3 text-2xl font-extrabold text-white sm:text-3xl">
                Tạo phòng học mã PIN 6 số mới
              </h2>
              <p className="mt-2 text-sm text-slate-300">
                Tự động sinh mã PIN & QR Code. Chuyển đổi linh hoạt trọn bộ 10 công cụ tương tác
                lớp học mà học sinh không phải quét lại mã.
              </p>
            </div>

            <form onSubmit={handleCreateRoom} className="flex w-full flex-col gap-3 sm:flex-row lg:w-auto">
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="VD: Tin học 11 — Bài 4"
                maxLength={60}
                className="w-full rounded-sm border border-slate-700 bg-slate-950/80 px-4 py-3.5 text-sm text-white placeholder-slate-500 outline-none ring-indigo-500/40 focus:border-indigo-400 focus:ring-4 sm:w-72"
              />
              <button
                type="submit"
                disabled={creating}
                className="inline-flex items-center justify-center gap-2 rounded-sm bg-indigo-600 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-indigo-600/30 transition hover:bg-indigo-500 disabled:opacity-50"
              >
                <Plus className="h-5 w-5" />
                {creating ? "Đang tạo..." : "Tạo & Chiếu ngay"}
              </button>
            </form>
          </div>

          {error && (
            <div className="mt-4 flex items-center gap-2 rounded-sm border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-300">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </section>

        {/* Active Rooms List */}
        <section className="mt-10">
          <div className="mb-5 flex items-center justify-between">
            <h3 className="text-lg font-bold text-white">Phòng học gần đây ({rooms.length})</h3>
            {!loading && rooms.length === 0 && (
              <button
                type="button"
                onClick={handleQuickDemo}
                className="text-sm font-semibold text-sky-400 hover:text-sky-300"
              >
                + Tạo nhanh phòng mẫu
              </button>
            )}
          </div>

          {loading ? (
            <div className="rounded-sm border border-slate-800 bg-slate-900/40 p-12 text-center text-sm text-slate-400">
              Đang tải danh sách phòng học...
            </div>
          ) : rooms.length === 0 ? (
            <div className="rounded-sm border border-dashed border-slate-800 bg-slate-900/40 p-12 text-center">
              <Presentation className="mx-auto h-12 w-12 text-slate-600" />
              <p className="mt-4 text-base font-semibold text-slate-300">
                Chưa có phòng học nào được tạo
              </p>
              <p className="mt-1 text-sm text-slate-500">
                Nhập tên tiết học ở trên hoặc bấm nút bên dưới để mở ngay Màn hình Máy chiếu.
              </p>
              <button
                type="button"
                onClick={handleQuickDemo}
                disabled={creating}
                className="mt-6 inline-flex items-center gap-2 rounded-sm bg-slate-800 px-5 py-3 text-sm font-bold text-white transition hover:bg-slate-700"
              >
                <Sparkles className="h-4 w-4 text-amber-400" />
                Mở phòng mẫu ngay
              </button>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {rooms.map((room) => (
                <div
                  key={room.id}
                  className="flex flex-col justify-between rounded-sm border border-slate-800 bg-slate-900/70 p-5 transition hover:border-slate-700"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 rounded-sm bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-400">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                        Đang mở
                      </span>
                      <span className="font-mono text-lg font-extrabold tracking-widest text-sky-400">
                        {room.pinCode}
                      </span>
                    </div>
                    <h4 className="mt-3 text-lg font-bold text-white line-clamp-1">{room.title}</h4>
                    <p className="mt-1 text-xs text-slate-500">
                      Tạo lúc {new Date(room.createdAt).toLocaleTimeString("vi-VN")}
                    </p>
                  </div>

                  <div className="mt-5 flex items-center gap-2">
                    <Link
                      href={`/projector/${room.id}`}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-sm bg-indigo-600 px-3 py-2.5 text-xs font-bold text-white transition hover:bg-indigo-500"
                    >
                      <Presentation className="h-4 w-4" />
                      Mở Máy chiếu
                    </Link>
                    <Link
                      href={`/join?pin=${room.pinCode}`}
                      target="_blank"
                      className="inline-flex items-center justify-center gap-1 rounded-sm border border-slate-700 bg-slate-800 px-3 py-2.5 text-xs font-semibold text-slate-200 transition hover:bg-slate-700"
                      title="Mở giao diện Học sinh ở tab mới để thử Realtime"
                    >
                      <Users className="h-4 w-4 text-sky-400" />
                      Thử HS
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
