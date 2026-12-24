"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import { KARACHI_CENTER, PriceReport, VERDICT_META } from "@/lib/types";
import { formatPKR, timeAgo } from "@/lib/helpers";

interface MarketsMapProps {
  reports: PriceReport[];
  selectedId?: string | null;
  onSelect: (report: PriceReport) => void;
  focusCoords?: { lat: number; lng: number; zoom?: number } | null;
}

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export default function MarketsMap({
  reports,
  selectedId,
  onSelect,
  focusCoords,
}: MarketsMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: KARACHI_CENTER,
      zoom: 12,
      zoomControl: true,
    });

    // Free OpenStreetMap tiles (no API key required)
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(map);

    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    setTimeout(() => map.invalidateSize(), 150);

    const observer = new ResizeObserver(() => {
      map.invalidateSize();
    });
    observer.observe(containerRef.current);

    return () => {
      observer.disconnect();
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

    for (const r of reports) {
      const meta = VERDICT_META[r.verdict];
      const isSelected = r.id === selectedId;

      const icon = L.divIcon({
        className: "",
        iconAnchor: [38, 14],
        popupAnchor: [0, -16],
        html: `
          <div class="bs-price-pin" style="
            background:${meta.color};
            ${isSelected ? "box-shadow:0 0 0 4px rgba(15,61,46,0.32), 0 8px 20px rgba(15,23,42,0.28);transform:scale(1.08);" : ""}
          ">
            <span class="bs-price-pin-dot"></span>
            <span>Rs ${r.price}</span>
          </div>
        `,
      });

      const marker = L.marker([r.lat, r.lng], { icon });
      const popupHtml = `
        <div style="font-family:inherit;">
          <div style="padding:12px;border-bottom:1px solid #edf1ef;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
              <span style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:0.03em;color:${meta.color};background:${meta.color}16;padding:2px 7px;border-radius:999px;">
                ${escapeHtml(meta.label)}
              </span>
              <span style="font-size:10px;color:#64748b;">${timeAgo(r.created_at)}</span>
            </div>
            <div style="margin-top:6px;font-size:13px;font-weight:700;color:#0f172a;">
              ${escapeHtml(r.item_name)} — ${escapeHtml(formatPKR(r.price))}/${escapeHtml(r.unit)}
            </div>
            <div style="margin-top:2px;font-size:11px;color:#475569;">
              ${escapeHtml(r.shop_name)} · ${escapeHtml(r.area)}
            </div>
          </div>
          <div style="padding:8px 12px;background:#f8faf9;display:flex;align-items:center;justify-content:space-between;font-size:11px;">
            <span style="color:#64748b;">DC: <strong>${escapeHtml(formatPKR(r.official_price))}</strong></span>
            <span style="font-weight:700;color:${r.variance_pct > 0 ? "#be123c" : "#047857"};">
              ${r.variance_pct > 0 ? `+${r.variance_pct}%` : `${r.variance_pct}%`}
            </span>
          </div>
        </div>
      `;
      marker.bindPopup(popupHtml);
      marker.on("click", () => onSelect(r));
      marker.addTo(layer);
    }
  }, [reports, selectedId, onSelect]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusCoords) return;
    map.flyTo([focusCoords.lat, focusCoords.lng], focusCoords.zoom ?? 14, {
      duration: 0.65,
    });
  }, [focusCoords]);

  return (
    <div
      ref={containerRef}
      className="bs-map-canvas relative isolate z-0 h-full w-full"
    />
  );
}
