# BachatScout — Karachi Fair Price & Overcharge Radar

> Built for **CodeStorm Hack Day Karachi** (Saylani Mass IT × MLH × Google Cloud × Gemini × Antigravity × Devpost)  
> **Track:** Open Innovation

**BachatScout** helps everyday Karachi households compare grocery prices against official Deputy Commissioner (DC) benchmarks, audit bills with **Gemini Vision** to detect overcharging, discover the cheapest nearby markets on a live map, and plan monthly ration budgets.

---

## Features

- **Essential Rate Board (`Explore`)** — Side-by-side comparison of 12 daily Karachi staples (Onion, Tomato, Potato, Atta, Sugar, Cooking Oil, Basmati Rice, Dal Chana, Milk, Eggs, Chicken, Banana) with sortable columns, `tabular-nums` PKR formatting, **Area Overcharge Scorecard**, GPS `"km away"` distance badges, fair-deal WhatsApp sharing, and clickable market comparison drawer.
- **AI Receipt Auditor (`Scan Bill`)** — Upload any grocery bill or market rate board (English, Urdu, or handwritten); **Google Gemini Vision** extracts items, checks unit prices against DC benchmarks, lets you **edit quantities/prices before publishing**, calculates total overpaid PKR, publishes prices straight to the live map, and drafts a **full-bill multi-item DC complaint**. Includes one-click sample demo bills.
- **Live Markets Map (`Markets Map`)** — Clean Leaflet map (OpenStreetMap) with color-coded price-pill pins (`Fair`, `Above Rate`, `Overcharged`), commodity/area filters, **"Sort Near Me" GPS sorting**, and Google Maps directions.
- **Budget AI & Ration Estimator (`Budget AI`)** — Grounded advisor answering in Roman Urdu or English strictly from live market data, paired with an interactive household-size monthly ration estimator.
- **Roman Urdu / Voice Price Entry & Live QR Demo** — Add live rates manually, by speaking (`ur-PK`), or via QR scan (`?add=1`) with **Supabase Realtime** cross-device sync.
- **1-Tap DC Price Control Complaint** — Generates evidence-backed English or Roman Urdu complaints with GPS links ready for Copy, `.TXT`, or WhatsApp.

---

## Tech Stack

- **Frontend & Backend:** Next.js (App Router, React 19, TypeScript)
- **Styling:** Tailwind CSS v4 + Lucide Icons + Inter / JetBrains Mono
- **Maps:** Leaflet + OpenStreetMap
- **Database, Storage & Realtime:** Supabase (PostgreSQL)
- **AI:** Google Gemini API (`@google/genai`, configurable via `GEMINI_MODEL`, default `gemini-3.5-flash-lite`)
- **Deployment:** Vercel

---

## Quick Start

1. Install dependencies:
   ```bash
   npm install
   ```
2. Add keys in `.env.local` *(app also runs smoothly in Preview Data mode before keys are added)*:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
   GEMINI_API_KEY=your_gemini_api_key
   GEMINI_MODEL=gemini-3.5-flash-lite
   ```
3. Run `supabase/schema.sql` in **Supabase Dashboard → SQL Editor**.
4. Start locally:
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000`.
