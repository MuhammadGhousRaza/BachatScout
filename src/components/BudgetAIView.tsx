"use client";

import { useMemo, useState } from "react";
import { Sparkles, Send, Loader2, Calculator, TrendingDown } from "lucide-react";
import { OfficialRate, PriceReport } from "@/lib/types";
import { buildCommoditySummaries, formatPKR } from "@/lib/helpers";

interface Message {
  role: "user" | "assistant";
  text: string;
  mode?: "live" | "demo";
  time: string;
}

interface BudgetAIViewProps {
  rates: OfficialRate[];
  reports: PriceReport[];
  geminiMode: "live" | "demo";
}

const PROMPTS = [
  "Rs. 15,000 mein 4 logon ka monthly ration batao",
  "Sasta pyaaz aur tamatar kahan mil raha hai?",
  "Top overcharged shops in Karachi today?",
  "Which market has the cheapest cooking oil?",
];

function renderInline(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return parts.map((part, j) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={j} className="font-semibold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
      return (
        <em key={j} className="italic">
          {part.slice(1, -1)}
        </em>
      );
    }
    return <span key={j}>{part}</span>;
  });
}

function renderLines(text: string) {
  const lines = text.split("\n");
  const blocks: React.ReactNode[] = [];
  let bullets: string[] = [];

  const flushBullets = (keyPrefix: string) => {
    if (bullets.length === 0) return;
    blocks.push(
      <ul key={`${keyPrefix}-ul`} className="my-1 ml-4 list-disc space-y-1">
        {bullets.map((b, i) => (
          <li key={i} className="leading-relaxed">
            {renderInline(b)}
          </li>
        ))}
      </ul>
    );
    bullets = [];
  };

  lines.forEach((rawLine, idx) => {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      flushBullets(`b-${idx}`);
      blocks.push(<div key={`sp-${idx}`} className="h-1.5" />);
      return;
    }
    if (/^[-•*]\s+/.test(trimmed)) {
      bullets.push(trimmed.replace(/^[-•*]\s+/, ""));
      return;
    }
    flushBullets(`b-${idx}`);
    if (/^#{1,3}\s+/.test(trimmed)) {
      blocks.push(
        <p key={`h-${idx}`} className="font-semibold text-slate-900">
          {renderInline(trimmed.replace(/^#{1,3}\s+/, ""))}
        </p>
      );
      return;
    }
    blocks.push(
      <p key={`p-${idx}`} className="leading-relaxed">
        {renderInline(trimmed)}
      </p>
    );
  });

  flushBullets("end");
  return blocks;
}

// Monthly baseline quantities per 4-member household
const BASKET_QTY_PER_4: Record<string, number> = {
  flour: 20,
  cooking_oil: 4,
  rice: 6,
  sugar: 4,
  dal_chana: 3,
  onion: 6,
  tomato: 5,
  potato: 6,
  milk: 15,
  eggs: 4,
  chicken: 4,
  banana: 4,
};

export default function BudgetAIView({
  rates,
  reports,
  geminiMode,
}: BudgetAIViewProps) {
  const [familySize, setFamilySize] = useState(4);
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      text: `Assalam-o-Alaikum. I am **Bachat AI**, connected to **${reports.length} live Karachi market reports**.\n\nAsk me where to find the cheapest groceries near you, compare overcharged shops, or plan a realistic monthly ration in Roman Urdu or English.`,
      mode: geminiMode,
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  const basketStats = useMemo(() => {
    const summaries = buildCommoditySummaries(rates, reports);
    const scale = familySize / 4;
    let lowestTotal = 0;
    let dcTotal = 0;
    let highestTotal = 0;

    for (const s of summaries) {
      const qty = (BASKET_QTY_PER_4[s.item_key] ?? 2) * scale;
      lowestTotal += s.lowest_price * qty;
      dcTotal += s.official_price * qty;
      highestTotal += s.highest_price * qty;
    }

    return {
      lowestTotal: Math.round(lowestTotal),
      dcTotal: Math.round(dcTotal),
      highestTotal: Math.round(highestTotal),
      monthlySaving: Math.max(0, Math.round(highestTotal - lowestTotal)),
    };
  }, [rates, reports, familySize]);

  const send = async (override?: string) => {
    const q = (override ?? input).trim();
    if (!q || loading) return;

    const time = new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
    setMessages((prev) => [...prev, { role: "user", text: q, time }]);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: q }),
      });
      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: data.reply || "Could not retrieve prices right now.",
          mode: data.mode,
          time: new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: "Network error — please try again.",
          time,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto grid max-w-[1380px] gap-5 px-4 py-6 sm:px-6 lg:grid-cols-12">
      {/* Chat Assistant */}
      <section className="flex h-[calc(100vh-8.5rem)] min-h-[520px] flex-col overflow-hidden rounded-2xl border border-[#E5EAE7] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] lg:col-span-8">
        <div className="flex items-center justify-between border-b border-[#EDF1EF] px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EDF4F0] text-[#0F3D2E]">
              <Sparkles className="h-4.5 w-4.5" />
            </div>
            <div>
              <h1 className="text-sm font-bold text-slate-900">
                Bachat AI Budget &amp; Market Advisor
              </h1>
              <p className="text-xs text-slate-500">
                Grounded on live Karachi rates · Roman Urdu &amp; English
              </p>
            </div>
          </div>
          <span className="rounded-full border border-[#DCE3DF] bg-[#F8FAF9] px-2.5 py-1 text-[11px] font-semibold text-slate-600">
            {geminiMode === "live" ? "Gemini Live" : "Smart Fallback"}
          </span>
        </div>

        <div className="slim-scroll flex-1 space-y-3 overflow-y-auto bg-[#F8FAF9] p-5">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm ${
                  m.role === "user"
                    ? "rounded-br-sm bg-[#0F3D2E] text-white"
                    : "rounded-bl-sm border border-[#E5EAE7] bg-white text-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
                }`}
              >
                <div className="space-y-1">{renderLines(m.text)}</div>
                <div
                  className={`mt-1.5 flex items-center justify-between gap-3 text-[10px] ${
                    m.role === "user" ? "text-emerald-200" : "text-slate-400"
                  }`}
                >
                  <span>{m.time}</span>
                  {m.role === "assistant" && m.mode && (
                    <span>
                      {m.mode === "live" ? "Gemini Live" : "Live-price engine"}
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex justify-start">
              <div className="flex items-center gap-2 rounded-2xl border border-[#E5EAE7] bg-white px-4 py-2.5 text-xs font-medium text-slate-600">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0F3D2E]" />
                Comparing live Karachi prices...
              </div>
            </div>
          )}
        </div>

        <div className="border-t border-[#EDF1EF] bg-white p-4">
          <div className="slim-scroll mb-2.5 flex gap-1.5 overflow-x-auto pb-1">
            {PROMPTS.map((p) => (
              <button
                key={p}
                onClick={() => send(p)}
                className="shrink-0 rounded-full border border-[#DCE3DF] bg-[#F8FAF9] px-3 py-1 text-[11px] font-medium text-slate-700 transition hover:border-[#0F3D2E] hover:bg-emerald-50 hover:text-[#0F3D2E]"
              >
                {p}
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder='Ask e.g. "Mere area mein sasta atta kahan hai?"'
              className="h-10 flex-1 rounded-xl border border-[#DCE3DF] bg-[#F8FAF9] px-3.5 text-sm text-slate-900 focus:border-[#0F3D2E] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0F3D2E]/10"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="flex h-10 items-center gap-1.5 rounded-xl bg-[#0F3D2E] px-4 text-sm font-semibold text-white transition hover:bg-[#14523E] disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              <span className="hidden sm:inline">Ask</span>
            </button>
          </form>
        </div>
      </section>

      {/* Interactive Household Savings Calculator */}
      <aside className="space-y-4 lg:col-span-4">
        <div className="rounded-2xl border border-[#E5EAE7] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Calculator className="h-4 w-4 text-[#0F3D2E]" />
            Monthly Ration Estimator
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Live estimate across 12 essential Karachi staples scaled by family size.
          </p>

          <div className="mt-5">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
              <span>Household Size</span>
              <span className="rounded-full bg-[#EDF4F0] px-2.5 py-0.5 font-mono text-[#0F3D2E]">
                {familySize} {familySize === 1 ? "person" : "people"}
              </span>
            </div>
            <input
              type="range"
              min={1}
              max={10}
              value={familySize}
              onChange={(e) => setFamilySize(Number(e.target.value))}
              className="mt-2.5 w-full accent-[#0F3D2E]"
            />
            <div className="mt-1 flex justify-between text-[10px] text-slate-400">
              <span>1</span>
              <span>4</span>
              <span>7</span>
              <span>10</span>
            </div>
          </div>

          <div className="mt-5 space-y-2.5 border-t border-[#EDF1EF] pt-4 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-600">At Cheapest Verified Markets</span>
              <span className="font-mono text-sm font-bold tabular-nums text-emerald-700">
                {formatPKR(basketStats.lowestTotal)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600">At Official DC Rates</span>
              <span className="font-mono text-sm font-semibold tabular-nums text-slate-800">
                {formatPKR(basketStats.dcTotal)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600">At Overpriced Retail Shops</span>
              <span className="font-mono text-sm font-semibold tabular-nums text-rose-700">
                {formatPKR(basketStats.highestTotal)}
              </span>
            </div>
          </div>

          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-800">
              <TrendingDown className="h-3.5 w-3.5" /> Potential Monthly Saving
            </div>
            <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-800">
              {formatPKR(basketStats.monthlySaving)}
            </div>
            <p className="mt-1 text-[11px] text-emerald-700/90">
              Approx.{" "}
              <strong className="font-mono tabular-nums">
                {formatPKR(basketStats.monthlySaving * 12)}
              </strong>{" "}
              saved per year by shopping at fair-price markets.
            </p>
          </div>

          <button
            onClick={() =>
              send(
                `Rs. ${basketStats.lowestTotal} mein ${familySize} logon ka monthly ration breakdown batao`
              )
            }
            className="mt-4 w-full rounded-xl bg-[#0F3D2E] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#14523E]"
          >
            Ask Bachat AI for Full Plan
          </button>
        </div>
      </aside>
    </div>
  );
}
