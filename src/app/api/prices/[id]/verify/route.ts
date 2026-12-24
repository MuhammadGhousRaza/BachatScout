import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseServerClient, isSupabaseConfigured } from "@/lib/supabase";
import { verifyDemoPrice } from "@/lib/demo-store";
import { PriceReport } from "@/lib/types";

const verifySchema = z.object({
  action: z.enum(["confirm", "outdated"]),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const body = await req.json().catch(() => null);
  const parsed = verifySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid vote action" }, { status: 400 });
  }

  const { action } = parsed.data;
  const supabase = getSupabaseServerClient();

  if (
    supabase &&
    isSupabaseConfigured() &&
    !id.startsWith("p-") &&
    !id.startsWith("demo-") &&
    !id.startsWith("scan-")
  ) {
    const { data: rpcData, error: rpcError } = await supabase.rpc(
      "increment_price_vote",
      { target_id: id, vote_kind: action }
    );
    if (!rpcError && rpcData) {
      return NextResponse.json({ report: rpcData as PriceReport, mode: "live" });
    }
  }

  const updated = verifyDemoPrice(id, action);
  if (!updated) {
    return NextResponse.json({ error: "Price report not found" }, { status: 404 });
  }
  return NextResponse.json({ report: updated, mode: "demo" });
}
