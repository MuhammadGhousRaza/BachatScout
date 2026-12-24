import { NextResponse } from "next/server";
import { getSupabaseServerClient, isSupabaseConfigured } from "@/lib/supabase";
import { OFFICIAL_RATES } from "@/lib/seed-data";
import { OfficialRate } from "@/lib/types";

export async function GET() {
  const supabase = getSupabaseServerClient();
  if (supabase && isSupabaseConfigured()) {
    const { data, error } = await supabase
      .from("official_rates")
      .select("item_key,item_name,urdu_name,category,unit,official_price")
      .order("item_name");
    if (!error && data && data.length > 0) {
      return NextResponse.json({ rates: data as OfficialRate[], mode: "live" });
    }
  }
  return NextResponse.json({ rates: OFFICIAL_RATES, mode: "demo" });
}
