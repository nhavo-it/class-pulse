"use client";

import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Check, Copy, ExternalLink, X } from "lucide-react";

interface QrModalProps {
  open: boolean;
  onClose: () => void;
  pinCode: string;
  roomTitle: string;
  joinUrl: string;
}

export function QrJoinModal({ open, onClose, pinCode, roomTitle, joinUrl }: QrModalProps) {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(joinUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard restrictions
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-6 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-xl rounded-3xl border border-slate-700 bg-slate-900 p-8 text-center shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-5 top-5 rounded-xl p-2 text-slate-400 transition hover:bg-slate-800 hover:text-white"
          aria-label="Đóng cửa sổ QR"
        >
          <X className="h-6 w-6" />
        </button>

        <p className="text-sm font-bold uppercase tracking-widest text-sky-400">
          Quét mã QR để vào lớp ngay
        </p>
        <h2 className="mt-1 text-2xl font-extrabold text-white">{roomTitle}</h2>

        <div className="mx-auto mt-6 inline-block rounded-3xl bg-white p-5 shadow-xl">
          <QRCodeSVG value={joinUrl} size={260} level="M" includeMargin={false} />
        </div>

        <div className="mt-6">
          <p className="text-xs font-bold uppercase tracking-widest text-slate-400">
            Hoặc nhập mã PIN tại /join
          </p>
          <div className="mt-1 font-mono text-6xl font-black tracking-[0.25em] text-sky-400">
            {pinCode}
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-semibold text-slate-200 transition hover:bg-slate-700"
          >
            {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
            {copied ? "Đã sao chép liên kết" : "Sao chép link vào phòng"}
          </button>
          <a
            href={joinUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-sky-500"
          >
            Mở tab Học sinh thử nghiệm
            <ExternalLink className="h-4 w-4" />
          </a>
        </div>
      </div>
    </div>
  );
}
