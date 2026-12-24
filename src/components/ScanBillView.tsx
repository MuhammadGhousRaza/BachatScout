"use client";

import { useRef, useState } from "react";
import {
  Camera,
  Upload,
  Sparkles,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  FileWarning,
  ReceiptText,
  ArrowRight,
  RotateCcw,
} from "lucide-react";
import {
  KARACHI_AREAS,
  PriceReport,
  ReceiptAuditResult,
  ScannedReceiptItem,
  VERDICT_META,
} from "@/lib/types";
import { findAreaCoords, formatPKR, recomputeReceiptAudit } from "@/lib/helpers";

interface ScanBillViewProps {
  onPublishedBatch: (reports: PriceReport[]) => void;
  onOpenComplaint: (report: PriceReport, auditItems?: ScannedReceiptItem[]) => void;
}

function resizeToBase64(file: File, maxWidth = 1200): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read file"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => resolve(String(reader.result));
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) return resolve(String(reader.result));
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export default function ScanBillView({
  onPublishedBatch,
  onOpenComplaint,
}: ScanBillViewProps) {
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [audit, setAudit] = useState<ReceiptAuditResult | null>(null);
  const [shopName, setShopName] = useState("");
  const [area, setArea] = useState("Gulshan-e-Iqbal");
  const [publishing, setPublishing] = useState(false);
  const [published, setPublished] = useState(false);
  const [warning, setWarning] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fileRef = useRef<HTMLInputElement | null>(null);

  const runScan = async (payload: { imageBase64?: string; samplePreset?: string }) => {
    setScanning(true);
    setError(null);
    setWarning(null);
    setPublished(false);
    try {
      const res = await fetch("/api/scan-receipt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Scan failed");
      const result = data.audit as ReceiptAuditResult;
      setAudit(result);
      setShopName(result.shop_name);
      if (KARACHI_AREAS.some((a) => a.name === result.area)) {
        setArea(result.area);
      }
      if (data.warning) setWarning(data.warning);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not scan receipt.");
    } finally {
      setScanning(false);
    }
  };

  const handleFile = async (file?: File | null) => {
    if (!file) return;
    setAudit(null);
    setPublished(false);
    setError(null);
    try {
      const base64 = await resizeToBase64(file);
      setImageBase64(base64);
    } catch {
      setError("Could not process image.");
    }
  };

  const handlePublishToRadar = async () => {
    if (!audit || audit.items.length === 0) return;
    setPublishing(true);
    setError(null);
    try {
      const res = await fetch("/api/prices/batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shop_name: shopName.trim() || audit.shop_name,
          area,
          items: audit.items.map((i) => ({
            item_name: i.item_name,
            item_key: i.item_key,
            urdu_name: i.urdu_name,
            category: i.category,
            unit: i.unit,
            charged_unit_price: i.charged_unit_price,
            official_price: i.official_price,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to publish");
      setPublished(true);
      onPublishedBatch(data.reports as PriceReport[]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Publish failed.");
    } finally {
      setPublishing(false);
    }
  };

  const handleEditItem = (
    idx: number,
    field: "quantity" | "charged_unit_price",
    rawVal: string
  ) => {
    if (!audit) return;
    const parsed = Number(rawVal);
    if (!Number.isFinite(parsed) || parsed <= 0) return;
    const nextItems = audit.items.map((item, i) =>
      i === idx ? { ...item, [field]: parsed } : item
    );
    setAudit(
      recomputeReceiptAudit(nextItems, {
        shop_name: shopName.trim() || audit.shop_name,
        area,
        receipt_date: audit.receipt_date,
        poweredBy: audit.poweredBy,
      })
    );
    setPublished(false);
  };

  const handleDraftComplaint = () => {
    if (!audit) return;
    const worst = [...audit.items].sort((a, b) => b.variance_pct - a.variance_pct)[0];
    if (!worst) return;
    const coords = findAreaCoords(area);
    const mockReport: PriceReport = {
      id: `receipt-audit-${Date.now()}`,
      item_key: worst.item_key,
      item_name: worst.item_name,
      urdu_name: worst.urdu_name,
      category: worst.category,
      price: worst.charged_unit_price,
      unit: worst.unit,
      official_price: worst.official_price,
      variance_pct: worst.variance_pct,
      verdict: worst.verdict,
      shop_name: shopName.trim() || audit.shop_name,
      area,
      lat: coords.lat,
      lng: coords.lng,
      reporter_name: "Receipt Scanner",
      verified_count: 1,
      flag_count: 0,
      created_at: new Date().toISOString(),
    };
    onOpenComplaint(mockReport, audit.items);
  };

  return (
    <div className="mx-auto max-w-[1380px] space-y-5 px-4 py-6 sm:px-6">
      {/* Section Heading */}
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
            <Sparkles className="h-3.5 w-3.5" /> Powered by Google Gemini Vision
          </span>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            AI Grocery Receipt Auditor
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Upload a shop bill or mandi rate board to detect hidden overcharging
            against Karachi DC benchmarks in seconds.
          </p>
        </div>
        {audit && (
          <button
            onClick={() => {
              setAudit(null);
              setImageBase64(null);
              setPublished(false);
              setWarning(null);
            }}
            className="inline-flex items-center gap-1.5 self-start rounded-xl border border-[#DCE3DF] bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Scan Another Bill
          </button>
        )}
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left: Upload Panel */}
        <section className="space-y-4 lg:col-span-5">
          <div className="rounded-2xl border border-[#E5EAE7] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => handleFile(e.target.files?.[0])}
            />

            {imageBase64 ? (
              <div className="space-y-3">
                <div className="overflow-hidden rounded-xl border border-[#E5EAE7] bg-slate-50">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={imageBase64}
                    alt="Uploaded grocery receipt"
                    className="max-h-80 w-full object-contain"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => runScan({ imageBase64 })}
                    disabled={scanning}
                    className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#0F3D2E] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#14523E] disabled:opacity-60"
                  >
                    {scanning ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Auditing Receipt...
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4" />
                        Audit with Gemini Vision
                      </>
                    )}
                  </button>
                  <button
                    onClick={() => fileRef.current?.click()}
                    className="rounded-xl border border-[#DCE3DF] bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Replace
                  </button>
                </div>
              </div>
            ) : (
              <div
                onClick={() => fileRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  handleFile(e.dataTransfer.files?.[0]);
                }}
                className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#CBD5D0] bg-[#F8FAF9] px-6 py-12 text-center transition hover:border-[#0F3D2E] hover:bg-emerald-50/30"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-[#0F3D2E] shadow-sm ring-1 ring-[#E5EAE7]">
                  <Upload className="h-5 w-5" />
                </div>
                <p className="mt-3 text-sm font-semibold text-slate-900">
                  Drop receipt photo or click to upload
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Supports English, Urdu, or handwritten grocery bills (JPG, PNG, WEBP)
                </p>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    fileRef.current?.click();
                  }}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm ring-1 ring-[#DCE3DF] hover:bg-slate-50"
                >
                  <Camera className="h-3.5 w-3.5 text-emerald-700" />
                  Take Photo
                </button>
              </div>
            )}

            {/* Instant Sample Demo Bills */}
            <div className="mt-5 border-t border-[#EDF1EF] pt-4">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Try Instant Demo Receipt
              </div>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                <button
                  onClick={() => {
                    setImageBase64(null);
                    runScan({ samplePreset: "overcharged" });
                  }}
                  disabled={scanning}
                  className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50/60 px-3 py-2.5 text-left text-xs font-semibold text-rose-800 transition hover:bg-rose-50"
                >
                  <span>Overcharged Bill</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => {
                    setImageBase64(null);
                    runScan({ samplePreset: "fair" });
                  }}
                  disabled={scanning}
                  className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/60 px-3 py-2.5 text-left text-xs font-semibold text-emerald-800 transition hover:bg-emerald-50"
                >
                  <span>Fair Market Bill</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          {warning && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-800">
              {warning}
            </div>
          )}
        </section>

        {/* Right: Structured Financial Audit Panel */}
        <section className="lg:col-span-7">
          {!audit ? (
            <div className="flex h-full min-h-[380px] flex-col items-center justify-center rounded-2xl border border-[#E5EAE7] bg-white p-8 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F1F4F2] text-slate-400">
                <ReceiptText className="h-7 w-7" />
              </div>
              <h2 className="mt-4 text-base font-semibold text-slate-900">
                Audit Report Appears Here
              </h2>
              <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-500">
                Upload a receipt or select a sample bill on the left to see an
                item-by-item price check, total overpaid amount, and one-tap
                complaint generation.
              </p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-[#E5EAE7] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
              {/* Audit Verdict Banner */}
              <div
                className={`border-b px-5 py-4 ${
                  audit.overall_verdict === "overcharged"
                    ? "border-rose-200 bg-rose-50/70"
                    : audit.overall_verdict === "high"
                    ? "border-amber-200 bg-amber-50/70"
                    : "border-emerald-200 bg-emerald-50/70"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      {audit.net_diff > 0 ? (
                        <AlertTriangle className="h-4.5 w-4.5 text-rose-600" />
                      ) : (
                        <CheckCircle2 className="h-4.5 w-4.5 text-emerald-600" />
                      )}
                      <span className="text-sm font-bold text-slate-900">
                        {audit.net_diff > 0
                          ? `Overcharged by ${formatPKR(audit.net_diff)}`
                          : `Fair Deal — Saved ${formatPKR(Math.abs(audit.net_diff))}`}
                      </span>
                      <span className="rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-semibold text-slate-600 ring-1 ring-black/5">
                        {audit.poweredBy === "gemini" ? "Gemini Vision" : "Demo Audit"}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700">{audit.summary}</p>
                  </div>
                  <div className="text-right">
                    <div className="text-[11px] font-medium text-slate-500">
                      Bill vs Fair Total
                    </div>
                    <div className="font-mono text-sm font-bold tabular-nums text-slate-900">
                      {formatPKR(audit.total_charged)}{" "}
                      <span className="font-normal text-slate-400">
                        / {formatPKR(audit.total_fair)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Editable Shop Meta */}
              <div className="grid gap-3 border-b border-[#EDF1EF] bg-[#F8FAF9] px-5 py-3 sm:grid-cols-2">
                <div>
                  <label className="text-[11px] font-semibold text-slate-500">
                    Shop / Store Name
                  </label>
                  <input
                    type="text"
                    value={shopName}
                    onChange={(e) => setShopName(e.target.value)}
                    className="mt-1 h-9 w-full rounded-lg border border-[#DCE3DF] bg-white px-3 text-xs font-medium text-slate-900 focus:border-[#0F3D2E] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-500">
                    Karachi Area
                  </label>
                  <select
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                    className="mt-1 h-9 w-full rounded-lg border border-[#DCE3DF] bg-white px-3 text-xs font-medium text-slate-900 focus:border-[#0F3D2E] focus:outline-none"
                  >
                    {KARACHI_AREAS.map((a) => (
                      <option key={a.name} value={a.name}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Line-Item Financial Audit Table */}
              <div className="border-b border-[#EDF1EF] bg-white px-5 py-2 text-[11px] text-slate-500">
                Tip: Edit any <strong className="text-slate-700">Qty</strong> or{" "}
                <strong className="text-slate-700">Charged</strong> rate below to recalculate totals before publishing.
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[580px] text-left">
                  <thead>
                    <tr className="border-b border-[#EDF1EF] text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      <th className="px-5 py-2.5">Item</th>
                      <th className="px-3 py-2.5 text-right">Qty</th>
                      <th className="px-3 py-2.5 text-right">Charged (Rs.)</th>
                      <th className="px-3 py-2.5 text-right">DC Rate</th>
                      <th className="px-3 py-2.5 text-right">Difference</th>
                      <th className="px-5 py-2.5 text-right">Verdict</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F4F2] text-xs">
                    {audit.items.map((item, idx) => {
                      const vMeta = VERDICT_META[item.verdict];
                      return (
                        <tr key={`${item.item_key}-${idx}`}>
                          <td className="px-5 py-3">
                            <div className="font-semibold text-slate-900">
                              {item.item_name}
                            </div>
                            <div className="text-[11px] text-slate-400" dir="auto">
                              {item.urdu_name}
                            </div>
                          </td>
                          <td className="px-3 py-2 text-right">
                            <div className="inline-flex items-center gap-1">
                              <input
                                type="number"
                                min={0.25}
                                step={0.25}
                                aria-label={`${item.item_name} quantity`}
                                value={item.quantity}
                                onChange={(e) =>
                                  handleEditItem(idx, "quantity", e.target.value)
                                }
                                className="h-7 w-14 rounded-lg border border-[#DCE3DF] bg-[#F8FAF9] px-1.5 text-right font-mono text-xs tabular-nums text-slate-800 focus:border-[#0F3D2E] focus:bg-white focus:outline-none"
                              />
                              <span className="text-[10px] text-slate-400">
                                {item.unit}
                              </span>
                            </div>
                          </td>
                          <td className="px-3 py-2 text-right">
                            <input
                              type="number"
                              min={1}
                              step={1}
                              aria-label={`${item.item_name} charged unit price`}
                              value={item.charged_unit_price}
                              onChange={(e) =>
                                handleEditItem(
                                  idx,
                                  "charged_unit_price",
                                  e.target.value
                                )
                              }
                              className="h-7 w-20 rounded-lg border border-[#DCE3DF] bg-[#F8FAF9] px-2 text-right font-mono text-xs font-semibold tabular-nums text-slate-900 focus:border-[#0F3D2E] focus:bg-white focus:outline-none"
                            />
                          </td>
                          <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-500">
                            {formatPKR(item.official_price)}
                          </td>
                          <td
                            className={`px-3 py-3 text-right font-mono font-semibold tabular-nums ${
                              item.diff_total > 0
                                ? "text-rose-700"
                                : "text-emerald-700"
                            }`}
                          >
                            {item.diff_total > 0
                              ? `+${formatPKR(item.diff_total)}`
                              : formatPKR(item.diff_total)}
                          </td>
                          <td className="px-5 py-3 text-right">
                            <span
                              className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${vMeta.badgeClass}`}
                            >
                              {vMeta.shortLabel}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Footer Actions */}
              <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[#EDF1EF] bg-[#F8FAF9] px-5 py-3.5">
                {audit.net_diff > 0 ? (
                  <button
                    onClick={handleDraftComplaint}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
                  >
                    <FileWarning className="h-4 w-4" />
                    {audit.items.filter((i) => i.diff_total > 0).length > 1
                      ? `Draft Full-Bill Complaint (${audit.items.filter((i) => i.diff_total > 0).length} items)`
                      : "Draft DC Complaint"}
                  </button>
                ) : (
                  <span className="text-xs font-medium text-emerald-700">
                    Share this fair-price shop with Karachi shoppers!
                  </span>
                )}

                <button
                  onClick={handlePublishToRadar}
                  disabled={publishing || published}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white shadow-sm transition ${
                    published
                      ? "bg-emerald-600"
                      : "bg-[#0F3D2E] hover:bg-[#14523E]"
                  } disabled:opacity-80`}
                >
                  {publishing ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4" />
                  )}
                  {published
                    ? "Published to Live Radar"
                    : `Save ${audit.items.length} Prices to Live Map`}
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
