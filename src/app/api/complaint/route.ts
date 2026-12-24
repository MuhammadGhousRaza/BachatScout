import { NextRequest, NextResponse } from "next/server";
import { getGeminiClient, getGeminiModel } from "@/lib/gemini";
import { formatPKR, googleMapsLink } from "@/lib/helpers";
import { PriceReport, ScannedReceiptItem } from "@/lib/types";

function buildFallbackComplaint(
  report: PriceReport,
  authority: string,
  language: "en" | "roman_urdu",
  auditItems?: ScannedReceiptItem[]
): string {
  const mapsUrl = googleMapsLink(report.lat, report.lng);
  const overchargedItems = (auditItems || []).filter((i) => i.diff_total > 0);

  if (overchargedItems.length > 1) {
    const totalExtra = overchargedItems.reduce((s, i) => s + i.diff_total, 0);
    const listLines = overchargedItems
      .map(
        (i) =>
          `• ${i.item_name} (${i.quantity} ${i.unit}): ${formatPKR(i.charged_unit_price)}/${i.unit} vs DC ${formatPKR(i.official_price)}/${i.unit} (+${formatPKR(i.diff_total)})`
      )
      .join("\n");

    if (language === "roman_urdu") {
      return `Assalam-o-Alaikum ${authority},

FULL-BILL OVERCHARGING COMPLAINT — BachatScout Karachi

Dukaan: ${report.shop_name}
Area: ${report.area}
Overcharged Items (${overchargedItems.length}):
${listLines}

Total Extra Charged: ${formatPKR(totalExtra)}
Location Pin: ${mapsUrl}

Baraye meherbani is dukaan ki rate list verify karein aur qanooni karwai farmayein.
Shukriya — Sent via BachatScout Karachi`;
    }

    return `To: ${authority}
Subject: Multi-Item Overcharging Complaint — ${report.shop_name} (${report.area})

Dear Price Control Team,

I am reporting verified overcharging across ${overchargedItems.length} items from a recent grocery receipt at ${report.shop_name}, ${report.area}:

${listLines}

• Total Excess Charged: ${formatPKR(totalExtra)}
• Location: ${mapsUrl}

Kindly inspect the shop's displayed rate chart and take appropriate corrective action.

Regards,
BachatScout — Karachi Fair Price Radar`;
  }

  const extra = Math.max(0, report.price - report.official_price);

  if (language === "roman_urdu") {
    return `Assalam-o-Alaikum ${authority},

OVERCHARGING COMPLAINT — BachatScout Karachi

Item: ${report.item_name} (${report.urdu_name || ""})
Dukaan: ${report.shop_name}
Area: ${report.area}
Charged Rate: ${formatPKR(report.price)}/${report.unit}
Official DC Rate: ${formatPKR(report.official_price)}/${report.unit}
Extra Charged: ${formatPKR(extra)}/${report.unit} (+${report.variance_pct}%)
Location Pin: ${mapsUrl}
Community Confirmations: ${report.verified_count}

Baraye meherbani rate list verify karein aur qanooni karwai farmayein.
Shukriya — Sent via BachatScout Karachi`;
  }

  return `To: ${authority}
Subject: Price Overcharging Complaint — ${report.item_name} in ${report.area}

Dear Price Control Team,

I am reporting verified overcharging above the official Karachi DC benchmark:

• Commodity: ${report.item_name}${report.urdu_name ? ` (${report.urdu_name})` : ""}
• Shop Name: ${report.shop_name}
• Area: ${report.area}
• Charged Price: ${formatPKR(report.price)} per ${report.unit}
• Official Benchmark: ${formatPKR(report.official_price)} per ${report.unit}
• Excess Amount: ${formatPKR(extra)} per ${report.unit} (+${report.variance_pct}%)
• Location: ${mapsUrl}
• Verified By: ${report.verified_count} local shopper(s)

Kindly inspect the shop's displayed rate chart and take appropriate corrective action.

Regards,
BachatScout — Karachi Fair Price Radar`;
}

export async function POST(req: NextRequest) {
  let report: PriceReport | undefined;
  let authority = "Commissioner Karachi Price Control Cell (DC Office)";
  let language: "en" | "roman_urdu" = "en";
  let auditItems: ScannedReceiptItem[] | undefined;
  try {
    const body = await req.json();
    report = body?.report as PriceReport | undefined;
    authority =
      body?.authority || "Commissioner Karachi Price Control Cell (DC Office)";
    language = body?.language === "roman_urdu" ? "roman_urdu" : "en";
    auditItems = Array.isArray(body?.items)
      ? (body.items as ScannedReceiptItem[])
      : undefined;

    if (!report || !report.item_name || !report.shop_name) {
      return NextResponse.json({ error: "Missing report details." }, { status: 400 });
    }

    const ai = getGeminiClient();
    if (!ai) {
      return NextResponse.json({
        complaint: buildFallbackComplaint(report, authority, language, auditItems),
        mode: "demo",
      });
    }

    const mapsUrl = googleMapsLink(report.lat, report.lng);
    const overchargedItems = (auditItems || []).filter((i) => i.diff_total > 0);
    const evidenceBlock =
      overchargedItems.length > 1
        ? `Multi-item receipt from ${report.shop_name}, ${report.area}:\n${overchargedItems
            .map(
              (i) =>
                `- ${i.item_name} (${i.quantity} ${i.unit}): Charged Rs. ${i.charged_unit_price}/${i.unit} vs Official DC Rs. ${i.official_price}/${i.unit} (Extra Rs. ${i.diff_total})`
            )
            .join("\n")}\n- Total Excess Charged: Rs. ${overchargedItems.reduce((s, i) => s + i.diff_total, 0)}\n- Map Pin: ${mapsUrl}`
        : `- Item: ${report.item_name} (${report.urdu_name || ""})
- Shop: ${report.shop_name}, ${report.area}
- Charged: Rs. ${report.price}/${report.unit}
- Official DC Rate: Rs. ${report.official_price}/${report.unit}
- Overcharge: Rs. ${Math.max(0, report.price - report.official_price)}/${report.unit} (+${report.variance_pct}%)
- Map Pin: ${mapsUrl}
- Confirmations: ${report.verified_count}`;

    const prompt = `Draft a respectful, evidence-based civic price-overcharging complaint ready for WhatsApp or email.

Authority: ${authority}
Language: ${language === "roman_urdu" ? "Clear respectful Roman Urdu" : "Crisp professional English"}
Evidence:
${evidenceBlock}

Keep under 180 words, include the exact Google Maps link, end with "Sent via BachatScout Karachi". No code fences.`;

    const response = await ai.models.generateContent({
      model: getGeminiModel(),
      contents: prompt,
    });

    return NextResponse.json({
      complaint:
        response.text?.trim() ||
        buildFallbackComplaint(report, authority, language, auditItems),
      mode: "live",
    });
  } catch (err) {
    console.error("POST /api/complaint error:", err);
    if (report?.item_name && report?.shop_name) {
      return NextResponse.json({
        complaint: buildFallbackComplaint(report, authority, language, auditItems),
        mode: "demo",
      });
    }
    return NextResponse.json(
      { error: "Could not draft complaint." },
      { status: 500 }
    );
  }
}
