import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ClassPulse — Nền tảng tương tác lớp học thời gian thực",
  description:
    "Word Cloud, Vòng quay may mắn 2D, Trắc nghiệm đua điểm Live Quiz và công cụ quản lý lớp học tức thời không cần đăng nhập cho học sinh.",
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
