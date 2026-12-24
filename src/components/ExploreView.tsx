"use client";

import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import {
  Search,
  ScanLine,
  ArrowUpRight,
  ArrowUpDown,
  CheckCircle2,
  AlertTriangle,
  ThumbsUp,
  Flag,
  TrendingDown,
  ShieldAlert,
  Store,
  FileWarning,
  MapPin,
  Navigation,
  Share2,
} from "lucide-react";

const MarketsMap = dynamic(() => import("./MarketsMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-[#EDF1EF] text-sm font-medium text-slate-500">
      Loading Karachi price map...
    </div>
  ),
});
import {
  CATEGORY_LABELS,
  CommoditySummary,
  ItemCategory,
  OfficialRate,
  PriceReport,
  VERDICT_META,
} from "@/lib/types";
import {
  buildAreaScorecard,
  buildCommoditySummaries,
  buildFairDealShareText,
  formatDistance,
  formatPKR,
  haversineKm,
  timeAgo,
  whatsappShareLink,
} from "@/lib/helpers";

type SortKey = "item_name" | "lowest_price" | "max_saving" | "overcharge_count";

interface ExploreViewProps {
  rates: OfficialRate[];
  reports: PriceReport[];
  loading: boolean;
  votedIds: Record<string, "confirm" | "outdated">;
  userCoords: { lat: number; lng: number } | null;
  onLocateUser: () => void;
  onScanBill: () => void;
  onOpenMap: (itemKey?: string) => void;
  onSelectCommodity: (commodity: CommoditySummary) => void;
  onVerify: (id: string, action: "confirm" | "outdated") => void;
  onOpenComplaint: (report: PriceReport) => void;
}

export default function ExploreView({
  rates,
  reports,
  loading,
  votedIds,
  userCoords,
  onLocateUser,
  onScanBill,
  onOpenMap,
  onSelectCommodity,
  onVerify,
  onOpenComplaint,
}: ExploreViewProps) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<ItemCategory | "all">("all");
  const [feedFilter, setFeedFilter] = useState<"all" | "fair" | "overcharged">("all");
  const [sortBy, setSortBy] = useState<SortKey>("max_saving");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  const summaries = useMemo(
    () => buildCommoditySummaries(rates, reports),
    [rates, reports]
  );

  const areaScores = useMemo(
    () => buildAreaScorecard(reports).slice(0, 6),
    [reports]
  );

  const toggleSort = (key: SortKey) => {
    if (sortBy === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(key);
      setSortDir(key === "item_name" ? "asc" : "desc");
    }
  };

  const filteredSummaries = useMemo(() => {
    const q = search.toLowerCase().trim();
    const list = summaries.filter((s) => {
      if (category !== "all" && s.category !== category) return false;
      if (
        q &&
        !s.item_name.toLowerCase().includes(q) &&
        !s.urdu_name.toLowerCase().includes(q) &&
        !s.best_area.toLowerCase().includes(q) &&
        !s.best_shop.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
    return [...list].sort((a, b) => {
      const mul = sortDir === "asc" ? 1 : -1;
      if (sortBy === "item_name") {
        return a.item_name.localeCompare(b.item_name) * mul;
      }
      return (a[sortBy] - b[sortBy]) * mul;
    });
  }, [summaries, category, search, sortBy, sortDir]);

  const filteredFeed = useMemo(() => {
    const q = search.toLowerCase().trim();
    return reports
      .filter((r) => {
        if (feedFilter !== "all" && r.verdict !== feedFilter) return false;
        if (
          q &&
          !r.item_name.toLowerCase().includes(q) &&
          !(r.urdu_name || "").toLowerCase().includes(q) &&
          !r.shop_name.toLowerCase().includes(q) &&
          !r.area.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .slice(0, 12);
  }, [reports, feedFilter, search]);

  const fairCount = reports.filter((r) => r.verdict === "fair").length;
  const overchargedCount = reports.filter((r) => r.verdict === "overcharged").length;
  const maxItemSaving = summaries.reduce(
    (sum, s) => sum + s.max_saving,
    0
  );

  const categoryTabs: Array<{ id: ItemCategory | "all"; label: string }> = [
    { id: "all", label: "All Items" },
    { id: "vegetables", label: "Vegetables" },
    { id: "staples", label: "Staples" },
    { id: "dairy_protein", label: "Dairy & Protein" },
    { id: "fruits", label: "Fruits" },
  ];

  return (
    <div className="mx-auto max-w-[1380px] space-y-6 px-4 py-6 sm:px-6">
      {/* Clean Overview Header */}
      <section className="rounded-2xl border border-[#E5EAE7] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] sm:p-7">
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
          <div className="max-w-xl">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 ring-1 ring-emerald-200/80">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
              Karachi Daily Price Intelligence
            </div>
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Know the fair price before you pay.
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              Compare live market rates across Karachi against official DC
              benchmarks, scan grocery bills with AI to catch overcharging, and
              find the most affordable nearby shops.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2.5 sm:flex-nowrap">
            <button
              onClick={onScanBill}
              className="flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl bg-[#0F3D2E] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#14523E]"
            >
              <ScanLine className="h-4 w-4 shrink-0" />
              <span>Scan Grocery Bill</span>
            </button>
            <button
              onClick={onLocateUser}
              className={`flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border px-3.5 py-2.5 text-sm font-semibold transition ${
                userCoords
                  ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                  : "border-[#DCE3DF] bg-white text-slate-700 hover:bg-slate-50"
              }`}
              title="Use your GPS location to show distances"
            >
              <Navigation className="h-4 w-4 shrink-0 text-emerald-700" />
              <span>{userCoords ? "GPS Active" : "Near Me"}</span>
            </button>
            <button
              onClick={() => onOpenMap()}
              className="flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border border-[#DCE3DF] bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <MapPin className="h-4 w-4 shrink-0 text-emerald-700" />
              <span>Open Markets Map</span>
            </button>
          </div>
        </div>

        {/* 4 Refined KPI Metrics */}
        <div className="mt-6 grid grid-cols-2 gap-3 border-t border-[#EDF1EF] pt-5 lg:grid-cols-4">
          <div className="rounded-xl bg-[#F8FAF9] px-4 py-3 ring-1 ring-[#EDF1EF]">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Live Reports</span>
              <Store className="h-4 w-4 text-slate-400" />
            </div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900">
              {reports.length}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500">
              Across {rates.length} essential items
            </div>
          </div>

          <div className="rounded-xl bg-emerald-50/60 px-4 py-3 ring-1 ring-emerald-200/60">
            <div className="flex items-center justify-between text-xs font-medium text-emerald-800">
              <span>Fair-Price Deals</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            </div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-emerald-800">
              {fairCount}
            </div>
            <div className="mt-0.5 text-[11px] text-emerald-700/80">
              At or below DC rate
            </div>
          </div>

          <div className="rounded-xl bg-rose-50/60 px-4 py-3 ring-1 ring-rose-200/60">
            <div className="flex items-center justify-between text-xs font-medium text-rose-800">
              <span>Overcharge Alerts</span>
              <ShieldAlert className="h-4 w-4 text-rose-600" />
            </div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-rose-700">
              {overchargedCount}
            </div>
            <div className="mt-0.5 text-[11px] text-rose-700/80">
              20%+ above benchmark
            </div>
          </div>

          <div className="rounded-xl bg-[#F8FAF9] px-4 py-3 ring-1 ring-[#EDF1EF]">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Basket Spread</span>
              <TrendingDown className="h-4 w-4 text-emerald-600" />
            </div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900">
              {formatPKR(maxItemSaving)}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500">
              Save buying 1 unit each
            </div>
          </div>
        </div>
      </section>

      {/* Embedded Live Karachi Market Map Preview */}
      <section className="overflow-hidden rounded-2xl border border-[#E5EAE7] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EDF1EF] px-5 py-3.5">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <MapPin className="h-4 w-4 text-emerald-700" />
              Live Karachi Market Map
            </h2>
            <p className="text-xs text-slate-500">
              Click any price pin to check the shop rate, official DC rate, and variance
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold text-slate-600">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" /> Fair Deal
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Above Rate
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-600" /> Overcharged
            </span>
            <button
              onClick={() => onOpenMap()}
              className="rounded-lg border border-[#DCE3DF] bg-[#F8FAF9] px-3 py-1.5 text-xs font-semibold text-[#0F3D2E] transition hover:bg-emerald-50"
            >
              Full Map View →
            </button>
          </div>
        </div>
        <div className="h-[340px] w-full">
          <MarketsMap
            reports={reports}
            onSelect={(r) => {
              const match = summaries.find((s) => s.item_key === r.item_key);
              if (match) onSelectCommodity(match);
            }}
          />
        </div>
      </section>

      {/* Area Overcharge Scorecard */}
      {areaScores.length > 0 && (
        <section className="rounded-2xl border border-[#E5EAE7] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Karachi Area Price Scorecard
              </h2>
              <p className="text-xs text-slate-500">
                Share of overcharged vs fair reports across active neighborhoods
              </p>
            </div>
            <span className="rounded-full bg-[#F1F4F2] px-2.5 py-1 text-[11px] font-medium text-slate-600">
              Top {areaScores.length} Areas
            </span>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {areaScores.map((area) => {
              const isHigh = area.overcharge_rate >= 40;
              const isFair = area.overcharge_rate === 0;
              return (
                <button
                  key={area.area}
                  onClick={() => setSearch(area.area)}
                  className="rounded-xl border border-[#EDF1EF] bg-[#F8FAF9] p-3.5 text-left transition hover:border-[#0F3D2E]/40 hover:bg-white"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900">
                      {area.area}
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                        isHigh
                          ? "border-rose-200 bg-rose-50 text-rose-700"
                          : isFair
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : "border-amber-200 bg-amber-50 text-amber-800"
                      }`}
                    >
                      {area.overcharge_rate}% overpriced
                    </span>
                  </div>
                  <div className="mt-2 flex h-2 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="bg-emerald-500"
                      style={{
                        width: `${(area.fair_count / area.total_reports) * 100}%`,
                      }}
                    />
                    <div
                      className="bg-amber-400"
                      style={{
                        width: `${(area.high_count / area.total_reports) * 100}%`,
                      }}
                    />
                    <div
                      className="bg-rose-500"
                      style={{
                        width: `${(area.overcharged_count / area.total_reports) * 100}%`,
                      }}
                    />
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                    <span>
                      {area.fair_count} fair · {area.overcharged_count} alert
                      {area.overcharged_count === 1 ? "" : "s"}
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-slate-700">
                      Avg {area.avg_variance_pct >= 0 ? "+" : ""}
                      {area.avg_variance_pct}%
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Search + Commodity Filter Toolbar */}
      <section className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="relative w-full sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Onion, Atta, Saddar, Clifton..."
            className="h-10 w-full rounded-xl border border-[#DCE3DF] bg-white pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F3D2E] focus:outline-none focus:ring-2 focus:ring-[#0F3D2E]/10"
          />
        </div>

        <div className="slim-scroll flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          {categoryTabs.map((tab) => {
            const active = category === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setCategory(tab.id)}
                className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "border-[#0F3D2E] bg-[#0F3D2E] text-white"
                    : "border-[#DCE3DF] bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Today's Essential Commodity Board (Clean Fintech Table) */}
      <section className="overflow-hidden rounded-2xl border border-[#E5EAE7] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="flex items-center justify-between border-b border-[#EDF1EF] px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Today&apos;s Essential Rate Board
            </h2>
            <p className="text-xs text-slate-500">
              Click any item to compare every reported shop from cheapest to highest
            </p>
          </div>
          <span className="hidden rounded-full bg-[#F1F4F2] px-2.5 py-1 text-[11px] font-medium text-slate-600 sm:inline-block">
            Currency: PKR (Rs.)
          </span>
        </div>

        {loading ? (
          <div className="space-y-3 p-5">
            {[1, 2, 3, 4, 5].map((n) => (
              <div
                key={n}
                className="h-12 animate-pulse rounded-xl bg-slate-100"
              />
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left">
              <thead>
                <tr className="border-b border-[#EDF1EF] bg-[#F8FAF9] text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-3">
                    <button
                      onClick={() => toggleSort("item_name")}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      Commodity
                      <ArrowUpDown className={`h-3 w-3 ${sortBy === "item_name" ? "text-[#0F3D2E]" : "opacity-40"}`} />
                    </button>
                  </th>
                  <th className="px-4 py-3 text-right">Official DC Rate</th>
                  <th className="px-4 py-3 text-right">
                    <button
                      onClick={() => toggleSort("lowest_price")}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      Lowest Verified
                      <ArrowUpDown className={`h-3 w-3 ${sortBy === "lowest_price" ? "text-[#0F3D2E]" : "opacity-40"}`} />
                    </button>
                  </th>
                  <th className="px-4 py-3 text-right">Highest Reported</th>
                  <th className="px-4 py-3">Cheapest Market</th>
                  <th className="px-4 py-3 text-right">
                    <button
                      onClick={() => toggleSort("max_saving")}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      Potential Saving
                      <ArrowUpDown className={`h-3 w-3 ${sortBy === "max_saving" ? "text-[#0F3D2E]" : "opacity-40"}`} />
                    </button>
                  </th>
                  <th className="px-5 py-3 text-right">
                    <button
                      onClick={() => toggleSort("overcharge_count")}
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      Status
                      <ArrowUpDown className={`h-3 w-3 ${sortBy === "overcharge_count" ? "text-[#0F3D2E]" : "opacity-40"}`} />
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F4F2] text-sm">
                {filteredSummaries.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-5 py-10 text-center">
                      <p className="text-sm font-medium text-slate-600">
                        No commodities match your current search or category filter.
                      </p>
                      <button
                        onClick={() => {
                          setSearch("");
                          setCategory("all");
                        }}
                        className="mt-2.5 rounded-lg border border-[#DCE3DF] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F3D2E] hover:bg-emerald-50"
                      >
                        Clear filters
                      </button>
                    </td>
                  </tr>
                ) : (
                  filteredSummaries.map((item) => {
                  const hasOvercharge = item.overcharge_count > 0;
                  return (
                    <tr
                      key={item.item_key}
                      onClick={() => onSelectCommodity(item)}
                      className="cursor-pointer transition hover:bg-[#F8FAF9]"
                    >
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-slate-900">
                          {item.item_name}{" "}
                          <span className="font-normal text-slate-400" dir="auto">
                            · {item.urdu_name}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {CATEGORY_LABELS[item.category]} · per {item.unit}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 text-right font-mono text-[13px] font-medium tabular-nums text-slate-600">
                        {formatPKR(item.official_price)}
                      </td>

                      <td className="px-4 py-3.5 text-right font-mono text-[13px] font-semibold tabular-nums text-emerald-700">
                        {formatPKR(item.lowest_price)}
                      </td>

                      <td className="px-4 py-3.5 text-right font-mono text-[13px] font-medium tabular-nums text-slate-700">
                        {formatPKR(item.highest_price)}
                      </td>

                      <td className="px-4 py-3.5">
                        <div className="max-w-[200px] truncate text-[13px] font-medium text-slate-800">
                          {item.best_shop}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {item.best_area}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 text-right">
                        {item.max_saving > 0 ? (
                          <span className="font-mono text-[13px] font-semibold tabular-nums text-emerald-700">
                            {formatPKR(item.max_saving)}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>

                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          {hasOvercharge ? (
                            <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700">
                              <AlertTriangle className="h-3 w-3" />
                              {item.overcharge_count} alert
                              {item.overcharge_count > 1 ? "s" : ""}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                              Stable
                            </span>
                          )}
                          <ArrowUpRight className="h-4 w-4 text-slate-300" />
                        </div>
                      </td>
                    </tr>
                  );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Recent Community Verifications Feed */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Latest Shop Price Reports
            </h2>
            <p className="text-xs text-slate-500">
              Crowdsourced by Karachi shoppers and updated in real time
            </p>
          </div>
          <div className="flex items-center gap-1 rounded-xl border border-[#DCE3DF] bg-white p-1 text-xs font-semibold">
            {(
              [
                { id: "all", label: "All" },
                { id: "fair", label: "Fair Deals" },
                { id: "overcharged", label: "Overcharged" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                onClick={() => setFeedFilter(opt.id)}
                className={`rounded-lg px-2.5 py-1 transition ${
                  feedFilter === opt.id
                    ? "bg-[#0F3D2E] text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {filteredFeed.length === 0 ? (
            <div className="col-span-full rounded-2xl border border-[#E5EAE7] bg-white p-8 text-center">
              <p className="text-sm font-medium text-slate-600">
                No price reports match these filters right now.
              </p>
              <button
                onClick={() => {
                  setSearch("");
                  setFeedFilter("all");
                }}
                className="mt-2.5 rounded-lg border border-[#DCE3DF] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F3D2E] hover:bg-emerald-50"
              >
                Reset filters
              </button>
            </div>
          ) : (
          filteredFeed.map((report) => {
            const vMeta = VERDICT_META[report.verdict];
            const diff = report.price - report.official_price;
            const vote = votedIds[report.id];
            const distKm = userCoords
              ? haversineKm(userCoords.lat, userCoords.lng, report.lat, report.lng)
              : null;
            return (
              <article
                key={report.id}
                className="flex flex-col justify-between rounded-2xl border border-[#E5EAE7] bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition hover:border-slate-300 hover:shadow-sm"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${vMeta.badgeClass}`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${vMeta.dotClass}`} />
                      {vMeta.label}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {timeAgo(report.created_at)}
                    </span>
                  </div>

                  <div className="mt-3 flex items-baseline justify-between gap-2">
                    <div>
                      <h3 className="text-[15px] font-semibold text-slate-900">
                        {report.item_name}
                        {report.urdu_name && (
                          <span className="ml-1.5 text-xs font-normal text-slate-400">
                            {report.urdu_name}
                          </span>
                        )}
                      </h3>
                      <p className="mt-0.5 text-xs font-medium text-slate-600">
                        {report.shop_name}
                      </p>
                    </div>
                    <div className="text-right">
                      <div className="font-mono text-lg font-bold tabular-nums text-slate-900">
                        {formatPKR(report.price)}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        per {report.unit}
                      </div>
                    </div>
                  </div>

                  <div className="mt-2.5 flex items-center justify-between rounded-xl bg-[#F8FAF9] px-3 py-2 text-[11px] ring-1 ring-[#EDF1EF]">
                    <span className="text-slate-500">
                      DC Rate:{" "}
                      <strong className="font-mono tabular-nums text-slate-700">
                        {formatPKR(report.official_price)}
                      </strong>
                    </span>
                    <span
                      className={`font-mono font-semibold tabular-nums ${
                        diff > 0 ? "text-rose-700" : "text-emerald-700"
                      }`}
                    >
                      {diff > 0 ? `+${formatPKR(diff)} (${report.variance_pct}%)` : `${formatPKR(diff)} (${report.variance_pct}%)`}
                    </span>
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                    <MapPin className="h-3.5 w-3.5 text-slate-400" />
                    <span>{report.area}</span>
                    {distKm !== null && (
                      <>
                        <span className="text-slate-300">•</span>
                        <span className="font-mono text-[11px] font-medium text-emerald-700">
                          {formatDistance(distKm)}
                        </span>
                      </>
                    )}
                    <span className="text-slate-300">•</span>
                    <span>by {report.reporter_name}</span>
                  </div>
                </div>

                <div className="mt-3.5 flex items-center gap-2 border-t border-[#F1F4F2] pt-3">
                  <button
                    onClick={() => onVerify(report.id, "confirm")}
                    disabled={Boolean(vote)}
                    className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                      vote === "confirm"
                        ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                        : "border-[#DCE3DF] bg-white text-slate-700 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800 disabled:opacity-55"
                    }`}
                  >
                    <ThumbsUp className="h-3 w-3" />
                    <span>{vote === "confirm" ? "Confirmed" : "Accurate"}</span>
                    <span className="font-mono tabular-nums text-slate-400">
                      {report.verified_count}
                    </span>
                  </button>

                  <button
                    onClick={() => onVerify(report.id, "outdated")}
                    disabled={Boolean(vote)}
                    className={`flex items-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-medium transition ${
                      vote === "outdated"
                        ? "border-amber-300 bg-amber-50 text-amber-800"
                        : "border-[#DCE3DF] bg-white text-slate-500 hover:bg-slate-50 disabled:opacity-55"
                    }`}
                    title="Flag as outdated price"
                  >
                    <Flag className="h-3 w-3" />
                    {report.flag_count > 0 && (
                      <span className="font-mono tabular-nums">{report.flag_count}</span>
                    )}
                  </button>

                  {report.verdict === "fair" ? (
                    <a
                      href={whatsappShareLink(buildFairDealShareText(report))}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ml-auto flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200 transition hover:bg-emerald-100"
                    >
                      <Share2 className="h-3 w-3" />
                      <span>Share Deal</span>
                    </a>
                  ) : (
                    <button
                      onClick={() => onOpenComplaint(report)}
                      className="ml-auto flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700 ring-1 ring-rose-200 transition hover:bg-rose-100"
                    >
                      <FileWarning className="h-3 w-3" />
                      <span>Complaint</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })
          )}
        </div>
      </section>
    </div>
  );
}
