"use client";

import dynamic from "next/dynamic";
import { useCallback, useMemo, useState } from "react";
import {
  Search,
  MapPin,
  FileWarning,
  ThumbsUp,
  List,
  Map as MapIcon,
  ExternalLink,
  Navigation,
  Share2,
} from "lucide-react";
import {
  KARACHI_AREAS,
  OfficialRate,
  PriceReport,
  PriceVerdict,
  VERDICT_META,
} from "@/lib/types";
import {
  buildFairDealShareText,
  formatDistance,
  formatPKR,
  googleMapsLink,
  haversineKm,
  timeAgo,
  whatsappShareLink,
} from "@/lib/helpers";

const MarketsMap = dynamic(() => import("./MarketsMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-[#EDF1EF] text-sm font-medium text-slate-500">
      Loading Karachi price map...
    </div>
  ),
});

interface MarketsMapViewProps {
  rates: OfficialRate[];
  reports: PriceReport[];
  initialItemKey?: string;
  userCoords: { lat: number; lng: number } | null;
  onLocateUser: () => void;
  votedIds: Record<string, "confirm" | "outdated">;
  onVerify: (id: string, action: "confirm" | "outdated") => void;
  onOpenComplaint: (report: PriceReport) => void;
}

export default function MarketsMapView({
  rates,
  reports,
  initialItemKey = "all",
  userCoords,
  onLocateUser,
  votedIds,
  onVerify,
  onOpenComplaint,
}: MarketsMapViewProps) {
  const [itemKey, setItemKey] = useState<string>(initialItemKey);
  const [verdict, setVerdict] = useState<PriceVerdict | "all">("all");
  const [area, setArea] = useState("all");
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<"price" | "distance">("price");
  const [selected, setSelected] = useState<PriceReport | null>(null);
  const [focusCoords, setFocusCoords] = useState<{ lat: number; lng: number; zoom?: number } | null>(null);
  const [mobilePane, setMobilePane] = useState<"map" | "list">("map");

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return reports
      .filter((r) => {
        if (itemKey !== "all" && r.item_key !== itemKey) return false;
        if (verdict !== "all" && r.verdict !== verdict) return false;
        if (area !== "all" && r.area !== area) return false;
        if (
          q &&
          !r.shop_name.toLowerCase().includes(q) &&
          !r.item_name.toLowerCase().includes(q) &&
          !r.area.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === "distance" && userCoords) {
          const da = haversineKm(userCoords.lat, userCoords.lng, a.lat, a.lng);
          const db = haversineKm(userCoords.lat, userCoords.lng, b.lat, b.lng);
          return da - db;
        }
        return a.price - b.price;
      });
  }, [reports, itemKey, verdict, area, search, sortBy, userCoords]);

  const handleSelect = useCallback((r: PriceReport) => {
    setSelected(r);
    setFocusCoords({ lat: r.lat, lng: r.lng, zoom: 14 });
  }, []);

  return (
    <div className="relative flex h-[calc(100vh-4rem)] flex-col md:flex-row">
      {/* Left Sidebar */}
      <aside
        className={`${
          mobilePane === "list" ? "flex" : "hidden"
        } h-full w-full flex-col border-r border-[#E5EAE7] bg-white md:flex md:w-[360px] md:shrink-0 lg:w-[390px]`}
      >
        <div className="space-y-3 border-b border-[#E5EAE7] p-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search shop, item, or market..."
              className="h-9 w-full rounded-xl border border-[#DCE3DF] bg-[#F8FAF9] pl-9 pr-3 text-xs text-slate-900 focus:border-[#0F3D2E] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <select
              value={itemKey}
              onChange={(e) => setItemKey(e.target.value)}
              className="h-9 rounded-xl border border-[#DCE3DF] bg-[#F8FAF9] px-2.5 text-xs font-medium text-slate-700 focus:border-[#0F3D2E] focus:outline-none"
            >
              <option value="all">All Commodities</option>
              {rates.map((r) => (
                <option key={r.item_key} value={r.item_key}>
                  {r.item_name} ({r.urdu_name})
                </option>
              ))}
            </select>

            <select
              value={area}
              onChange={(e) => setArea(e.target.value)}
              className="h-9 rounded-xl border border-[#DCE3DF] bg-[#F8FAF9] px-2.5 text-xs font-medium text-slate-700 focus:border-[#0F3D2E] focus:outline-none"
            >
              <option value="all">All Areas</option>
              {KARACHI_AREAS.map((a) => (
                <option key={a.name} value={a.name}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            {(
              [
                { id: "all", label: "All" },
                { id: "fair", label: "Fair" },
                { id: "high", label: "Above" },
                { id: "overcharged", label: "Overcharged" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                onClick={() => setVerdict(opt.id)}
                className={`flex-1 rounded-lg border py-1.5 text-[11px] font-semibold transition ${
                  verdict === opt.id
                    ? "border-[#0F3D2E] bg-[#0F3D2E] text-white"
                    : "border-[#DCE3DF] bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
            <span>
              Showing <strong className="text-slate-800">{filtered.length}</strong>{" "}
              {sortBy === "distance" && userCoords ? "nearest first" : "cheapest first"}
            </span>
            <button
              onClick={() => {
                if (!userCoords) {
                  onLocateUser();
                  setSortBy("distance");
                } else {
                  setSortBy((s) => (s === "price" ? "distance" : "price"));
                }
              }}
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-semibold transition ${
                sortBy === "distance" && userCoords
                  ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                  : "border-[#DCE3DF] bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              <Navigation className="h-3 w-3" />
              {sortBy === "distance" && userCoords ? "Nearest" : "Sort Near Me"}
            </button>
          </div>
        </div>

        <div className="slim-scroll flex-1 space-y-2 overflow-y-auto bg-[#F6F8F7] p-3">
          {filtered.length === 0 ? (
            <div className="rounded-xl border border-[#E5EAE7] bg-white p-6 text-center">
              <p className="text-xs font-medium text-slate-600">
                No shops match these filters.
              </p>
              <button
                onClick={() => {
                  setItemKey("all");
                  setVerdict("all");
                  setArea("all");
                  setSearch("");
                }}
                className="mt-2 rounded-lg border border-[#DCE3DF] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0F3D2E] hover:bg-emerald-50"
              >
                Clear filters
              </button>
            </div>
          ) : (
          filtered.map((r) => {
            const meta = VERDICT_META[r.verdict];
            const isActive = selected?.id === r.id;
            const voted = Boolean(votedIds[r.id]);
            const distKm = userCoords
              ? haversineKm(userCoords.lat, userCoords.lng, r.lat, r.lng)
              : null;
            return (
              <div
                key={r.id}
                onClick={() => handleSelect(r)}
                className={`cursor-pointer rounded-xl border bg-white p-3 transition ${
                  isActive
                    ? "border-[#0F3D2E] shadow-sm ring-1 ring-[#0F3D2E]/20"
                    : "border-[#E5EAE7] hover:border-slate-300"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-slate-900">
                      {r.item_name}{" "}
                      <span className="font-normal text-slate-400">
                        · {r.urdu_name || r.unit}
                      </span>
                    </div>
                    <div className="mt-0.5 text-xs font-medium text-slate-600">
                      {r.shop_name}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[11px] text-slate-400">
                      <MapPin className="h-3 w-3" /> {r.area} · {timeAgo(r.created_at)}
                      {distKm !== null && (
                        <span className="font-mono text-[10px] font-semibold text-emerald-700">
                          · {formatDistance(distKm)}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-sm font-bold tabular-nums text-slate-900">
                      {formatPKR(r.price)}
                    </div>
                    <span
                      className={`mt-0.5 inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold ${meta.badgeClass}`}
                    >
                      {r.variance_pct > 0 ? `+${r.variance_pct}%` : `${r.variance_pct}%`}
                    </span>
                  </div>
                </div>

                <div
                  className="mt-2.5 flex items-center gap-2 border-t border-slate-100 pt-2 text-[11px]"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    onClick={() => onVerify(r.id, "confirm")}
                    disabled={voted}
                    className={`flex items-center gap-1 rounded-lg border px-2 py-1 font-semibold ${
                      votedIds[r.id] === "confirm"
                        ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                        : "border-[#DCE3DF] text-slate-600 hover:bg-emerald-50 disabled:opacity-55"
                    }`}
                  >
                    <ThumbsUp className="h-3 w-3" /> {r.verified_count}
                  </button>
                  <a
                    href={googleMapsLink(r.lat, r.lng)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1 text-slate-500 hover:text-slate-900"
                  >
                    Directions <ExternalLink className="h-3 w-3" />
                  </a>
                  {r.verdict === "fair" ? (
                    <a
                      href={whatsappShareLink(buildFairDealShareText(r))}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ml-auto flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-1 font-semibold text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-100"
                    >
                      <Share2 className="h-3 w-3" /> Share
                    </a>
                  ) : (
                    <button
                      onClick={() => onOpenComplaint(r)}
                      className="ml-auto flex items-center gap-1 rounded-lg bg-rose-50 px-2 py-1 font-semibold text-rose-700 ring-1 ring-rose-200 hover:bg-rose-100"
                    >
                      <FileWarning className="h-3 w-3" /> Report
                    </button>
                  )}
                </div>
              </div>
            );
          })
          )}
        </div>
      </aside>

      {/* Map */}
      <div
        className={`${
          mobilePane === "map" ? "block" : "hidden"
        } relative h-full flex-1 md:block`}
      >
        <MarketsMap
          reports={filtered}
          selectedId={selected?.id}
          onSelect={handleSelect}
          focusCoords={focusCoords}
        />

        {/* Minimal Map Legend */}
        <div className="pointer-events-auto absolute bottom-5 left-3 z-[400] hidden items-center gap-3 rounded-full border border-[#E5EAE7] bg-white/95 px-4 py-2 text-[11px] font-semibold text-slate-700 shadow-md backdrop-blur-sm sm:flex">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" /> Fair / Best Deal
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Above Rate
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-600" /> Overcharged
          </span>
        </div>
      </div>

      {/* Mobile Switcher */}
      <div className="fixed bottom-4 left-1/2 z-[450] flex -translate-x-1/2 items-center gap-1 rounded-full border border-[#E5EAE7] bg-white p-1 shadow-lg md:hidden">
        <button
          onClick={() => setMobilePane("map")}
          className={`flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold ${
            mobilePane === "map" ? "bg-[#0F3D2E] text-white" : "text-slate-600"
          }`}
        >
          <MapIcon className="h-3.5 w-3.5" /> Map
        </button>
        <button
          onClick={() => setMobilePane("list")}
          className={`flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold ${
            mobilePane === "list" ? "bg-[#0F3D2E] text-white" : "text-slate-600"
          }`}
        >
          <List className="h-3.5 w-3.5" /> List ({filtered.length})
        </button>
      </div>
    </div>
  );
}
