"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, AlertTriangle, X } from "lucide-react";
import Header, { AppView } from "./Header";
import ExploreView from "./ExploreView";
import ScanBillView from "./ScanBillView";
import MarketsMapView from "./MarketsMapView";
import BudgetAIView from "./BudgetAIView";
import CommodityDrawer from "./CommodityDrawer";
import AddPriceModal from "./AddPriceModal";
import ComplaintModal from "./ComplaintModal";
import QRDemoModal from "./QRDemoModal";
import { OFFICIAL_RATES } from "@/lib/seed-data";
import {
  CommoditySummary,
  OfficialRate,
  PriceReport,
  ScannedReceiptItem,
} from "@/lib/types";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import { formatPKR } from "@/lib/helpers";

interface Toast {
  id: string;
  title: string;
  detail: string;
  kind: "success" | "alert";
}

export default function BachatScoutApp() {
  const [activeView, setActiveView] = useState<AppView>("explore");
  const [rates, setRates] = useState<OfficialRate[]>(OFFICIAL_RATES);
  const [reports, setReports] = useState<PriceReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [supabaseMode, setSupabaseMode] = useState<"live" | "demo">("demo");
  const [geminiMode, setGeminiMode] = useState<"live" | "demo">("demo");

  const [mapItemFilter, setMapItemFilter] = useState<string>("all");
  const [selectedCommodity, setSelectedCommodity] =
    useState<CommoditySummary | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [complaintReport, setComplaintReport] = useState<PriceReport | null>(
    null
  );
  const [complaintAuditItems, setComplaintAuditItems] = useState<
    ScannedReceiptItem[] | undefined
  >(undefined);
  const [votedIds, setVotedIds] = useState<Record<string, "confirm" | "outdated">>({});
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(
    null
  );
  const [toast, setToast] = useState<Toast | null>(null);

  const showToast = useCallback((t: Omit<Toast, "id">) => {
    const id = `${Date.now()}-${Math.random()}`;
    setToast({ id, ...t });
    setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 4200);
  }, []);

  useEffect(() => {
    let mounted = true;
    async function bootstrap() {
      try {
        const [healthRes, ratesRes, pricesRes] = await Promise.all([
          fetch("/api/health"),
          fetch("/api/rates"),
          fetch("/api/prices"),
        ]);
        if (healthRes.ok && mounted) {
          const h = await healthRes.json();
          setSupabaseMode(h.supabase === "live" ? "live" : "demo");
          setGeminiMode(h.gemini === "live" ? "live" : "demo");
        }
        if (ratesRes.ok && mounted) {
          const rt = await ratesRes.json();
          if (rt.rates?.length) setRates(rt.rates);
        }
        if (pricesRes.ok && mounted) {
          const pr = await pricesRes.json();
          setReports(pr.reports ?? []);
          if (pr.mode) setSupabaseMode(pr.mode);
        }
      } catch (e) {
        console.error("Bootstrap failed:", e);
      } finally {
        if (mounted) setLoading(false);
      }
      if (mounted && typeof window !== "undefined") {
        const params = new URLSearchParams(window.location.search);
        if (params.get("add") === "1") setAddOpen(true);
        if (params.get("scan") === "1") setActiveView("scan");
        try {
          const savedVotes = window.localStorage.getItem("bachat_scout_votes");
          if (savedVotes) setVotedIds(JSON.parse(savedVotes));
        } catch {
          // ignore storage errors
        }
      }
    }
    bootstrap();

    return () => {
      mounted = false;
    };
  }, []);

  // Live Supabase Realtime stream
  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    const channel = supabase
      .channel("bachat-scout-live-prices")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "price_reports" },
        (payload) => {
          const row = payload.new as PriceReport;
          setReports((prev) =>
            prev.some((r) => r.id === row.id) ? prev : [row, ...prev]
          );
          showToast({
            title: `Live Price: ${row.item_name} (${formatPKR(row.price)})`,
            detail: `${row.shop_name} · ${row.area}`,
            kind: row.verdict === "overcharged" ? "alert" : "success",
          });
        }
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "price_reports" },
        (payload) => {
          const updated = payload.new as PriceReport;
          setReports((prev) =>
            prev.map((r) => (r.id === updated.id ? updated : r))
          );
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [showToast]);

  const handleCreated = useCallback(
    (created: PriceReport) => {
      setReports((prev) =>
        prev.some((r) => r.id === created.id) ? prev : [created, ...prev]
      );
      showToast({
        title: `${created.item_name} — ${formatPKR(created.price)}/${created.unit}`,
        detail: `${created.shop_name} · ${created.area}`,
        kind: created.verdict === "overcharged" ? "alert" : "success",
      });
    },
    [showToast]
  );

  const handlePublishedBatch = useCallback(
    (added: PriceReport[]) => {
      setReports((prev) => {
        const ids = new Set(prev.map((r) => r.id));
        const fresh = added.filter((a) => !ids.has(a.id));
        return [...fresh, ...prev];
      });
      showToast({
        title: `Published ${added.length} receipt prices live`,
        detail: `${added[0]?.shop_name || "Market"} · ${added[0]?.area || "Karachi"}`,
        kind: "success",
      });
    },
    [showToast]
  );

  const handleVerify = useCallback(
    async (id: string, action: "confirm" | "outdated") => {
      if (votedIds[id]) {
        showToast({
          title: "Already voted on this report",
          detail: "You already submitted feedback from this device.",
          kind: "success",
        });
        return;
      }
      try {
        const res = await fetch(`/api/prices/${id}/verify`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action }),
        });
        if (!res.ok) return;
        const data = await res.json();
        const updated = data.report as PriceReport;
        setReports((prev) => prev.map((r) => (r.id === id ? updated : r)));
        setVotedIds((prev) => {
          const next = { ...prev, [id]: action };
          try {
            window.localStorage.setItem(
              "bachat_scout_votes",
              JSON.stringify(next)
            );
          } catch {
            // ignore storage errors
          }
          return next;
        });
        showToast({
          title:
            action === "confirm"
              ? "Price confirmed accurate"
              : "Flagged for review",
          detail: `${updated.item_name} · ${updated.shop_name}`,
          kind: "success",
        });
      } catch (e) {
        console.error("Verify failed:", e);
      }
    },
    [showToast, votedIds]
  );

  const handleLocateUser = useCallback(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      showToast({
        title: "Location unavailable",
        detail: "Your browser does not support GPS lookup.",
        kind: "alert",
      });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
        showToast({
          title: "Location detected",
          detail: "Showing distances to Karachi markets.",
          kind: "success",
        });
      },
      () => {
        showToast({
          title: "Location permission declined",
          detail: "Enable GPS to sort shops by distance.",
          kind: "alert",
        });
      },
      { timeout: 8000 }
    );
  }, [showToast]);

  const openComplaint = useCallback(
    (report: PriceReport, auditItems?: ScannedReceiptItem[]) => {
      setComplaintReport(report);
      setComplaintAuditItems(auditItems);
    },
    []
  );

  const openMapFor = (itemKey?: string) => {
    setMapItemFilter(itemKey || "all");
    setActiveView("map");
  };

  return (
    <div className="min-h-screen bg-[#F6F8F7]">
      <Header
        activeView={activeView}
        onChangeView={setActiveView}
        onOpenAdd={() => setAddOpen(true)}
        onOpenQR={() => setQrOpen(true)}
        supabaseMode={supabaseMode}
        geminiMode={geminiMode}
      />

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-[70] w-[calc(100%-2.5rem)] max-w-sm">
          <div
            className={`flex items-start gap-3 rounded-2xl border bg-white p-3.5 shadow-xl ${
              toast.kind === "alert"
                ? "border-rose-200"
                : "border-emerald-200"
            }`}
          >
            {toast.kind === "alert" ? (
              <AlertTriangle className="mt-0.5 h-4.5 w-4.5 shrink-0 text-rose-600" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4.5 w-4.5 shrink-0 text-emerald-600" />
            )}
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-slate-900">{toast.title}</div>
              <div className="truncate text-[11px] text-slate-500">{toast.detail}</div>
            </div>
            <button
              onClick={() => setToast(null)}
              className="rounded p-0.5 text-slate-400 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      <main>
        {activeView === "explore" && (
          <ExploreView
            rates={rates}
            reports={reports}
            loading={loading}
            votedIds={votedIds}
            userCoords={userCoords}
            onLocateUser={handleLocateUser}
            onScanBill={() => setActiveView("scan")}
            onOpenMap={openMapFor}
            onSelectCommodity={(c) => setSelectedCommodity(c)}
            onVerify={handleVerify}
            onOpenComplaint={(r) => openComplaint(r)}
          />
        )}

        {activeView === "scan" && (
          <ScanBillView
            onPublishedBatch={handlePublishedBatch}
            onOpenComplaint={openComplaint}
          />
        )}

        {activeView === "map" && (
          <MarketsMapView
            key={mapItemFilter}
            rates={rates}
            reports={reports}
            initialItemKey={mapItemFilter}
            userCoords={userCoords}
            onLocateUser={handleLocateUser}
            votedIds={votedIds}
            onVerify={handleVerify}
            onOpenComplaint={(r) => openComplaint(r)}
          />
        )}

        {activeView === "budget" && (
          <BudgetAIView
            rates={rates}
            reports={reports}
            geminiMode={geminiMode}
          />
        )}
      </main>

      <CommodityDrawer
        commodity={selectedCommodity}
        reports={reports}
        votedIds={votedIds}
        userCoords={userCoords}
        onClose={() => setSelectedCommodity(null)}
        onViewOnMap={(k) => openMapFor(k)}
        onVerify={handleVerify}
        onOpenComplaint={(r) => openComplaint(r)}
      />

      <AddPriceModal
        open={addOpen}
        rates={rates}
        onClose={() => setAddOpen(false)}
        onCreated={handleCreated}
      />

      <ComplaintModal
        report={complaintReport}
        auditItems={complaintAuditItems}
        onClose={() => {
          setComplaintReport(null);
          setComplaintAuditItems(undefined);
        }}
      />

      <QRDemoModal
        open={qrOpen}
        onClose={() => setQrOpen(false)}
        supabaseMode={supabaseMode}
      />
    </div>
  );
}
