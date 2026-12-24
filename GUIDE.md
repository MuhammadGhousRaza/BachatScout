# BachatScout — Hackathon Master Guide

> **Event:** CodeStorm Hack Day Karachi (Saylani Mass IT × MLH × Google Cloud × Gemini × Antigravity × Devpost)  
> **Track:** Open Innovation  
> **Project:** **BachatScout** — Karachi Fair Price & Overcharge Radar

---

## 1. Kya Banaya Gaya Hai (4 Clean Screens)

1. **Explore (Essential Rate Board):** Daily 12 essential Karachi items ka comparison — **Official DC Rate**, **Lowest Verified Market**, **Highest Reported**, aur **Potential Saving (PKR)** ek clean fintech-style table mein. Kisi bhi item par click karo → sab shops cheapest-to-highest side drawer mein!
2. **Scan Bill (Gemini Vision Receipt Auditor):** Grocery bill ya mandi rate-board ki photo upload karo (ya **instant demo receipt** buttons click karo) → **Gemini Vision** har item parh kar overcharging detect karta hai, total extra paid Rs. nikalta hai, aur 1 click mein **sab prices live map par publish** kar deta hai.
3. **Markets Map (Live Karachi Price Radar):** Clean CartoDB light map jahan har shop **price pill pin (`Rs 105` green / `Rs 175` crimson)** ke saath dikhti hai — commodity, verdict, aur Karachi area ke hisaab se filterable.
4. **Budget AI + Monthly Ration Estimator:** Grounded **Bachat AI** assistant (Roman Urdu + English) + live household size slider jo cheapest verified markets vs overpriced retail shops ka monthly saving difference batata hai.
5. **Bonus Winning Hooks:**
   - **Live QR Demo** (`?add=1` — judges apne phone se rate daalein aur screen par live update dekhein!)
   - **Add Price** modal with **Roman Urdu / Voice (`ur-PK`)** smart parser
   - **1-Tap DC Commissioner Complaint** (English / Roman Urdu, Copy, Save `.TXT`, WhatsApp share)

---

## 2. Aap Ka Kaam (USER's Tasks)

- [ ] **Step 1 — Gemini API Key (1 min):** `https://aistudio.google.com/apikey` → **Create API key**
- [ ] **Step 2 — Supabase Project (2 min):** `https://supabase.com` → New Project (`bachat-scout`, Region: South Asia Mumbai)
- [ ] **Step 3 — Schema Run (1 min):** Supabase → **SQL Editor → New Query** → paste `supabase/schema.sql` → **Run**
- [ ] **Step 4 — Keys Paste (1 min):** `.env.local` open karke 3 keys fill karo:
  ```env
  NEXT_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co
  NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
  GEMINI_API_KEY=AIza...
  GEMINI_MODEL=gemini-2.5-flash
  ```
- [ ] **Step 5 — Demo Bill Ready:** Phone se kisi asli grocery bill ya mandi board ki photo click kar ke rakho (backup demo receipts app mein already built-in hain!).
- [ ] **Step 6 — Deploy on Vercel:** GitHub repo push → Vercel Import → wahi 3 env vars add karo → Deploy → phone par live URL & QR Demo test karo!
- [ ] **Step 7 — Devpost Submit (7:00 AM se pehle!):** Live URL, GitHub link, 4–5 clean screenshots, aur 1–2 min Loom/phone demo video.

---

## 3. Mera Kaam (AI's Tasks — Completed ✅)

- [x] `paani-alert` replaced with **`D:\SMIT CLASS\Assignment\bachat-scout`**
- [x] `supabase/schema.sql` (2 tables, RPC vote function, RLS, Realtime, Storage bucket, 12 official DC benchmarks, 24 Karachi seed price reports)
- [x] All 9 Next.js API routes (`health`, `rates`, `prices`, `prices/batch`, `prices/[id]/verify`, `scan-receipt`, `parse-price`, `assistant`, `complaint`)
- [x] Refined senior fintech UI (`Inter` + `JetBrains Mono` `tabular-nums`, crisp neutral palette, `lucide-react` icons, zero clutter)
- [x] Graceful **Preview Data** fallback (app bina keys ke bhi smooth chalega, aur keys dalte hi **Live Sync + Gemini Vision** on!)
- [x] `README.md` + 3-Minute Winning Pitch Script

---

## 4. 3-Minute Winning Pitch Flow

1. **0:00 – 0:25 (Hook):** *"Karachi mein ek hi area ke andar pyaaz Rs. 105 mein bhi bik raha hai aur Rs. 175 mein bhi. Aam ghar walon ko kabhi pata nahi chalta ke unhein kitna extra charge kiya ja raha hai. Is liye hum ne banaya **BachatScout**."*
2. **0:25 – 1:15 (Explore + Receipt Scan WOW):** Explore board dikhao → seedha **Scan Bill** tab par jao → bill upload (ya *Overcharged Bill* demo) → Gemini Vision item-by-item audit + exact Rs. overpaid nikal kar **Live Map** par publish karo!
3. **1:15 – 1:55 (Live QR Audience Demo):** Header mein **Live QR** kholo → phone se *"Gulshan mein tamatar 140 ka mila"* submit karo → **bina refresh** pin & toast live pop-up!
4. **1:55 – 2:35 (Markets Map + Budget AI):** Cheapest **Rs. 105** pin vs **Rs. 175** pin dikhao → **Complaint** button (WhatsApp/DC Karachi draft) → **Budget AI** mein slider hilao aur monthly Rs. saving dikhao.
5. **2:35 – 3:00 (Stack & Scale):** Next.js + React + Supabase Realtime + Google Gemini Vision + Vercel + Antigravity. Future: official DC rate auto-sync + neighborhood savings alerts.
