import { NextRequest, NextResponse } from "next/server";
import {
  extractJsonObject,
  getGeminiClient,
  getGeminiModel,
} from "@/lib/gemini";
import { findAreaCoords, matchOfficialRate } from "@/lib/helpers";
import { KARACHI_AREAS } from "@/lib/types";

interface ParsedPrice {
  item_name: string;
  price: number;
  unit: string;
  shop_name: string;
  area: string;
  notes?: string;
}

function fallbackParse(text: string): ParsedPrice {
  const matchedItem = matchOfficialRate(text);
  const priceMatch = text.match(/(\d{2,5})/);
  const lower = text.toLowerCase();
  const matchedArea =
    KARACHI_AREAS.find((a) => lower.includes(a.name.toLowerCase())) ||
    findAreaCoords(lower);

  return {
    item_name: matchedItem?.item_name || "Onion",
    price: priceMatch ? Number(priceMatch[1]) : matchedItem?.official_price || 120,
    unit: matchedItem?.unit || "kg",
    shop_name: `${matchedArea.name} Local Market`,
    area: matchedArea.name,
    notes: text.trim(),
  };
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const text = (body?.text || "").toString().trim();
    if (text.length < 4) {
      return NextResponse.json(
        { error: "Please enter a short price update first." },
        { status: 400 }
      );
    }

    const ai = getGeminiClient();
    if (!ai) {
      const parsed = fallbackParse(text);
      const matched = matchOfficialRate(parsed.item_name);
      return NextResponse.json({
        parsed: {
          ...parsed,
          item_key: matched?.item_key,
          urdu_name: matched?.urdu_name,
          category: matched?.category || "other",
          official_price: matched?.official_price,
        },
        mode: "demo",
      });
    }

    const areaList = KARACHI_AREAS.map((a) => a.name).join(", ");
    const prompt = `Extract a grocery price report from this Karachi citizen text (Roman Urdu, Urdu, or English):
"${text}"

Valid Karachi areas: ${areaList}

Return STRICT JSON ONLY:
{
  "item_name": "English item name e.g. Onion, Tomato, Potato, Chakki Flour, Sugar, Cooking Oil, Basmati Rice, Fresh Milk, Farm Eggs, Live Chicken, Banana",
  "price": 150,
  "unit": "kg | L | dozen | pack",
  "shop_name": "shop or market mentioned, else '<Area> Local Market'",
  "area": "exact area name from list",
  "notes": "short detail"
}`;

    const response = await ai.models.generateContent({
      model: getGeminiModel(),
      contents: prompt,
    });
    const parsed = extractJsonObject<ParsedPrice>(response.text || "") || fallbackParse(text);
    const matched = matchOfficialRate(parsed.item_name);

    return NextResponse.json({
      parsed: {
        ...parsed,
        item_name: matched?.item_name || parsed.item_name,
        item_key: matched?.item_key,
        urdu_name: matched?.urdu_name,
        category: matched?.category || "other",
        official_price: matched?.official_price,
      },
      mode: "live",
    });
  } catch (err) {
    console.error("POST /api/parse-price error:", err);
    return NextResponse.json(
      { error: "Could not parse price update." },
      { status: 500 }
    );
  }
}
