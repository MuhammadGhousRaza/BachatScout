"use client";

import { useEffect, useState } from "react";
import {
  X,
  Sparkles,
  Loader2,
  CheckCircle2,
  Mic,
  MicOff,
  AlertCircle,
} from "lucide-react";
import {
  KARACHI_AREAS,
  OfficialRate,
  PriceReport,
  VERDICT_META,
} from "@/lib/types";
import { computeVerdict, formatPKR } from "@/lib/helpers";

interface AddPriceModalProps {
  open: boolean;
  rates: OfficialRate[];
  onClose: () => void;
  onCreated: (report: PriceReport) => void;
}

interface SpeechRec {
  lang: string;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

export default function AddPriceModal({
  open,
  rates,
  onClose,
  onCreated,
}: AddPriceModalProps) {
  const [quickText, setQuickText] = useState("");
  const [selectedKey, setSelectedKey] = useState("onion");
  const [price, setPrice] = useState("120");
  const [shopName, setShopName] = useState("");
  const [area, setArea] = useState("Gulshan-e-Iqbal");
  const [notes, setNotes] = useState("");
  const [reporterName, setReporterName] = useState("");

  const [parsing, setParsing] = useState(false);
  const [listening, setListening] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const currentRate =
    rates.find((r) => r.item_key === selectedKey) || rates[0];
  const numericPrice = Number(price) || 0;
  const preview =
    numericPrice > 0 && currentRate
      ? computeVerdict(numericPrice, currentRate.official_price)
      : null;

  const handleSmartParse = async (override?: string) => {
    const text = (override ?? quickText).trim();
    if (text.length < 4) return;
    setParsing(true);
    setError(null);
    setBanner(null);
    try {
      const res = await fetch("/api/parse-price", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not parse");
      const p = data.parsed;
      if (p.item_key && rates.some((r) => r.item_key === p.item_key)) {
        setSelectedKey(p.item_key);
      }
      if (p.price) setPrice(String(p.price));
      if (p.shop_name) setShopName(p.shop_name);
      if (p.area && KARACHI_AREAS.some((a) => a.name === p.area)) setArea(p.area);
      if (p.notes) setNotes(p.notes);
      setBanner(
        data.mode === "live"
          ? "Parsed with Gemini AI — review and publish below."
          : "Smart parser filled fields — review and publish below."
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Parsing failed");
    } finally {
      setParsing(false);
    }
  };

  const handleVoice = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRec;
      webkitSpeechRecognition?: new () => SpeechRec;
    };
    const Rec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Rec) {
      setError("Voice input works best on Chrome or Edge.");
      return;
    }
    const rec = new Rec();
    rec.lang = "ur-PK";
    rec.interimResults = false;
    rec.onresult = (ev) => {
      const t = ev.results[0]?.[0]?.transcript || "";
      if (t) {
        setQuickText(t);
        handleSmartParse(t);
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    setListening(true);
    rec.start();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentRate || numericPrice <= 0 || shopName.trim().length < 2) {
      setError("Please enter a valid price and shop name.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/prices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          item_key: currentRate.item_key,
          item_name: currentRate.item_name,
          urdu_name: currentRate.urdu_name,
          category: currentRate.category,
          unit: currentRate.unit,
          official_price: currentRate.official_price,
          price: numericPrice,
          shop_name: shopName.trim(),
          area,
          notes: notes.trim() || null,
          reporter_name: reporterName.trim() || "Karachi Shopper",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save price");
      onCreated(data.report as PriceReport);
      setQuickText("");
      setShopName("");
      setNotes("");
      setBanner(null);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save price.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-3 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-[#E5EAE7] bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#E5EAE7] px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Submit a Live Market Price
            </h2>
            <p className="text-xs text-slate-500">
              Help Karachi shoppers spot fair deals and overcharging instantly
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          {/* AI Quick Input */}
          <div className="rounded-xl border border-[#DCE3DF] bg-[#F8FAF9] p-3">
            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-700">
                <Sparkles className="h-3.5 w-3.5 text-emerald-700" />
                Quick Roman Urdu / Voice Entry
              </label>
              <button
                type="button"
                onClick={handleVoice}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition ${
                  listening
                    ? "bg-rose-600 text-white"
                    : "bg-white text-slate-700 ring-1 ring-[#DCE3DF] hover:bg-slate-50"
                }`}
              >
                {listening ? (
                  <>
                    <MicOff className="h-3 w-3" /> Listening...
                  </>
                ) : (
                  <>
                    <Mic className="h-3 w-3" /> Voice
                  </>
                )}
              </button>
            </div>
            <div className="mt-2 flex gap-2">
              <input
                type="text"
                value={quickText}
                onChange={(e) => setQuickText(e.target.value)}
                placeholder='e.g. "Saddar mein tamatar 140 rupay kilo mila"'
                className="h-9 flex-1 rounded-lg border border-[#DCE3DF] bg-white px-3 text-xs text-slate-900 focus:border-[#0F3D2E] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => handleSmartParse()}
                disabled={parsing}
                className="h-9 shrink-0 rounded-lg bg-[#0F3D2E] px-3 text-xs font-semibold text-white hover:bg-[#14523E] disabled:opacity-60"
              >
                {parsing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Fill"}
              </button>
            </div>
          </div>

          {banner && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              {banner}
            </div>
          )}

          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-700">
                Commodity
              </label>
              <select
                value={selectedKey}
                onChange={(e) => {
                  setSelectedKey(e.target.value);
                  const next = rates.find((r) => r.item_key === e.target.value);
                  if (next) setPrice(String(next.official_price));
                }}
                className="mt-1 h-10 w-full rounded-xl border border-[#DCE3DF] bg-white px-3 text-sm text-slate-900 focus:border-[#0F3D2E] focus:outline-none"
              >
                {rates.map((r) => (
                  <option key={r.item_key} value={r.item_key}>
                    {r.item_name} ({r.urdu_name})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">
                Price (Rs. / {currentRate?.unit || "kg"})
              </label>
              <input
                type="number"
                required
                min={1}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-[#DCE3DF] bg-white px-3 font-mono text-sm font-semibold tabular-nums text-slate-900 focus:border-[#0F3D2E] focus:outline-none"
              />
            </div>
          </div>

          {/* Live Verdict Preview */}
          {preview && currentRate && (
            <div className="flex items-center justify-between rounded-xl border border-[#E5EAE7] bg-[#F8FAF9] px-3.5 py-2.5 text-xs">
              <span className="text-slate-600">
                Official DC Rate:{" "}
                <strong className="font-mono tabular-nums text-slate-900">
                  {formatPKR(currentRate.official_price)}/{currentRate.unit}
                </strong>
              </span>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                  VERDICT_META[preview.verdict].badgeClass
                }`}
              >
                {VERDICT_META[preview.verdict].label} (
                {preview.variance_pct > 0
                  ? `+${preview.variance_pct}%`
                  : `${preview.variance_pct}%`}
                )
              </span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-700">
                Shop / Market Name *
              </label>
              <input
                type="text"
                required
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                placeholder="e.g. Empress Market Stall 4"
                className="mt-1 h-10 w-full rounded-xl border border-[#DCE3DF] bg-white px-3 text-sm text-slate-900 focus:border-[#0F3D2E] focus:outline-none"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">Area</label>
              <select
                value={area}
                onChange={(e) => setArea(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-[#DCE3DF] bg-white px-3 text-sm text-slate-900 focus:border-[#0F3D2E] focus:outline-none"
              >
                {KARACHI_AREAS.map((a) => (
                  <option key={a.name} value={a.name}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-700">
                Your Name (Optional)
              </label>
              <input
                type="text"
                value={reporterName}
                onChange={(e) => setReporterName(e.target.value)}
                placeholder="Karachi Shopper"
                className="mt-1 h-9 w-full rounded-xl border border-[#DCE3DF] px-3 text-xs focus:border-[#0F3D2E] focus:outline-none"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">
                Note (Optional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Fresh stock / no chart"
                className="mt-1 h-9 w-full rounded-xl border border-[#DCE3DF] px-3 text-xs focus:border-[#0F3D2E] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-[#EDF1EF] pt-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#DCE3DF] px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex items-center gap-1.5 rounded-xl bg-[#0F3D2E] px-5 py-2 text-xs font-semibold text-white transition hover:bg-[#14523E] disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
              Publish Live
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
