import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase";
import { getGeminiModel, isGeminiConfigured } from "@/lib/gemini";

export async function GET() {
  return NextResponse.json({
    ok: true,
    supabase: isSupabaseConfigured() ? "live" : "demo",
    gemini: isGeminiConfigured() ? "live" : "demo",
    model: getGeminiModel(),
    timestamp: new Date().toISOString(),
  });
}
