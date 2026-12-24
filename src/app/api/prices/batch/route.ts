import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseServerClient, isSupabaseConfigured } from "@/lib/supabase";
import { addDemoPrice } from "@/lib/demo-store";
import { computeVerdict, findAreaCoords, matchOfficialRate } from "@/lib/helpers";
import { PriceReport } from "@/lib/types";

const batchSchema = z.object({
  shop_name: z.string().trim().min(2).max(120),
  area: z.string().trim().min(2).max(80),
  reporter_name: z.string().trim().max(80).optional(),
  items: z
    .array(
      z.object({
        item_name: z.string().trim().min(2),
        item_key: z.string().trim().optional(),
        urdu_name: z.string().trim().optional(),
        category: z
          .enum(["vegetables", "fruits", "staples", "dairy_protein", "other"])
          .optional(),
        unit: z.string().trim().default("kg"),
        charged_unit_price: z.number().finite().positive(),
        official_price: z.number().finite().positive(),
      })
    )
    .min(1)
    .max(20),
});

export async function POST(req: NextRequest) {
  try {
    const raw = await req.json();
    const parsed = batchSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid receipt batch." },
        { status: 400 }
      );
    }

    const { shop_name, area, reporter_name, items } = parsed.data;
    const areaCoords = findAreaCoords(area);

    const payloads = items.map((item) => {
      const matched = matchOfficialRate(item.item_key || item.item_name);
      const official = Math.round(
        matched?.official_price ?? item.official_price
      );
      const charged = Math.round(item.charged_unit_price);
      const { variance_pct, verdict } = computeVerdict(charged, official);
      return {
        item_key:
          matched?.item_key ||
          item.item_key ||
          item.item_name.toLowerCase().replace(/[^a-z0-9]+/g, "_"),
        item_name: matched?.item_name || item.item_name,
        urdu_name: item.urdu_name || matched?.urdu_name || null,
        category: item.category || matched?.category || "other",
        price: charged,
        unit: item.unit || matched?.unit || "kg",
        official_price: official,
        variance_pct,
        verdict,
        shop_name,
        area,
        lat: areaCoords.lat + (Math.random() - 0.5) * 0.008,
        lng: areaCoords.lng + (Math.random() - 0.5) * 0.008,
        image_url: null,
        notes: "Published from Gemini Vision receipt audit",
        reporter_name: reporter_name?.trim() || "Receipt Scanner",
        verified_count: 1,
        flag_count: 0,
        source: "receipt_scan",
      };
    });

    const supabase = getSupabaseServerClient();
    if (supabase && isSupabaseConfigured()) {
      const { data, error } = await supabase
        .from("price_reports")
        .insert(payloads)
        .select("*");
      if (!error && data) {
        return NextResponse.json(
          { reports: data as PriceReport[], mode: "live" },
          { status: 201 }
        );
      }
    }

    const saved = payloads.map((p, idx) => {
      const rec: PriceReport = {
        id: `scan-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
        ...p,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      addDemoPrice(rec);
      return rec;
    });

    return NextResponse.json({ reports: saved, mode: "demo" }, { status: 201 });
  } catch (err) {
    console.error("POST /api/prices/batch error:", err);
    return NextResponse.json(
      { error: "Failed to publish scanned items" },
      { status: 500 }
    );
  }
}
