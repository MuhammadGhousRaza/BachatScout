import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  getSupabaseServerClient,
  isSupabaseConfigured,
  RECEIPTS_BUCKET,
} from "@/lib/supabase";
import { addDemoPrice, listDemoPrices } from "@/lib/demo-store";
import {
  computeVerdict,
  findAreaCoords,
  matchOfficialRate,
  safeImageUrl,
} from "@/lib/helpers";
import { ItemCategory, PriceReport } from "@/lib/types";

const createPriceSchema = z.object({
  item_name: z.string().trim().min(2).max(80),
  item_key: z.string().trim().max(50).optional(),
  urdu_name: z.string().trim().max(60).optional().nullable(),
  category: z
    .enum(["vegetables", "fruits", "staples", "dairy_protein", "other"])
    .optional(),
  price: z.number().finite().positive().max(250000),
  unit: z.string().trim().min(1).max(20).default("kg"),
  official_price: z.number().finite().positive().optional(),
  shop_name: z.string().trim().min(2).max(120),
  area: z.string().trim().min(2).max(80),
  lat: z.number().finite().min(24.5).max(25.4).optional(),
  lng: z.number().finite().min(66.5).max(67.6).optional(),
  image_base64: z.string().optional().nullable(),
  image_url: z.string().optional().nullable(),
  notes: z.string().trim().max(400).optional().nullable(),
  reporter_name: z.string().trim().max(80).optional().nullable(),
  source: z.string().trim().max(30).optional(),
});

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const itemKey = searchParams.get("item_key");
  const area = searchParams.get("area");
  const verdict = searchParams.get("verdict");
  const q = searchParams.get("q")?.toLowerCase().trim();

  let reports: PriceReport[] = [];
  let mode: "live" | "demo" = "demo";

  const supabase = getSupabaseServerClient();
  if (supabase && isSupabaseConfigured()) {
    let query = supabase
      .from("price_reports")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(250);

    if (itemKey && itemKey !== "all") query = query.eq("item_key", itemKey);
    if (area && area !== "all") query = query.ilike("area", `%${area}%`);
    if (verdict && verdict !== "all") query = query.eq("verdict", verdict);

    const { data, error } = await query;
    if (!error && data) {
      reports = data as PriceReport[];
      mode = "live";
    } else {
      reports = listDemoPrices();
    }
  } else {
    reports = listDemoPrices();
  }

  if (itemKey && itemKey !== "all") {
    reports = reports.filter((r) => r.item_key === itemKey);
  }
  if (area && area !== "all") {
    reports = reports.filter((r) =>
      r.area.toLowerCase().includes(area.toLowerCase())
    );
  }
  if (verdict && verdict !== "all") {
    reports = reports.filter((r) => r.verdict === verdict);
  }
  if (q) {
    reports = reports.filter(
      (r) =>
        r.item_name.toLowerCase().includes(q) ||
        (r.urdu_name || "").toLowerCase().includes(q) ||
        r.shop_name.toLowerCase().includes(q) ||
        r.area.toLowerCase().includes(q)
    );
  }

  return NextResponse.json({ reports, mode });
}

export async function POST(req: NextRequest) {
  try {
    const raw = await req.json();
    const parsed = createPriceSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please check your item, price, and shop details.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const matched = matchOfficialRate(input.item_key || input.item_name);
    const officialPrice =
      input.official_price ?? matched?.official_price ?? Math.round(input.price * 0.9);
    const { variance_pct, verdict } = computeVerdict(input.price, officialPrice);

    const areaFallback = findAreaCoords(input.area);
    const lat = input.lat ?? areaFallback.lat + (Math.random() - 0.5) * 0.008;
    const lng = input.lng ?? areaFallback.lng + (Math.random() - 0.5) * 0.008;

    let finalImageUrl: string | null = safeImageUrl(input.image_url);
    const supabase = getSupabaseServerClient();

    if (
      input.image_base64 &&
      input.image_base64.startsWith("data:image/") &&
      input.image_base64.length < 7_000_000
    ) {
      if (supabase && isSupabaseConfigured()) {
        const match = input.image_base64.match(
          /^data:image\/(jpeg|jpg|png|webp);base64,(.+)$/i
        );
        if (match) {
          const ext = match[1].toLowerCase() === "jpeg" ? "jpg" : match[1].toLowerCase();
          const buffer = Buffer.from(match[2], "base64");
          const fileName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
          const { error: uploadErr } = await supabase.storage
            .from(RECEIPTS_BUCKET)
            .upload(fileName, buffer, {
              contentType: `image/${ext === "jpg" ? "jpeg" : ext}`,
              upsert: false,
            });
          if (!uploadErr) {
            const { data: pub } = supabase.storage
              .from(RECEIPTS_BUCKET)
              .getPublicUrl(fileName);
            finalImageUrl = pub.publicUrl;
          }
        }
      } else {
        finalImageUrl = input.image_base64.length < 1_500_000 ? input.image_base64 : null;
      }
    }

    const payload = {
      item_key:
        matched?.item_key ||
        input.item_key ||
        input.item_name.toLowerCase().replace(/[^a-z0-9]+/g, "_"),
      item_name: matched?.item_name || input.item_name,
      urdu_name: input.urdu_name || matched?.urdu_name || null,
      category: (input.category || matched?.category || "other") as ItemCategory,
      price: Math.round(input.price),
      unit: input.unit || matched?.unit || "kg",
      official_price: Math.round(officialPrice),
      variance_pct,
      verdict,
      shop_name: input.shop_name,
      area: input.area,
      lat,
      lng,
      image_url: finalImageUrl,
      notes: input.notes || null,
      reporter_name: input.reporter_name?.trim() || "Karachi Shopper",
      verified_count: 1,
      flag_count: 0,
      source: input.source || "web",
    };

    if (supabase && isSupabaseConfigured()) {
      const { data, error } = await supabase
        .from("price_reports")
        .insert(payload)
        .select("*")
        .single();
      if (!error && data) {
        return NextResponse.json(
          { report: data as PriceReport, mode: "live" },
          { status: 201 }
        );
      }
    }

    const created: PriceReport = {
      id: `demo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      ...payload,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    addDemoPrice(created);
    return NextResponse.json({ report: created, mode: "demo" }, { status: 201 });
  } catch (err) {
    console.error("POST /api/prices error:", err);
    return NextResponse.json(
      { error: "Failed to save price report" },
      { status: 500 }
    );
  }
}
