export type ItemCategory =
  | "vegetables"
  | "fruits"
  | "staples"
  | "dairy_protein"
  | "other";

export type PriceVerdict = "fair" | "high" | "overcharged";

export interface OfficialRate {
  item_key: string;
  item_name: string;
  urdu_name: string;
  category: Exclude<ItemCategory, "other">;
  unit: string;
  official_price: number;
}

export interface PriceReport {
  id: string;
  item_key: string;
  item_name: string;
  urdu_name?: string | null;
  category: ItemCategory;
  price: number;
  unit: string;
  official_price: number;
  variance_pct: number;
  verdict: PriceVerdict;
  shop_name: string;
  area: string;
  lat: number;
  lng: number;
  image_url?: string | null;
  notes?: string | null;
  reporter_name: string;
  verified_count: number;
  flag_count: number;
  source?: string;
  created_at: string;
  updated_at?: string;
}

export interface ScannedReceiptItem {
  item_name: string;
  item_key: string;
  urdu_name: string;
  category: ItemCategory;
  quantity: number;
  unit: string;
  charged_unit_price: number;
  line_total: number;
  official_price: number;
  variance_pct: number;
  verdict: PriceVerdict;
  diff_total: number; // positive = overpaid, negative = saved
}

export interface ReceiptAuditResult {
  shop_name: string;
  area: string;
  receipt_date?: string;
  items: ScannedReceiptItem[];
  total_charged: number;
  total_fair: number;
  net_diff: number; // positive = overpaid total
  overall_verdict: PriceVerdict;
  summary: string;
  poweredBy: "gemini" | "demo";
}

export interface CommoditySummary {
  item_key: string;
  item_name: string;
  urdu_name: string;
  category: Exclude<ItemCategory, "other">;
  unit: string;
  official_price: number;
  lowest_price: number;
  highest_price: number;
  avg_price: number;
  best_shop: string;
  best_area: string;
  report_count: number;
  overcharge_count: number;
  max_saving: number; // highest - lowest
}

export interface AreaScore {
  area: string;
  total_reports: number;
  fair_count: number;
  high_count: number;
  overcharged_count: number;
  avg_variance_pct: number;
  overcharge_rate: number; // 0-100
}

export interface KarachiArea {
  name: string;
  lat: number;
  lng: number;
  zone: string;
}

export const KARACHI_CENTER: [number, number] = [24.8825, 67.062];

export const KARACHI_AREAS: KarachiArea[] = [
  { name: "Saddar", lat: 24.8615, lng: 67.0281, zone: "South" },
  { name: "Gulshan-e-Iqbal", lat: 24.918, lng: 67.0971, zone: "East" },
  { name: "Bahadurabad", lat: 24.8819, lng: 67.0685, zone: "East" },
  { name: "PECHS", lat: 24.8716, lng: 67.0598, zone: "East" },
  { name: "Shahrah-e-Faisal", lat: 24.8648, lng: 67.0642, zone: "East" },
  { name: "Clifton", lat: 24.8138, lng: 67.0299, zone: "South" },
  { name: "DHA", lat: 24.7995, lng: 67.0537, zone: "South" },
  { name: "Lyari", lat: 24.8698, lng: 66.9964, zone: "South" },
  { name: "Nazimabad", lat: 24.9182, lng: 67.0329, zone: "Central" },
  { name: "North Nazimabad", lat: 24.9465, lng: 67.0512, zone: "Central" },
  { name: "Federal B Area", lat: 24.9347, lng: 67.0714, zone: "Central" },
  { name: "Korangi", lat: 24.8342, lng: 67.1319, zone: "Korangi" },
  { name: "Malir", lat: 24.8924, lng: 67.1981, zone: "Malir" },
  { name: "Gulistan-e-Jauhar", lat: 24.9144, lng: 67.1312, zone: "East" },
];

export const CATEGORY_LABELS: Record<ItemCategory, string> = {
  vegetables: "Vegetables",
  fruits: "Fruits",
  staples: "Flour, Oil & Staples",
  dairy_protein: "Dairy & Protein",
  other: "Other Groceries",
};

export const VERDICT_META: Record<
  PriceVerdict,
  {
    label: string;
    shortLabel: string;
    color: string;
    badgeClass: string;
    dotClass: string;
  }
> = {
  fair: {
    label: "Fair Price",
    shortLabel: "Fair",
    color: "#059669",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
    dotClass: "bg-emerald-500",
  },
  high: {
    label: "Above Rate",
    shortLabel: "High",
    color: "#D97706",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
    dotClass: "bg-amber-500",
  },
  overcharged: {
    label: "Overcharged",
    shortLabel: "Overpriced",
    color: "#BE123C",
    badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
    dotClass: "bg-rose-600",
  },
};
