import { NextRequest, NextResponse } from "next/server";
import {
  extractJsonObject,
  getGeminiClient,
  getGeminiModel,
} from "@/lib/gemini";
import { OFFICIAL_RATES } from "@/lib/seed-data";
import { computeVerdict, matchOfficialRate } from "@/lib/helpers";
import { ReceiptAuditResult, ScannedReceiptItem } from "@/lib/types";

interface RawScanned {
  shop_name?: string;
  area?: string;
  receipt_date?: string;
  items?: Array<{
    item_name: string;
    quantity?: number;
    unit?: string;
    charged_unit_price: number;
  }>;
}

function finalizeAudit(
  raw: RawScanned,
  poweredBy: "gemini" | "demo"
): ReceiptAuditResult {
  const items: ScannedReceiptItem[] = (raw.items || [])
    .filter((i) => i.item_name && Number(i.charged_unit_price) > 0)
    .map((entry) => {
      const qty = Number(entry.quantity) > 0 ? Number(entry.quantity) : 1;
      const chargedUnit = Math.round(Number(entry.charged_unit_price));
      const matched = matchOfficialRate(entry.item_name);
      const officialUnit = matched?.official_price ?? Math.round(chargedUnit * 0.92);
      const { variance_pct, verdict } = computeVerdict(chargedUnit, officialUnit);
      const lineTotal = Math.round(chargedUnit * qty);
      const fairTotal = Math.round(officialUnit * qty);

      return {
        item_name: matched?.item_name || entry.item_name,
        item_key:
          matched?.item_key ||
          entry.item_name.toLowerCase().replace(/[^a-z0-9]+/g, "_"),
        urdu_name: matched?.urdu_name || entry.item_name,
        category: matched?.category || "other",
        quantity: qty,
        unit: entry.unit || matched?.unit || "kg",
        charged_unit_price: chargedUnit,
        line_total: lineTotal,
        official_price: officialUnit,
        variance_pct,
        verdict,
        diff_total: lineTotal - fairTotal,
      };
    });

  const total_charged = items.reduce((s, i) => s + i.line_total, 0);
  const total_fair = items.reduce((s, i) => s + i.official_price * i.quantity, 0);
  const net_diff = total_charged - total_fair;
  const overCount = items.filter((i) => i.verdict === "overcharged").length;
  const overall_verdict =
    overCount >= 2 || (total_fair > 0 && net_diff / total_fair > 0.18)
      ? "overcharged"
      : total_fair > 0 && net_diff / total_fair > 0.06
      ? "high"
      : "fair";

  const summary =
    net_diff > 0
      ? `${items.length} items audited. Total billed Rs. ${total_charged.toLocaleString("en-PK")} vs official fair benchmark Rs. ${total_fair.toLocaleString("en-PK")} — Rs. ${net_diff.toLocaleString("en-PK")} extra charged across ${overCount} overpriced item(s).`
      : `Good deal! All ${items.length} items are within or below official Karachi DC benchmarks (saved Rs. ${Math.abs(net_diff).toLocaleString("en-PK")}).`;

  return {
    shop_name: raw.shop_name?.trim() || "Local Grocery Store",
    area: raw.area?.trim() || "Gulshan-e-Iqbal",
    receipt_date: raw.receipt_date || new Date().toLocaleDateString("en-PK"),
    items,
    total_charged,
    total_fair,
    net_diff,
    overall_verdict,
    summary,
    poweredBy,
  };
}

function buildSampleRaw(preset?: string): RawScanned {
  if (preset === "fair") {
    return {
      shop_name: "Empress Market Fair-Price Stall",
      area: "Saddar",
      items: [
        { item_name: "Onion", quantity: 2, unit: "kg", charged_unit_price: 110 },
        { item_name: "Tomato", quantity: 1, unit: "kg", charged_unit_price: 92 },
        { item_name: "Potato", quantity: 3, unit: "kg", charged_unit_price: 75 },
        { item_name: "Chakki Flour", quantity: 5, unit: "kg", charged_unit_price: 112 },
        { item_name: "Sugar", quantity: 2, unit: "kg", charged_unit_price: 142 },
      ],
    };
  }
  return {
    shop_name: "Al-Madina General Store (Sample Bill)",
    area: "Gulshan-e-Iqbal",
    items: [
      { item_name: "Onion", quantity: 2, unit: "kg", charged_unit_price: 175 },
      { item_name: "Tomato", quantity: 1.5, unit: "kg", charged_unit_price: 155 },
      { item_name: "Chakki Flour", quantity: 5, unit: "kg", charged_unit_price: 142 },
      { item_name: "Cooking Oil", quantity: 2, unit: "L", charged_unit_price: 580 },
      { item_name: "Farm Eggs", quantity: 1, unit: "dozen", charged_unit_price: 375 },
      { item_name: "Sugar", quantity: 2, unit: "kg", charged_unit_price: 145 },
    ],
  };
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const imageBase64: string = body?.imageBase64 || "";
    const samplePreset: string | undefined = body?.samplePreset;

    if (samplePreset) {
      const audit = finalizeAudit(buildSampleRaw(samplePreset), "demo");
      return NextResponse.json({ audit, mode: "demo" });
    }

    if (!imageBase64 || !imageBase64.startsWith("data:image/")) {
      return NextResponse.json(
        { error: "Please upload a clear receipt or rate-board photo." },
        { status: 400 }
      );
    }

    if (imageBase64.length > 7_000_000) {
      return NextResponse.json(
        { error: "Image is too large. Please upload a photo under 5 MB." },
        { status: 400 }
      );
    }

    const match = imageBase64.match(
      /^data:(image\/(?:jpeg|jpg|png|webp));base64,(.+)$/i
    );
    if (!match) {
      return NextResponse.json(
        { error: "Unsupported image format. Please use JPG, PNG, or WEBP." },
        { status: 400 }
      );
    }

    const mimeType = match[1].toLowerCase() === "image/jpg" ? "image/jpeg" : match[1].toLowerCase();
    const base64Data = match[2];

    const ai = getGeminiClient();
    if (!ai) {
      const audit = finalizeAudit(buildSampleRaw("overcharged"), "demo");
      return NextResponse.json({ audit, mode: "demo" });
    }

    const referenceList = OFFICIAL_RATES.map(
      (r) => `${r.item_name} (${r.urdu_name}) [${r.unit}]`
    ).join(", ");

    const prompt = `You are an expert Pakistani grocery receipt and market price-board auditor for Karachi (BachatScout app).
Read EVERY grocery/food item visible in this image (English, Urdu, or Roman Urdu).

Standard names to normalize to when matching: ${referenceList}

Return STRICT JSON ONLY (no markdown fences) with this exact schema:
{
  "shop_name": "store name if visible, else 'Karachi Retail Store'",
  "area": "Karachi neighborhood if visible, else 'Gulshan-e-Iqbal'",
  "receipt_date": "date if visible",
  "items": [
    {
      "item_name": "normalized English item name",
      "quantity": 1,
      "unit": "kg | L | dozen | pack",
      "charged_unit_price": 150
    }
  ]
}
Important: "charged_unit_price" MUST be the price per SINGLE unit in PKR (if line says 2kg Tomato = 300, charged_unit_price is 150, quantity is 2).`;

    const response = await ai.models.generateContent({
      model: getGeminiModel(),
      contents: [
        {
          role: "user",
          parts: [
            { text: prompt },
            { inlineData: { mimeType, data: base64Data } },
          ],
        },
      ],
    });

    const parsed = extractJsonObject<RawScanned>(response.text || "");
    if (!parsed || !parsed.items || parsed.items.length === 0) {
      const fallback = finalizeAudit(buildSampleRaw("overcharged"), "demo");
      return NextResponse.json({
        audit: fallback,
        mode: "demo",
        warning: "Could not read items clearly from photo — loaded sample audit preview.",
      });
    }

    const audit = finalizeAudit(parsed, "gemini");
    return NextResponse.json({ audit, mode: "live" });
  } catch (err) {
    console.error("POST /api/scan-receipt error:", err);
    return NextResponse.json({
      audit: finalizeAudit(buildSampleRaw("overcharged"), "demo"),
      mode: "demo",
      warning: "Gemini Vision temporarily unavailable; showing smart demo audit.",
    });
  }
}
