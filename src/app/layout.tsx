import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ClassPulse — Nền tảng tương tác lớp học",
  description:
    "Đám mây từ, Vòng quay may mắn, Trắc nghiệm đua điểm, Hỏi đáp ẩn danh và các công cụ quản lý lớp học tức thì không cần đăng nhập cho học sinh.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#0b1120",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi">
      <body className="min-h-dvh bg-slate-950 text-slate-50 antialiased selection:bg-indigo-500/30">
        {children}
      </body>
    </html>
  );
}
