import { NextRequest, NextResponse } from "next/server";
import { getGeminiClient, getGeminiModel } from "@/lib/gemini";
import { getSupabaseServerClient, isSupabaseConfigured } from "@/lib/supabase";
import { listDemoPrices } from "@/lib/demo-store";
import { buildCommoditySummaries, formatPKR, summarizePricesForAI } from "@/lib/helpers";
import { OFFICIAL_RATES } from "@/lib/seed-data";
import { PriceReport } from "@/lib/types";

function buildLocalReply(question: string, reports: PriceReport[]): string {
  const q = question.toLowerCase();
  const summaries = buildCommoditySummaries(OFFICIAL_RATES, reports);

  if (q.includes("ration") || q.includes("budget") || q.includes("monthly") || q.includes("15000") || q.includes("20000")) {
    const budgetMatch = q.match(/(\d[\d,]{3,5})/);
    const familyMatch = q.match(/(\d)\s*(log|people|person|member|family)/);
    const budget = budgetMatch ? Number(budgetMatch[1].replaceAll(",", "")) : 15000;
    const people = familyMatch ? Number(familyMatch[1]) : 4;
    const mult = people / 4;

    const lines = [
      `Atta (${Math.round(20 * mult)} kg) ≈ ${formatPKR(110 * 20 * mult)} — Utility Store Bahadurabad`,
      `Cooking Oil (${Math.round(4 * mult)} L) ≈ ${formatPKR(495 * 4 * mult)} — Imtiaz Express Malir`,
      `Basmati Rice (${Math.round(6 * mult)} kg) ≈ ${formatPKR(270 * 6 * mult)} — Jodia Bazaar`,
      `Sugar (${Math.round(4 * mult)} kg) ≈ ${formatPKR(140 * 4 * mult)} — Al-Falah Welfare Lyari`,
      `Dal Chana (${Math.round(3 * mult)} kg) ≈ ${formatPKR(245 * 3 * mult)} — Water Pump Market`,
      `Onion / Tomato / Potato ≈ ${formatPKR(Math.round(2600 * mult))} — New Sabzi Mandi`,
    ];
    const total = Math.round(
      (110 * 20 + 495 * 4 + 270 * 6 + 140 * 4 + 245 * 3 + 2600) * mult
    );
    return [
      `**Estimated Monthly Ration (${people} persons · Target ${formatPKR(budget)}):**`,
      ...lines.map((l) => `• ${l}`),
      "",
      `**Estimated Total:** ${formatPKR(total)} using verified lowest Karachi markets (vs ~${formatPKR(total * 1.24)} at overpriced corner stores — **save ~${formatPKR(total * 0.24)}/month**).`,
    ].join("\n");
  }

  if (q.includes("overcharg") || q.includes("expensive") || q.includes("mehng")) {
    const worst = [...reports]
      .filter((r) => r.verdict === "overcharged")
      .sort((a, b) => b.variance_pct - a.variance_pct)
      .slice(0, 5);
    return [
      "**Top Overcharge Alerts in Karachi right now:**",
      ...worst.map(
        (r) =>
          `• **${r.item_name}** at ${r.shop_name} (${r.area}) — ${formatPKR(r.price)}/${r.unit} vs DC ${formatPKR(r.official_price)} (**+${r.variance_pct}%**)`
      ),
      "",
      "Click **Complaint** on any flagged listing to generate a ready DC Commissioner message.",
    ].join("\n");
  }

  const matched = summaries.find(
    (s) =>
      q.includes(s.item_name.toLowerCase()) ||
      q.includes(s.urdu_name.toLowerCase()) ||
      q.includes(s.item_key.replace("_", " "))
  );
  if (matched) {
    return [
      `**${matched.item_name} (${matched.urdu_name}) — Today's Karachi Breakdown:**`,
      `• Official DC Rate: **${formatPKR(matched.official_price)}/${matched.unit}**`,
      `• Cheapest Verified: **${formatPKR(matched.lowest_price)}/${matched.unit}** at ${matched.best_shop} (${matched.best_area})`,
      `• Highest Reported: **${formatPKR(matched.highest_price)}/${matched.unit}**`,
      `• Max Saving Opportunity: **${formatPKR(matched.max_saving)} per ${matched.unit}**`,
    ].join("\n");
  }

  const cheapest = summaries
    .sort((a, b) => b.max_saving - a.max_saving)
    .slice(0, 4);
  return [
    "Ask me about **any grocery item** (e.g. *\"Sasta pyaaz kahan mil raha hai?\"*) or a **monthly budget** (e.g. *\"Rs. 15,000 mein 4 logon ka ration\"*).",
    "",
    "**Biggest savings spotted today:**",
    ...cheapest.map(
      (c) =>
        `• **${c.item_name} (${c.urdu_name}):** Save ${formatPKR(c.max_saving)}/${c.unit} at ${c.best_shop} (${c.best_area})`
    ),
  ].join("\n");
}

export async function POST(req: NextRequest) {
  let question = "";
  let reports: PriceReport[] = [];
  try {
    const body = await req.json();
    question = (body?.question || "").toString().trim();
    if (!question) {
      return NextResponse.json(
        { error: "Please enter a question." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseServerClient();
    if (supabase && isSupabaseConfigured()) {
      const { data } = await supabase
        .from("price_reports")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(60);
      reports = (data ?? []) as PriceReport[];
    }
    if (reports.length === 0) {
      reports = listDemoPrices();
    }

    const ai = getGeminiClient();
    if (!ai) {
      return NextResponse.json({
        reply: buildLocalReply(question, reports),
        mode: "demo",
      });
    }

    const prompt = `You are "Bachat AI", a refined, practical Karachi grocery price & household budget advisor inside the BachatScout app.

You must ground ALL prices strictly in this LIVE data:
${summarizePricesForAI(reports)}

User question: "${question}"

Guidelines:
- Match the user's language (Roman Urdu if they wrote Roman Urdu; clean English if English).
- Give concrete shop names, areas, PKR savings, and clear math.
- Keep it concise, calm, well-structured with clean bullet points (under 160 words).
- Never invent prices that are not in the data above.`;

    const response = await ai.models.generateContent({
      model: getGeminiModel(),
      contents: prompt,
    });

    return NextResponse.json({
      reply: response.text?.trim() || buildLocalReply(question, reports),
      mode: "live",
    });
  } catch (err) {
    console.error("POST /api/assistant error:", err);
    return NextResponse.json({
      reply: buildLocalReply(
        question,
        reports.length > 0 ? reports : listDemoPrices()
      ),
      mode: "demo",
    });
  }
}
