"use client";

import { useEffect, useState } from "react";
import { X, Copy, Check, QrCode, ExternalLink } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";

interface QRDemoModalProps {
  open: boolean;
  onClose: () => void;
  supabaseMode: "live" | "demo";
}

export default function QRDemoModal({
  open,
  onClose,
  supabaseMode,
}: QRDemoModalProps) {
  const [customUrl, setCustomUrl] = useState<string | null>(null);
  const [lanIp, setLanIp] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open || typeof window === "undefined") return;
    const origin = window.location.origin;
    const isLocalHost =
      origin.includes("localhost") || origin.includes("127.0.0.1");
    if (!isLocalHost) return;

    let active = true;
    fetch("/api/network-info")
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        setLanIp(data?.lanIp || null);
      })
      .catch(() => {
        if (!active) return;
        setLanIp(null);
      });

    return () => {
      active = false;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const defaultUrl =
    typeof window === "undefined"
      ? "https://bachat-scout.vercel.app/?add=1"
      : (window.location.origin.includes("localhost") ||
          window.location.origin.includes("127.0.0.1")) &&
        lanIp
      ? `http://${lanIp}:${window.location.port || "3000"}/?add=1`
      : `${window.location.origin}/?add=1`;

  const url = customUrl ?? defaultUrl;
  const lanDetected = Boolean(lanIp && customUrl === null && url.includes(lanIp));
  const isLocal = url.includes("localhost") || url.includes("127.0.0.1");

  const handleCopy = async () => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(url);
      } else {
        const input = document.createElement("input");
        input.value = url;
        document.body.appendChild(input);
        input.select();
        document.execCommand("copy");
        document.body.removeChild(input);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-sm overflow-hidden rounded-2xl border border-[#E5EAE7] bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#E5EAE7] px-5 py-4">
          <div className="flex items-center gap-2">
            <QrCode className="h-4.5 w-4.5 text-[#0F3D2E]" />
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Audience Live Demo QR
              </h2>
              <p className="text-[11px] text-slate-500">
                Scan to submit a live price from any phone
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close QR modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-6 text-center">
          <div className="mx-auto inline-flex rounded-2xl border border-[#E5EAE7] bg-white p-4 shadow-sm">
            <QRCodeSVG
              value={url || "https://bachat-scout.vercel.app/?add=1"}
              size={196}
              level="M"
              fgColor="#0F3D2E"
            />
          </div>

          <div className="inline-flex items-center gap-2 rounded-full bg-[#F8FAF9] px-3 py-1 text-[11px] font-medium text-slate-600 ring-1 ring-[#E5EAE7]">
            <span
              className={`h-2 w-2 rounded-full ${
                supabaseMode === "live" ? "bg-emerald-500" : "bg-amber-400"
              }`}
            />
            {supabaseMode === "live"
              ? "Supabase Realtime active"
              : "Paste live Supabase keys for multi-device sync"}
          </div>

          {lanDetected && (
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-800">
              LAN URL detected (<code>{lanIp}</code>). Campus/public Wi-Fi or Windows Firewall often blocks phone-to-laptop traffic — for guaranteed phone scanning, paste your <strong>Vercel HTTPS URL</strong> below.
            </p>
          )}

          {isLocal && (
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
              Currently pointing to <code>localhost</code>. Paste your Vercel URL
              below so phones on the Wi-Fi can scan it.
            </p>
          )}

          <div className="flex gap-2">
            <input
              type="text"
              value={url}
              onChange={(e) => setCustomUrl(e.target.value)}
              className="h-9 flex-1 rounded-xl border border-[#DCE3DF] bg-[#F8FAF9] px-3 font-mono text-[11px] text-slate-700 focus:border-[#0F3D2E] focus:outline-none"
            />
            <button
              onClick={handleCopy}
              className="flex h-9 items-center gap-1 rounded-xl bg-[#0F3D2E] px-3 text-xs font-semibold text-white hover:bg-[#14523E]"
              title="Copy QR URL"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            </button>
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-9 items-center justify-center rounded-xl border border-[#DCE3DF] bg-white px-2.5 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              title="Test QR URL in new tab"
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
