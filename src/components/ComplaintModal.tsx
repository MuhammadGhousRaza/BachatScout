"use client";

import { useEffect, useState } from "react";
import {
  X,
  Copy,
  Check,
  Download,
  MessageCircle,
  Loader2,
  FileWarning,
} from "lucide-react";
import { PriceReport, ScannedReceiptItem } from "@/lib/types";
import { whatsappShareLink } from "@/lib/helpers";

interface ComplaintModalProps {
  report: PriceReport | null;
  auditItems?: ScannedReceiptItem[];
  onClose: () => void;
}

const AUTHORITIES = [
  "Commissioner Karachi Price Control Cell (DC Office)",
  "Bureau of Supply & Prices Sindh",
  "Assistant Commissioner (Local Area)",
];

export default function ComplaintModal({
  report,
  auditItems,
  onClose,
}: ComplaintModalProps) {
  const [authority, setAuthority] = useState(AUTHORITIES[0]);
  const [language, setLanguage] = useState<"en" | "roman_urdu">("en");
  const [draft, setDraft] = useState("");
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const itemsCount = auditItems?.filter((i) => i.diff_total > 0).length || 0;
  const requestKey = report
    ? `${report.id}|${authority}|${language}|${itemsCount}`
    : null;
  const loading = Boolean(requestKey && loadedKey !== requestKey);

  useEffect(() => {
    if (!report) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [report, onClose]);

  useEffect(() => {
    if (!report || !requestKey) return;
    let active = true;

    fetch("/api/complaint", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        report,
        authority,
        language,
        items: auditItems,
      }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        setDraft(data.complaint || "");
        setLoadedKey(requestKey);
      })
      .catch(() => {
        if (!active) return;
        setDraft("Unable to draft complaint right now.");
        setLoadedKey(requestKey);
      });

    return () => {
      active = false;
    };
  }, [report, auditItems, authority, language, requestKey]);

  if (!report) return null;

  const copyText = async () => {
    await navigator.clipboard.writeText(draft);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const downloadTxt = () => {
    const blob = new Blob([draft], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `bachatscout-complaint-${report.item_key}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-3 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-[#E5EAE7] bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#E5EAE7] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
              <FileWarning className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                {itemsCount > 1
                  ? `Full-Bill Overcharge Complaint (${itemsCount} Items)`
                  : "Official Overcharge Complaint"}
              </h2>
              <p className="text-[11px] text-slate-500">
                Evidence-ready draft with GPS pin and DC rate comparison
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close complaint modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="text-[11px] font-semibold text-slate-600">
                Authority
              </label>
              <select
                value={authority}
                onChange={(e) => setAuthority(e.target.value)}
                className="mt-1 h-9 w-full rounded-xl border border-[#DCE3DF] bg-[#F8FAF9] px-2.5 text-xs font-medium text-slate-900 focus:border-[#0F3D2E] focus:outline-none"
              >
                {AUTHORITIES.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-600">
                Language
              </label>
              <div className="mt-1 grid h-9 grid-cols-2 rounded-xl border border-[#DCE3DF] bg-[#F1F4F2] p-0.5 text-xs font-semibold">
                <button
                  onClick={() => setLanguage("en")}
                  className={`rounded-lg transition ${
                    language === "en" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"
                  }`}
                >
                  EN
                </button>
                <button
                  onClick={() => setLanguage("roman_urdu")}
                  className={`rounded-lg transition ${
                    language === "roman_urdu"
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-500"
                  }`}
                >
                  Urdu
                </button>
              </div>
            </div>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between text-[11px] text-slate-500">
              <span>Editable Message</span>
              {loading && (
                <span className="flex items-center gap-1 text-[#0F3D2E]">
                  <Loader2 className="h-3 w-3 animate-spin" /> Drafting...
                </span>
              )}
            </div>
            <textarea
              rows={9}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              className="slim-scroll w-full rounded-xl border border-[#DCE3DF] bg-[#F8FAF9] p-3 font-mono text-xs leading-relaxed text-slate-800 focus:border-[#0F3D2E] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <button
              onClick={copyText}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-[#DCE3DF] bg-white py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
              {copied ? "Copied" : "Copy"}
            </button>
            <button
              onClick={downloadTxt}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-[#DCE3DF] bg-white py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-4 w-4" /> Save .TXT
            </button>
            <a
              href={whatsappShareLink(draft)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <MessageCircle className="h-4 w-4" /> WhatsApp
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
