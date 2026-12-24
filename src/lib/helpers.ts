import {
  AreaScore,
  CommoditySummary,
  KARACHI_AREAS,
  KarachiArea,
  OfficialRate,
  PriceReport,
  PriceVerdict,
  ReceiptAuditResult,
  ScannedReceiptItem,
} from "./types";
import { OFFICIAL_RATES } from "./seed-data";

export function formatPKR(amount: number): string {
  return `Rs. ${Math.round(amount).toLocaleString("en-PK")}`;
}

export function timeAgo(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.max(1, Math.floor(diffMs / 60_000));
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export function computeVerdict(
  price: number,
  officialPrice: number
): { variance_pct: number; verdict: PriceVerdict } {
  const safeBase = officialPrice > 0 ? officialPrice : price;
  const variance_pct = Math.round(((price - safeBase) / safeBase) * 100);
  let verdict: PriceVerdict = "fair";
  if (variance_pct > 20) {
    verdict = "overcharged";
  } else if (variance_pct > 7) {
    verdict = "high";
  }
  return { variance_pct, verdict };
}

export function matchOfficialRate(query: string): OfficialRate | null {
  const clean = query.toLowerCase().trim();
  const aliases: Record<string, string[]> = {
    onion: ["onion", "pyaaz", "pyaz", "piaz", "پیاز"],
    tomato: ["tomato", "tamatar", "ٹماٹر"],
    potato: ["potato", "aloo", "alu", "آلو"],
    flour: ["flour", "atta", "aata", "chakki", "آٹا"],
    sugar: ["sugar", "cheeni", "chini", "چینی"],
    cooking_oil: ["oil", "cooking oil", "tail", "ghee", "تیل"],
    rice: ["rice", "chawal", "basmati", "چاول"],
    dal_chana: ["dal", "daal", "chana", "lentil", "دال"],
    milk: ["milk", "doodh", "dudh", "دودھ"],
    eggs: ["egg", "eggs", "anda", "anday", "انڈے"],
    chicken: ["chicken", "murghi", "murgi", "poultry", "مرغی"],
    banana: ["banana", "kela", "kelay", "کیلا"],
  };

  for (const rate of OFFICIAL_RATES) {
    if (
      clean === rate.item_key ||
      clean.includes(rate.item_name.toLowerCase()) ||
      clean.includes(rate.urdu_name.toLowerCase())
    ) {
      return rate;
    }
    const list = aliases[rate.item_key] || [];
    if (list.some((a) => clean.includes(a))) {
      return rate;
    }
  }
  return null;
}

export function findAreaCoords(areaName: string): KarachiArea {
  const clean = areaName.toLowerCase().trim();
  const exact = KARACHI_AREAS.find((a) => a.name.toLowerCase() === clean);
  if (exact) return exact;
  const partial = KARACHI_AREAS.find(
    (a) =>
      clean.includes(a.name.toLowerCase()) ||
      a.name.toLowerCase().includes(clean)
  );
  if (partial) return partial;
  if (clean.includes("gulshan")) {
    return KARACHI_AREAS.find((a) => a.name === "Gulshan-e-Iqbal")!;
  }
  if (clean.includes("jauhar")) {
    return KARACHI_AREAS.find((a) => a.name === "Gulistan-e-Jauhar")!;
  }
  if (clean.includes("faisal") || clean.includes("nursery")) {
    return KARACHI_AREAS.find((a) => a.name === "Shahrah-e-Faisal")!;
  }
  return KARACHI_AREAS[0];
}

export function nearestArea(lat: number, lng: number): KarachiArea {
  let best = KARACHI_AREAS[0];
  let bestDist = Number.POSITIVE_INFINITY;
  for (const a of KARACHI_AREAS) {
    const d = Math.hypot(a.lat - lat, a.lng - lng);
    if (d < bestDist) {
      bestDist = d;
      best = a;
    }
  }
  return best;
}

export function googleMapsLink(lat: number, lng: number): string {
  return `https://www.google.com/maps?q=${lat.toFixed(5)},${lng.toFixed(5)}`;
}

export function whatsappShareLink(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function formatDistance(km: number): string {
  if (km < 1) return `${Math.round(km * 1000)} m away`;
  return `${km.toFixed(1)} km away`;
}

export function buildFairDealShareText(report: PriceReport): string {
  const saving = Math.max(0, report.official_price - report.price);
  const mapsUrl = googleMapsLink(report.lat, report.lng);
  return [
    `Fair-Price Deal Spotted — BachatScout Karachi`,
    ``,
    `${report.item_name}${report.urdu_name ? ` (${report.urdu_name})` : ""}: ${formatPKR(report.price)}/${report.unit}`,
    `Official DC Rate: ${formatPKR(report.official_price)}/${report.unit}${saving > 0 ? ` (Save ${formatPKR(saving)}/${report.unit}!)` : ""}`,
    `Shop: ${report.shop_name}, ${report.area}`,
    `Location: ${mapsUrl}`,
    ``,
    `Verified by ${report.verified_count} shopper(s) on BachatScout`,
  ].join("\n");
}

export function buildAreaScorecard(reports: PriceReport[]): AreaScore[] {
  const map = new Map<
    string,
    {
      total: number;
      fair: number;
      high: number;
      overcharged: number;
      varianceSum: number;
    }
  >();

  for (const r of reports) {
    const entry = map.get(r.area) ?? {
      total: 0,
      fair: 0,
      high: 0,
      overcharged: 0,
      varianceSum: 0,
    };
    entry.total += 1;
    if (r.verdict === "fair") entry.fair += 1;
    else if (r.verdict === "high") entry.high += 1;
    else entry.overcharged += 1;
    entry.varianceSum += r.variance_pct;
    map.set(r.area, entry);
  }

  return Array.from(map.entries())
    .map(([area, s]) => ({
      area,
      total_reports: s.total,
      fair_count: s.fair,
      high_count: s.high,
      overcharged_count: s.overcharged,
      avg_variance_pct: Math.round(s.varianceSum / s.total),
      overcharge_rate: Math.round((s.overcharged / s.total) * 100),
    }))
    .sort(
      (a, b) =>
        b.overcharge_rate - a.overcharge_rate ||
        b.avg_variance_pct - a.avg_variance_pct
    );
}

export function recomputeReceiptAudit(
  items: ScannedReceiptItem[],
  meta: Pick<ReceiptAuditResult, "shop_name" | "area" | "receipt_date" | "poweredBy">
): ReceiptAuditResult {
  const normalized = items.map((entry) => {
    const qty = Number(entry.quantity) > 0 ? Number(entry.quantity) : 1;
    const chargedUnit = Math.max(1, Math.round(Number(entry.charged_unit_price) || 0));
    const officialUnit = Math.max(1, Math.round(Number(entry.official_price) || 0));
    const { variance_pct, verdict } = computeVerdict(chargedUnit, officialUnit);
    const line_total = Math.round(chargedUnit * qty);
    const fair_total = Math.round(officialUnit * qty);

    return {
      ...entry,
      quantity: qty,
      charged_unit_price: chargedUnit,
      official_price: officialUnit,
      line_total,
      variance_pct,
      verdict,
      diff_total: line_total - fair_total,
    };
  });

  const total_charged = normalized.reduce((s, i) => s + i.line_total, 0);
  const total_fair = normalized.reduce(
    (s, i) => s + Math.round(i.official_price * i.quantity),
    0
  );
  const net_diff = total_charged - total_fair;
  const overCount = normalized.filter((i) => i.verdict === "overcharged").length;
  const overall_verdict: PriceVerdict =
    overCount >= 2 || (total_fair > 0 && net_diff / total_fair > 0.18)
      ? "overcharged"
      : total_fair > 0 && net_diff / total_fair > 0.06
      ? "high"
      : "fair";

  const summary =
    net_diff > 0
      ? `${normalized.length} items audited. Total billed ${formatPKR(total_charged)} vs official fair benchmark ${formatPKR(total_fair)} — ${formatPKR(net_diff)} extra charged across ${overCount} overpriced item(s).`
      : `Good deal! All ${normalized.length} items are within or below official Karachi DC benchmarks (saved ${formatPKR(Math.abs(net_diff))}).`;

  return {
    ...meta,
    items: normalized,
    total_charged,
    total_fair,
    net_diff,
    overall_verdict,
    summary,
  };
}

export function safeImageUrl(url?: string | null): string | null {
  if (!url) return null;
  if (
    url.startsWith("https://") ||
    url.startsWith("http://") ||
    url.startsWith("data:image/")
  ) {
    return url;
  }
  return null;
}

export function buildCommoditySummaries(
  rates: OfficialRate[],
  reports: PriceReport[]
): CommoditySummary[] {
  return rates.map((rate) => {
    const matching = reports.filter((r) => r.item_key === rate.item_key);
    if (matching.length === 0) {
      return {
        ...rate,
        lowest_price: rate.official_price,
        highest_price: rate.official_price,
        avg_price: rate.official_price,
        best_shop: "Awaiting report",
        best_area: "Karachi",
        report_count: 0,
        overcharge_count: 0,
        max_saving: 0,
      };
    }

    const sorted = [...matching].sort((a, b) => a.price - b.price);
    const lowest = sorted[0];
    const highest = sorted[sorted.length - 1];
    const avg = Math.round(
      matching.reduce((acc, r) => acc + r.price, 0) / matching.length
    );
    const overchargeCount = matching.filter(
      (r) => r.verdict === "overcharged"
    ).length;

    return {
      ...rate,
      lowest_price: lowest.price,
      highest_price: highest.price,
      avg_price: avg,
      best_shop: lowest.shop_name,
      best_area: lowest.area,
      report_count: matching.length,
      overcharge_count: overchargeCount,
      max_saving: Math.max(0, highest.price - lowest.price),
    };
  });
}

export function summarizePricesForAI(reports: PriceReport[]): string {
  const byRate = OFFICIAL_RATES.map(
    (r) => `- ${r.item_name} (${r.urdu_name}): Official DC Rs. ${r.official_price}/${r.unit}`
  ).join("\n");

  const live = reports
    .slice(0, 30)
    .map(
      (p) =>
        `- ${p.item_name} (${p.urdu_name || p.item_key}): Rs. ${p.price}/${p.unit} at "${p.shop_name}", ${p.area} [${p.verdict.toUpperCase()} vs DC Rs. ${p.official_price}, ${p.variance_pct >= 0 ? "+" : ""}${p.variance_pct}%]`
    )
    .join("\n");

  return `OFFICIAL BENCHMARKS:\n${byRate}\n\nLIVE KARACHI REPORTS:\n${live}`;
}
