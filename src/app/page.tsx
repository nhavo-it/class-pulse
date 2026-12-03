import Link from "next/link";
import {
  Activity,
  ArrowRight,
  BellRing,
  MessageSquare,
  Presentation,
  QrCode,
  Sparkles,
  Trophy,
  Users,
  Zap,
} from "lucide-react";

export default function HomePage() {
  return (
    <main className="relative min-h-dvh overflow-hidden bg-slate-950 text-slate-50">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-40 left-1/2 h-[480px] w-[720px] -translate-x-1/2 rounded-full bg-indigo-600/20 blur-3xl" />
        <div className="absolute bottom-0 right-0 h-[360px] w-[480px] rounded-full bg-sky-500/10 blur-3xl" />
      </div>

      <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-sky-500 shadow-lg shadow-indigo-500/25">
            <Zap className="h-5 w-5 text-white" />
          </div>
          <div>
            <span className="text-xl font-bold tracking-tight">ClassPulse</span>
            <span className="ml-2 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-300 ring-1 ring-emerald-500/30">
              10 Công cụ Realtime
            </span>
          </div>
        </div>
        <nav className="flex items-center gap-3">
          <Link
            href="/join"
            className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-300 transition hover:bg-slate-800 hover:text-white"
          >
            Nhập mã PIN
          </Link>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-indigo-600/25 transition hover:bg-indigo-500"
          >
            Dành cho Giáo viên
            <ArrowRight className="h-4 w-4" />
          </Link>
        </nav>
      </header>

      <section className="relative z-10 mx-auto max-w-6xl px-6 pb-20 pt-10 md:pt-14">
        <div className="mx-auto max-w-3xl text-center">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full bg-slate-900/80 px-4 py-1.5 text-xs font-medium text-sky-300 ring-1 ring-slate-800">
            <Sparkles className="h-3.5 w-3.5" />
            Quét QR — Nhập tên — Tương tác tức thời không cần đăng nhập
          </div>
          <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-6xl">
            Lớp học tương tác{" "}
            <span className="bg-gradient-to-r from-sky-400 via-indigo-400 to-emerald-400 bg-clip-text text-transparent">
              60fps thời gian thực
            </span>
          </h1>
          <p className="mt-5 text-base leading-relaxed text-slate-300 sm:text-lg">
            Trọn bộ 10 công cụ dạy học tương tác (Mentimeter + Slido + Kahoot + Classroomscreen)
            trong một phòng học mã PIN 6 số duy nhất — tách biệt hoàn toàn màn chiếu Giáo viên và
            giao diện Mobile siêu nhẹ cho Học sinh.
          </p>
        </div>

        {/* 2 Primary Role Entry Cards */}
        <div className="mx-auto mt-10 grid max-w-4xl gap-6 md:grid-cols-2">
          <Link
            href="/join"
            className="group relative flex flex-col justify-between rounded-3xl border border-slate-800 bg-slate-900/80 p-8 transition hover:border-sky-500/50 hover:bg-slate-900"
          >
            <div>
              <div className="mb-5 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-500/15 text-sky-400 ring-1 ring-sky-500/30">
                <QrCode className="h-7 w-7" />
              </div>
              <h2 className="text-2xl font-bold text-white">Tôi là Học sinh</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">
                Nhập mã PIN 6 số từ màn chiếu hoặc quét mã QR để vào thẳng lớp học trên điện thoại.
                Không cần tạo tài khoản.
              </p>
            </div>
            <div className="mt-8 inline-flex items-center gap-2 text-base font-bold text-sky-400 transition-transform group-hover:translate-x-1">
              Vào phòng ngay
              <ArrowRight className="h-5 w-5" />
            </div>
          </Link>

          <Link
            href="/dashboard"
            className="group relative flex flex-col justify-between rounded-3xl border border-indigo-500/30 bg-gradient-to-b from-indigo-950/60 to-slate-900/90 p-8 shadow-xl shadow-indigo-950/40 transition hover:border-indigo-400/60"
          >
            <div>
              <div className="mb-5 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-500/20 text-indigo-300 ring-1 ring-indigo-400/30">
                <Presentation className="h-7 w-7" />
              </div>
              <h2 className="text-2xl font-bold text-white">Tôi là Giáo viên</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">
                Tạo phòng học mã PIN 6 số, chiếu toàn màn hình và điều khiển toàn bộ 10 công cụ
                tương tác & quản lý lớp học đồng bộ.
              </p>
            </div>
            <div className="mt-8 inline-flex items-center gap-2 text-base font-bold text-indigo-300 transition-transform group-hover:translate-x-1">
              Mở Bảng điều khiển
              <ArrowRight className="h-5 w-5" />
            </div>
          </Link>
        </div>

        {/* Full 3 Feature Groups Highlight */}
        <div className="mx-auto mt-14 grid max-w-5xl gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-2xl border border-slate-800/80 bg-slate-900/50 p-5">
            <Users className="h-6 w-6 text-sky-400" />
            <h3 className="mt-3 font-bold text-white">Word Cloud & Sticky Notes</h3>
            <p className="mt-1 text-sm text-slate-400">
              Đám mây từ phóng to theo tần suất, tường ý tưởng kéo thả gom nhóm & thả tim bình chọn.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-800/80 bg-slate-900/50 p-5">
            <Trophy className="h-6 w-6 text-emerald-400" />
            <h3 className="mt-3 font-bold text-white">Live Quiz & Vòng quay 2D</h3>
            <p className="mt-1 text-sm text-slate-400">
              Trắc nghiệm đua điểm tốc độ cao, Leaderboard trượt mượt và vòng quay Canvas 60fps nhập Excel.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-800/80 bg-slate-900/50 p-5">
            <MessageSquare className="h-6 w-6 text-violet-400" />
            <h3 className="mt-3 font-bold text-white">Live Q&A & Thang đo / Xếp hạng</h3>
            <p className="mt-1 text-sm text-slate-400">
              Hỏi đáp ẩn danh tự đẩy câu nhiều upvote, kiểm duyệt trước khi chiếu, Slider & Borda Ranking.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-800/80 bg-slate-900/50 p-5">
            <Activity className="h-6 w-6 text-lime-400" />
            <h3 className="mt-3 font-bold text-white">Đèn tín hiệu Pulse Check</h3>
            <p className="mt-1 text-sm text-slate-400">
              Đo tức thì tỷ lệ % học sinh Hiểu rõ / Hơi mơ hồ / Chưa hiểu ngay trong lúc giảng bài.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-800/80 bg-slate-900/50 p-5">
            <BellRing className="h-6 w-6 text-rose-400" />
            <h3 className="mt-3 font-bold text-white">Buzzer mili-giây & Chia nhóm</h3>
            <p className="mt-1 text-sm text-slate-400">
              Chuông bấm giành quyền chống gian lận độ trễ và chia nhóm thông minh tránh lặp lại nhóm cũ.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-800/80 bg-slate-900/50 p-5">
            <Sparkles className="h-6 w-6 text-amber-400" />
            <h3 className="mt-3 font-bold text-white">Đồng hồ & Thanh đo độ ồn</h3>
            <p className="mt-1 text-sm text-slate-400">
              Đồng hồ đếm ngược kèm nhạc nền đồng bộ máy học sinh & thanh đo độ ồn Web Audio API 60fps.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
