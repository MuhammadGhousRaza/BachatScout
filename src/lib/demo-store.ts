import { OFFICIAL_RATES, SEED_PRICES } from "./seed-data";
import { OfficialRate, PriceReport } from "./types";

declare global {
  var __bachatScoutDemoPrices: PriceReport[] | undefined;
}

function getStore(): PriceReport[] {
  if (!globalThis.__bachatScoutDemoPrices) {
    globalThis.__bachatScoutDemoPrices = [...SEED_PRICES];
  }
  return globalThis.__bachatScoutDemoPrices;
}

export function listDemoRates(): OfficialRate[] {
  return OFFICIAL_RATES;
}

export function listDemoPrices(): PriceReport[] {
  return [...getStore()].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
}

export function addDemoPrice(report: PriceReport): PriceReport {
  const store = getStore();
  store.unshift(report);
  return report;
}

export function verifyDemoPrice(
  id: string,
  action: "confirm" | "outdated"
): PriceReport | null {
  const store = getStore();
  const idx = store.findIndex((r) => r.id === id);
  if (idx === -1) return null;
  const target = { ...store[idx] };
  if (action === "confirm") target.verified_count += 1;
  else target.flag_count += 1;
  target.updated_at = new Date().toISOString();
  store[idx] = target;
  return target;
}
