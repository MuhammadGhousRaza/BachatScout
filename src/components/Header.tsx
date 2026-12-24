"use client";

import {
  LayoutGrid,
  ScanLine,
  MapPin,
  Calculator,
  QrCode,
  Plus,
  Tag,
} from "lucide-react";

export type AppView = "explore" | "scan" | "map" | "budget";

interface HeaderProps {
  activeView: AppView;
  onChangeView: (view: AppView) => void;
  onOpenAdd: () => void;
  onOpenQR: () => void;
  supabaseMode: "live" | "demo";
  geminiMode: "live" | "demo";
}

export default function Header({
  activeView,
  onChangeView,
  onOpenAdd,
  onOpenQR,
  supabaseMode,
  geminiMode,
}: HeaderProps) {
  const tabs: { id: AppView; label: string; icon: React.ReactNode }[] = [
    { id: "explore", label: "Explore", icon: <LayoutGrid className="h-4 w-4" /> },
    { id: "scan", label: "Scan Bill", icon: <ScanLine className="h-4 w-4" /> },
    { id: "map", label: "Markets Map", icon: <MapPin className="h-4 w-4" /> },
    { id: "budget", label: "Budget AI", icon: <Calculator className="h-4 w-4" /> },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-[#E5EAE7] bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1380px] items-center justify-between gap-4 px-4 sm:px-6">
        {/* Brand */}
        <button
          onClick={() => onChangeView("explore")}
          className="flex shrink-0 items-center gap-2.5 text-left"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0F3D2E] text-white shadow-sm">
            <Tag className="h-4.5 w-4.5" strokeWidth={2.2} />
          </div>
          <div className="leading-none">
            <div className="text-[15px] font-bold tracking-tight text-slate-900">
              Bachat<span className="text-emerald-700">Scout</span>
            </div>
            <div className="mt-0.5 text-[11px] font-medium text-slate-500">
              Karachi Fair Price Radar
            </div>
          </div>
        </button>

        {/* Primary Nav (Desktop) */}
        <nav
          aria-label="Primary"
          className="hidden items-center gap-1 rounded-xl bg-[#F1F4F2] p-1 md:flex"
        >
          {tabs.map((tab) => {
            const isActive = activeView === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => onChangeView(tab.id)}
                className={`flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-[13px] font-semibold transition ${
                  isActive
                    ? "bg-white text-[#0F3D2E] shadow-sm ring-1 ring-black/5"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Actions */}
        <div className="flex items-center gap-2">
          {/* Subtle Live indicator */}
          <div
            className="hidden items-center gap-2 rounded-full border border-[#E5EAE7] bg-[#F8FAF9] px-3 py-1.5 text-[11px] font-medium text-slate-600 lg:flex"
            title={`Database: ${supabaseMode} • AI: ${geminiMode}`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                supabaseMode === "live" ? "bg-emerald-500" : "bg-amber-400"
              }`}
            />
            <span>
              {supabaseMode === "live" ? "Live Sync" : "Preview Data"}
            </span>
          </div>

          <button
            onClick={onOpenQR}
            className="flex h-9 items-center gap-1.5 rounded-xl border border-[#DCE3DF] bg-white px-3 text-[13px] font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
            title="Audience Live QR Demo"
          >
            <QrCode className="h-4 w-4 text-slate-600" />
            <span className="hidden sm:inline">Live QR</span>
          </button>

          <button
            onClick={onOpenAdd}
            className="flex h-9 items-center gap-1.5 rounded-xl bg-[#0F3D2E] px-3.5 text-[13px] font-semibold text-white shadow-sm transition hover:bg-[#14523E]"
          >
            <Plus className="h-4 w-4 stroke-[2.4]" />
            <span>Add Price</span>
          </button>
        </div>
      </div>

      {/* Mobile Nav Bar */}
      <div className="flex border-t border-[#E5EAE7] bg-white px-2 py-1 md:hidden">
        {tabs.map((tab) => {
          const isActive = activeView === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => onChangeView(tab.id)}
              className={`flex flex-1 flex-col items-center gap-0.5 rounded-lg py-1.5 text-[11px] font-semibold transition ${
                isActive ? "bg-[#EDF4F0] text-[#0F3D2E]" : "text-slate-500"
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>
    </header>
  );
}
