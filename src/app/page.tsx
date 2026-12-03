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
        <div className="absolute -top-40 left-1/2 h-[480px] w-[720px] -translate-x-1/2 rounded-full bg-indigo-600/15 blur-3xl" />
        <div className="absolute bottom-0 right-0 h-[360px] w-[480px] rounded-full bg-sky-500/10 blur-3xl" />
      </div>

      <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-sky-500 shadow-lg shadow-indigo-500/20">
            <Zap className="h-5 w-5 text-white" />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xl font-bold tracking-tight">ClassPulse</span>
            <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-xs font-medium text-emerald-300 ring-1 ring-emerald-500/30">
              10 Công cụ lớp học
            </span>
          </div>
        </div>
        <nav className="flex items-center gap-2.5">
          <Link
            href="/join"
            className="rounded-md px-4 py-2 text-sm font-semibold text-slate-300 transition hover:bg-slate-800 hover:text-white"
          >
            Nhập mã PIN
          </Link>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-indigo-600/20 transition hover:bg-indigo-500"
          >
            Dành cho Giáo viên
            <ArrowRight className="h-4 w-4" />
          </Link>
        </nav>
      </header>

      <section className="relative z-10 mx-auto max-w-6xl px-6 pb-20 pt-10 md:pt-14">
        <div className="mx-auto max-w-3xl text-center">
          <div className="mb-5 inline-flex items-center gap-2 rounded-md bg-slate-900/90 px-3.5 py-1.5 text-xs font-medium text-sky-300 ring-1 ring-slate-800">
            <Sparkles className="h-3.5 w-3.5" />
            Quét mã QR — Nhập tên — Tham gia ngay không cần đăng nhập
          </div>
          <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-6xl">
            Tương tác lớp học{" "}
            <span className="bg-gradient-to-r from-sky-400 via-indigo-400 to-emerald-400 bg-clip-text text-transparent">
              sinh động tức thì
            </span>
          </h1>
          <p className="mt-5 text-base leading-relaxed text-slate-300 sm:text-lg">
            Trọn bộ 10 công cụ hỗ trợ giảng dạy trong một phòng học mã PIN 6 số duy nhất — màn hình
            trình chiếu rõ nét cho giáo viên và giao diện gọn nhẹ trên điện thoại cho học sinh.
          </p>
        </div>

        {/* 2 Primary Role Entry Cards */}
        <div className="mx-auto mt-10 grid max-w-4xl gap-5 md:grid-cols-2">
          <Link
            href="/join"
            className="group relative flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-900/80 p-7 transition hover:border-sky-500/50 hover:bg-slate-900"
          >
            <div>
              <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-lg bg-sky-500/15 text-sky-400 ring-1 ring-sky-500/30">
                <QrCode className="h-6 w-6" />
              </div>
              <h2 className="text-2xl font-bold text-white">Tôi là Học sinh</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">
                Nhập mã PIN 6 số từ màn chiếu hoặc quét mã QR để vào thẳng lớp học trên điện thoại.
                Không cần tạo tài khoản.
              </p>
            </div>
            <div className="mt-7 inline-flex items-center gap-2 text-base font-bold text-sky-400 transition-transform group-hover:translate-x-1">
              Vào phòng ngay
              <ArrowRight className="h-5 w-5" />
            </div>
          </Link>

          <Link
            href="/dashboard"
            className="group relative flex flex-col justify-between rounded-xl border border-indigo-500/30 bg-gradient-to-b from-indigo-950/60 to-slate-900/90 p-7 shadow-xl shadow-indigo-950/40 transition hover:border-indigo-400/60"
          >
            <div>
              <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-lg bg-indigo-500/20 text-indigo-300 ring-1 ring-indigo-400/30">
                <Presentation className="h-6 w-6" />
              </div>
              <h2 className="text-2xl font-bold text-white">Tôi là Giáo viên</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">
                Tạo phòng học mã PIN 6 số, mở màn hình máy chiếu và chuyển đổi linh hoạt giữa 10 hoạt
                động tương tác & quản lý lớp học.
              </p>
            </div>
            <div className="mt-7 inline-flex items-center gap-2 text-base font-bold text-indigo-300 transition-transform group-hover:translate-x-1">
              Mở Bảng điều khiển
              <ArrowRight className="h-5 w-5" />
            </div>
          </Link>
        </div>

        {/* Full Feature Highlights (Pure Classroom Value) */}
        <div className="mx-auto mt-12 grid max-w-5xl gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-lg border border-slate-800/90 bg-slate-900/50 p-5">
            <Users className="h-6 w-6 text-sky-400" />
            <h3 className="mt-3 font-bold text-white">Đám mây từ & Tường ý tưởng</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-400">
              Thu thập từ khóa tự phóng to theo tần suất, dán thẻ ý kiến nhiều màu, kéo thả gom nhóm
              và thả tim bình chọn ngay trên lớp.
            </p>
          </div>
          <div className="rounded-lg border border-slate-800/90 bg-slate-900/50 p-5">
            <Trophy className="h-6 w-6 text-emerald-400" />
            <h3 className="mt-3 font-bold text-white">Trắc nghiệm đua điểm & Vòng quay</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-400">
              Thi đua trả lời nhanh với bảng xếp hạng trực tiếp; quay số gọi tên từ danh sách lớp
              hoặc file Excel kèm hiệu ứng pháo hoa.
            </p>
          </div>
          <div className="rounded-lg border border-slate-800/90 bg-slate-900/50 p-5">
            <MessageSquare className="h-6 w-6 text-violet-400" />
            <h3 className="mt-3 font-bold text-white">Hỏi đáp ẩn danh & Bình chọn</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-400">
              Học sinh đặt câu hỏi ẩn danh, câu được quan tâm nhất tự đẩy lên đầu; hỗ trợ duyệt trước
              khi chiếu, thang đánh giá và xếp hạng ưu tiên.
            </p>
          </div>
          <div className="rounded-lg border border-slate-800/90 bg-slate-900/50 p-5">
            <Activity className="h-6 w-6 text-lime-400" />
            <h3 className="mt-3 font-bold text-white">Đèn tín hiệu hiểu bài</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-400">
              Nắm bắt nhanh mức độ tiếp thu của cả lớp qua 3 trạng thái Hiểu rõ, Hơi mơ hồ và Chưa
              hiểu với biểu đồ phần trăm trực quan.
            </p>
          </div>
          <div className="rounded-lg border border-slate-800/90 bg-slate-900/50 p-5">
            <BellRing className="h-6 w-6 text-rose-400" />
            <h3 className="mt-3 font-bold text-white">Chuông giành quyền & Chia nhóm</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-400">
              Biến điện thoại thành chuông bấm giành quyền trả lời công bằng; chia nhóm ngẫu nhiên tự
              động tránh lặp lại nhóm cũ.
            </p>
          </div>
          <div className="rounded-lg border border-slate-800/90 bg-slate-900/50 p-5">
            <Sparkles className="h-6 w-6 text-amber-400" />
            <h3 className="mt-3 font-bold text-white">Đồng hồ & Thanh đo độ ồn</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-400">
              Đồng hồ đếm ngược kèm nhạc nền nhẹ nhàng hiển thị đồng bộ cho cả lớp và thanh đo độ ồn
              nhắc giữ trật tự khi cần thiết.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
