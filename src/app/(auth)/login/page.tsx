"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, ArrowLeft, ShieldCheck, Zap } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { isDemoMode } from "@/lib/supabase/env";

function GoogleIcon() {
  return (
    <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.53 5.53 0 0 1-2.4 3.63v3.01h3.88c2.27-2.09 3.54-5.17 3.54-8.88z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.01c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.1A11.99 11.99 0 0 0 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.28a7.21 7.21 0 0 1 0-4.56v-3.1H1.29a12 12 0 0 0 0 10.76l3.99-3.1z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0A11.99 11.99 0 0 0 1.29 6.62l3.99 3.1c.95-2.85 3.6-4.97 6.72-4.97z"
      />
    </svg>
  );
}

function TeacherGoogleLoginInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/dashboard";
  const oauthError = searchParams.get("error");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(
    oauthError ? "Đăng nhập Google không thành công. Vui lòng thử lại." : null
  );

  const demo = isDemoMode();

  const handleGoogleSignIn = async () => {
    setError(null);
    setLoading(true);

    if (demo) {
      router.push("/dashboard");
      return;
    }

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setError("Chưa cấu hình biến môi trường Supabase.");
      setLoading(false);
      return;
    }

    const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`;
    const { error: signInErr } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo,
        queryParams: {
          prompt: "select_account",
        },
      },
    });

    if (signInErr) {
      setError(signInErr.message);
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col bg-slate-950 px-6 py-6 text-slate-50">
      <div className="mx-auto flex w-full max-w-md items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-sm font-medium text-slate-400 hover:bg-slate-900 hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Trang chủ
        </Link>
        <div className="flex items-center gap-1.5 text-sm font-bold text-white">
          <Zap className="h-4 w-4 text-indigo-400" />
          ClassPulse
        </div>
      </div>

      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">
        <div className="rounded-3xl border border-slate-800 bg-slate-900/90 p-8 text-center shadow-2xl">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-sky-500 shadow-lg shadow-indigo-500/25">
            <Zap className="h-7 w-7 text-white" />
          </div>

          <h1 className="mt-5 text-2xl font-extrabold text-white">
            Đăng nhập Giáo viên
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            Sử dụng tài khoản Google để tạo phòng học, lưu bộ đề Quiz và điều khiển màn hình chiếu.
          </p>

          {error && (
            <div className="mt-5 flex items-start gap-2 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-left text-xs text-rose-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={loading}
            className="mt-7 flex min-h-[54px] w-full items-center justify-center gap-3 rounded-2xl bg-white px-5 py-3.5 text-base font-bold text-slate-900 shadow-lg transition hover:bg-slate-100 active:scale-[0.98] disabled:opacity-60"
          >
            <GoogleIcon />
            <span>
              {loading
                ? "Đang chuyển sang Google..."
                : demo
                ? "Vào Dashboard (Chế độ Demo)"
                : "Tiếp tục với Google"}
            </span>
          </button>

          <div className="mt-6 flex items-center justify-center gap-2 text-xs text-slate-500">
            <ShieldCheck className="h-4 w-4 text-emerald-500" />
            <span>Chỉ hỗ trợ Google OAuth — không cần tạo mật khẩu mới</span>
          </div>

          <div className="mt-6 border-t border-slate-800 pt-5 text-xs text-slate-400">
            Bạn là học sinh?{" "}
            <Link href="/join" className="font-bold text-sky-400 hover:text-sky-300">
              Vào phòng bằng mã PIN không cần đăng nhập →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function TeacherLoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center bg-slate-950 text-slate-400">
          Đang tải...
        </div>
      }
    >
      <TeacherGoogleLoginInner />
    </Suspense>
  );
}
