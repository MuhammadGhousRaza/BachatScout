"use client";

import { useEffect } from "react";
import {
  X,
  MapPin,
  ExternalLink,
  ThumbsUp,
  FileWarning,
  TrendingDown,
  Share2,
} from "lucide-react";
import { CommoditySummary, PriceReport, VERDICT_META } from "@/lib/types";
import {
  buildFairDealShareText,
  formatDistance,
  formatPKR,
  googleMapsLink,
  haversineKm,
  timeAgo,
  whatsappShareLink,
} from "@/lib/helpers";

interface CommodityDrawerProps {
  commodity: CommoditySummary | null;
  reports: PriceReport[];
  votedIds: Record<string, "confirm" | "outdated">;
  userCoords: { lat: number; lng: number } | null;
  onClose: () => void;
  onViewOnMap: (itemKey: string) => void;
  onVerify: (id: string, action: "confirm" | "outdated") => void;
  onOpenComplaint: (report: PriceReport) => void;
}

export default function CommodityDrawer({
  commodity,
  reports,
  votedIds,
  userCoords,
  onClose,
  onViewOnMap,
  onVerify,
  onOpenComplaint,
}: CommodityDrawerProps) {
  useEffect(() => {
    if (!commodity) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [commodity, onClose]);

  if (!commodity) return null;

  const sorted = reports
    .filter((r) => r.item_key === commodity.item_key)
    .sort((a, b) => a.price - b.price);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-end bg-slate-950/35 backdrop-blur-[2px] sm:items-stretch"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[88vh] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:max-h-full sm:w-[440px] sm:rounded-none">
        <div className="flex items-start justify-between gap-3 border-b border-[#E5EAE7] bg-[#0F3D2E] p-5 text-white">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-200">
              Price Comparison · per {commodity.unit}
            </div>
            <h2 className="mt-1 text-xl font-bold">
              {commodity.item_name}{" "}
              <span className="font-normal text-emerald-200/90">
                ({commodity.urdu_name})
              </span>
            </h2>
            <p className="mt-1 text-xs text-emerald-100/80">
              Official Karachi DC Rate:{" "}
              <strong className="font-mono tabular-nums text-white">
                {formatPKR(commodity.official_price)}
              </strong>
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg bg-white/10 p-1.5 text-emerald-100 hover:bg-white/20"
            aria-label="Close comparison"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid grid-cols-3 border-b border-[#E5EAE7] bg-[#F8FAF9] px-5 py-3 text-center">
          <div>
            <div className="text-[11px] text-slate-500">Lowest</div>
            <div className="font-mono text-sm font-bold tabular-nums text-emerald-700">
              {formatPKR(commodity.lowest_price)}
            </div>
          </div>
          <div className="border-x border-[#E5EAE7]">
            <div className="text-[11px] text-slate-500">City Avg</div>
            <div className="font-mono text-sm font-bold tabular-nums text-slate-900">
              {formatPKR(commodity.avg_price)}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500">Highest</div>
            <div className="font-mono text-sm font-bold tabular-nums text-rose-700">
              {formatPKR(commodity.highest_price)}
            </div>
          </div>
        </div>

        {commodity.max_saving > 0 && (
          <div className="mx-5 mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-900">
            <TrendingDown className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>
              Buy at <strong>{commodity.best_shop}</strong> ({commodity.best_area}) to
              save up to{" "}
              <strong className="font-mono tabular-nums">
                {formatPKR(commodity.max_saving)}/{commodity.unit}
              </strong>
              .
            </span>
          </div>
        )}

        <div className="slim-scroll flex-1 space-y-2.5 overflow-y-auto p-5">
          {sorted.length === 0 ? (
            <p className="text-center text-sm text-slate-500">
              No market reports yet for this item.
            </p>
          ) : (
            sorted.map((r, idx) => {
              const vMeta = VERDICT_META[r.verdict];
              const vote = votedIds[r.id];
              const distKm = userCoords
                ? haversineKm(userCoords.lat, userCoords.lng, r.lat, r.lng)
                : null;
              return (
                <div
                  key={r.id}
                  className={`rounded-2xl border p-3.5 ${
                    idx === 0
                      ? "border-emerald-300 bg-emerald-50/40"
                      : "border-[#E5EAE7] bg-white"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5">
                        {idx === 0 && (
                          <span className="rounded bg-emerald-700 px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">
                            Best
                          </span>
                        )}
                        <span className="text-sm font-semibold text-slate-900">
                          {r.shop_name}
                        </span>
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1 text-xs text-slate-500">
                        <MapPin className="h-3 w-3" /> {r.area} · {timeAgo(r.created_at)}
                        {distKm !== null && (
                          <span className="font-mono text-[11px] font-medium text-emerald-700">
                            · {formatDistance(distKm)}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-mono text-base font-bold tabular-nums text-slate-900">
                        {formatPKR(r.price)}
                      </div>
                      <span
                        className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold ${vMeta.badgeClass}`}
                      >
                        {r.variance_pct >= 0 ? `+${r.variance_pct}%` : `${r.variance_pct}%`}
                      </span>
                    </div>
                  </div>

                  {r.notes && (
                    <p className="mt-2 text-xs text-slate-600">{r.notes}</p>
                  )}

                  <div className="mt-3 flex items-center gap-2 border-t border-slate-100 pt-2.5 text-[11px]">
                    <button
                      onClick={() => onVerify(r.id, "confirm")}
                      disabled={Boolean(vote)}
                      className={`flex items-center gap-1 rounded-lg border px-2.5 py-1 font-semibold ${
                        vote === "confirm"
                          ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                          : "border-[#DCE3DF] bg-white text-slate-700 hover:bg-emerald-50 disabled:opacity-55"
                      }`}
                    >
                      <ThumbsUp className="h-3 w-3" /> {vote === "confirm" ? "Confirmed" : "Confirm"} ({r.verified_count})
                    </button>
                    <a
                      href={googleMapsLink(r.lat, r.lng)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 rounded-lg px-2 py-1 font-semibold text-slate-600 hover:text-slate-900"
                    >
                      Maps <ExternalLink className="h-3 w-3" />
                    </a>
                    {r.verdict === "fair" ? (
                      <a
                        href={whatsappShareLink(buildFairDealShareText(r))}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ml-auto flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-100"
                      >
                        <Share2 className="h-3 w-3" /> Share Deal
                      </a>
                    ) : (
                      <button
                        onClick={() => onOpenComplaint(r)}
                        className="ml-auto flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1 font-semibold text-rose-700 ring-1 ring-rose-200 hover:bg-rose-100"
                      >
                        <FileWarning className="h-3 w-3" /> Complaint
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="border-t border-[#E5EAE7] bg-white p-4">
          <button
            onClick={() => {
              onViewOnMap(commodity.item_key);
              onClose();
            }}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F3D2E] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#14523E]"
          >
            <MapPin className="h-4 w-4" />
            View {commodity.item_name} on Markets Map
          </button>
        </div>
      </div>
    </div>
  );
}
