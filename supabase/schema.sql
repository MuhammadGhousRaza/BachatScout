-- ==================================================================
-- BachatScout — Karachi Fair Price & Overcharging Radar
-- Run this entire script in: Supabase Dashboard -> SQL Editor
-- ==================================================================

create extension if not exists "pgcrypto";

-- 1. Official DC Karachi Reference Benchmarks
create table if not exists public.official_rates (
  id uuid primary key default gen_random_uuid(),
  item_key text unique not null,
  item_name text not null,
  urdu_name text not null,
  category text not null check (category in ('vegetables', 'fruits', 'staples', 'dairy_protein')),
  unit text not null,
  official_price integer not null check (official_price > 0),
  updated_at timestamptz not null default now()
);

-- 2. Live Crowdsourced Price Reports
create table if not exists public.price_reports (
  id uuid primary key default gen_random_uuid(),
  item_key text not null,
  item_name text not null,
  urdu_name text,
  category text not null check (category in ('vegetables', 'fruits', 'staples', 'dairy_protein', 'other')),
  price integer not null check (price > 0),
  unit text not null default 'kg',
  official_price integer not null check (official_price > 0),
  variance_pct integer not null default 0,
  verdict text not null check (verdict in ('fair', 'high', 'overcharged')),
  shop_name text not null,
  area text not null,
  lat double precision not null,
  lng double precision not null,
  image_url text,
  notes text,
  reporter_name text not null default 'Karachi Shopper',
  verified_count integer not null default 1,
  flag_count integer not null default 0,
  source text not null default 'web',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_price_reports_item_key on public.price_reports(item_key);
create index if not exists idx_price_reports_area on public.price_reports(area);
create index if not exists idx_price_reports_verdict on public.price_reports(verdict);
create index if not exists idx_price_reports_created_at on public.price_reports(created_at desc);

-- 3. Atomic vote function (Confirm price is accurate / Flag outdated)
create or replace function public.increment_price_vote(
  target_id uuid,
  vote_kind text
)
returns public.price_reports
language plpgsql
security definer
as $$
declare
  updated_row public.price_reports;
begin
  if vote_kind = 'confirm' then
    update public.price_reports
    set verified_count = verified_count + 1,
        updated_at = now()
    where id = target_id
    returning * into updated_row;
  elsif vote_kind = 'outdated' then
    update public.price_reports
    set flag_count = flag_count + 1,
        updated_at = now()
    where id = target_id
    returning * into updated_row;
  else
    raise exception 'Invalid vote_kind: %', vote_kind;
  end if;
  return updated_row;
end;
$$;

-- 4. Explicit Schema/Table Grants + Row Level Security (Open public access for hackathon demo)
grant usage on schema public to anon, authenticated;
grant select on table public.official_rates to anon, authenticated;
grant select, insert, update on table public.price_reports to anon, authenticated;
grant execute on function public.increment_price_vote(uuid, text) to anon, authenticated;

alter table public.official_rates enable row level security;
alter table public.price_reports enable row level security;

drop policy if exists "Public read official rates" on public.official_rates;
create policy "Public read official rates"
  on public.official_rates for select using (true);

drop policy if exists "Public read price reports" on public.price_reports;
create policy "Public read price reports"
  on public.price_reports for select using (true);

drop policy if exists "Public insert price reports" on public.price_reports;
create policy "Public insert price reports"
  on public.price_reports for insert with check (true);

drop policy if exists "Public update price reports" on public.price_reports;
create policy "Public update price reports"
  on public.price_reports for update using (true) with check (true);

-- 5. Enable Supabase Realtime
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'price_reports'
  ) then
    alter publication supabase_realtime add table public.price_reports;
  end if;
end $$;

-- 6. Public Storage Bucket for Receipt Photos
insert into storage.buckets (id, name, public)
values ('price-receipts', 'price-receipts', true)
on conflict (id) do update set public = true;

drop policy if exists "Public read price receipts" on storage.objects;
create policy "Public read price receipts"
  on storage.objects for select using (bucket_id = 'price-receipts');

drop policy if exists "Public upload price receipts" on storage.objects;
create policy "Public upload price receipts"
  on storage.objects for insert with check (bucket_id = 'price-receipts');

-- 7. Seed Official DC Karachi Reference Rates (PKR)
insert into public.official_rates (item_key, item_name, urdu_name, category, unit, official_price)
values
  ('onion', 'Onion', 'Pyaaz', 'vegetables', 'kg', 120),
  ('tomato', 'Tomato', 'Tamatar', 'vegetables', 'kg', 100),
  ('potato', 'Potato', 'Aloo', 'vegetables', 'kg', 80),
  ('flour', 'Chakki Flour', 'Atta', 'staples', 'kg', 115),
  ('sugar', 'Sugar', 'Cheeni', 'staples', 'kg', 145),
  ('cooking_oil', 'Cooking Oil', 'Tail', 'staples', 'L', 520),
  ('rice', 'Basmati Rice', 'Chawal', 'staples', 'kg', 290),
  ('dal_chana', 'Chana Lentil', 'Dal Chana', 'staples', 'kg', 260),
  ('milk', 'Fresh Milk', 'Doodh', 'dairy_protein', 'L', 220),
  ('eggs', 'Farm Eggs', 'Anday', 'dairy_protein', 'dozen', 310),
  ('chicken', 'Live Chicken', 'Murghi', 'dairy_protein', 'kg', 440),
  ('banana', 'Banana', 'Kela', 'fruits', 'dozen', 160)
on conflict (item_key) do nothing;

-- 8. Seed Realistic Karachi Market Reports (runs safely once)
insert into public.price_reports (
  item_key, item_name, urdu_name, category, price, unit, official_price,
  variance_pct, verdict, shop_name, area, lat, lng, notes, reporter_name, verified_count
)
select * from (values
  ('onion', 'Onion', 'Pyaaz', 'vegetables', 105, 'kg', 120, -13, 'fair', 'New Sabzi Mandi Stall #14', 'Gulshan-e-Iqbal', 24.9482, 67.1145, 'Fresh batch available in morning wholesale', 'Usman A.', 18),
  ('onion', 'Onion', 'Pyaaz', 'vegetables', 118, 'kg', 120, -2, 'fair', 'Empress Market Gate 2', 'Saddar', 24.8622, 67.0281, 'Standard DC rate followed', 'Ayesha K.', 11),
  ('onion', 'Onion', 'Pyaaz', 'vegetables', 175, 'kg', 120, 46, 'overcharged', 'Block 5 Corner Sabzi Shop', 'Clifton', 24.8124, 67.0321, 'No official rate list displayed', 'Hamza R.', 9),

  ('tomato', 'Tomato', 'Tamatar', 'vegetables', 90, 'kg', 100, -10, 'fair', 'Korangi No. 4 Bachat Bazaar', 'Korangi', 24.8351, 67.1312, 'Fresh red tomatoes, good stock', 'Bilal S.', 14),
  ('tomato', 'Tomato', 'Tamatar', 'vegetables', 120, 'kg', 100, 20, 'high', 'Char Minar Vegetable Cart', 'Bahadurabad', 24.8825, 67.0681, 'Slightly higher than DC rate', 'Sana M.', 6),
  ('tomato', 'Tomato', 'Tamatar', 'vegetables', 160, 'kg', 100, 60, 'overcharged', 'Khayaban-e-Seher Mart', 'DHA', 24.8012, 67.0548, 'Charged Rs. 60/kg above benchmark', 'Nadia Z.', 12),

  ('potato', 'Potato', 'Aloo', 'vegetables', 70, 'kg', 80, -13, 'fair', 'Nazimabad No. 7 Mandi', 'Nazimabad', 24.9221, 67.0352, 'Best morning rate in Central', 'Rehan Q.', 15),
  ('potato', 'Potato', 'Aloo', 'vegetables', 110, 'kg', 80, 38, 'overcharged', 'Block 10 Main Road Shop', 'Gulshan-e-Iqbal', 24.9196, 67.0938, 'Refused to show rate chart', 'Tariq M.', 7),

  ('flour', 'Chakki Flour', 'Atta', 'staples', 110, 'kg', 115, -4, 'fair', 'Utility Store — Bahadurabad', 'Bahadurabad', 24.8808, 67.0652, 'Verified government counter', 'Imran D.', 22),
  ('flour', 'Chakki Flour', 'Atta', 'staples', 128, 'kg', 115, 11, 'high', 'Tariq Road Grocery Hub', 'PECHS', 24.8719, 67.0589, 'Branded chakki pack markup', 'Zainab F.', 5),
  ('flour', 'Chakki Flour', 'Atta', 'staples', 145, 'kg', 115, 26, 'overcharged', 'Local Corner Store Sector 33', 'Korangi', 24.8321, 67.1365, 'Rs. 30/kg extra charged on loose atta', 'Faisal H.', 10),

  ('sugar', 'Sugar', 'Cheeni', 'staples', 140, 'kg', 145, -3, 'fair', 'Al-Falah Welfare Grocery', 'Lyari', 24.8691, 66.9968, 'Clean stock, honest weighing', 'Salman P.', 16),
  ('sugar', 'Sugar', 'Cheeni', 'staples', 175, 'kg', 145, 21, 'overcharged', 'Jauhar Block 15 Super Store', 'Gulistan-e-Jauhar', 24.9132, 67.1304, 'Charging Rs. 30 over benchmark', 'Kamran L.', 13),

  ('cooking_oil', 'Cooking Oil', 'Tail', 'staples', 495, 'L', 520, -5, 'fair', 'Imtiaz Express — Malir', 'Malir', 24.8935, 67.1964, 'Pouch promo valid this week', 'Hina T.', 19),
  ('cooking_oil', 'Cooking Oil', 'Tail', 'staples', 585, 'L', 520, 13, 'high', 'Hyderi Block E General Store', 'North Nazimabad', 24.9412, 67.0439, 'Older MRP sticker overwritten', 'Ali R.', 8),

  ('rice', 'Basmati Rice', 'Chawal', 'staples', 270, 'kg', 290, -7, 'fair', 'Jodia Bazaar Wholesale Outlet', 'Saddar', 24.8554, 67.0018, 'Direct wholesale pricing', 'Farhan K.', 21),
  ('rice', 'Basmati Rice', 'Chawal', 'staples', 350, 'kg', 290, 21, 'overcharged', 'Shahrah-e-Faisal Mini Mart', 'Shahrah-e-Faisal', 24.8645, 67.0649, 'High convenience-store markup', 'Danish A.', 6),

  ('dal_chana', 'Chana Lentil', 'Dal Chana', 'staples', 245, 'kg', 260, -6, 'fair', 'Water Pump Market Stall', 'Federal B Area', 24.9351, 67.0719, 'Good clean grain quality', 'Saad W.', 12),

  ('milk', 'Fresh Milk', 'Doodh', 'dairy_protein', 210, 'L', 220, -5, 'fair', 'Lyari Dairy Point', 'Lyari', 24.8712, 66.9985, 'Following official dairy rate', 'Areeba N.', 9),
  ('milk', 'Fresh Milk', 'Doodh', 'dairy_protein', 260, 'L', 220, 18, 'high', 'PECHS Block 6 Milk Shop', 'PECHS', 24.8689, 67.0711, 'Selling above DC ceiling price', 'Waqar B.', 14),

  ('eggs', 'Farm Eggs', 'Anday', 'dairy_protein', 295, 'dozen', 310, -5, 'fair', 'Sakhi Hasan Wholesale Depot', 'North Nazimabad', 24.9562, 67.0588, 'Crate rate slightly lower', 'Raza J.', 11),
  ('eggs', 'Farm Eggs', 'Anday', 'dairy_protein', 380, 'dozen', 310, 23, 'overcharged', 'DHA Phase 5 Bakery Mart', 'DHA', 24.7988, 67.0522, 'Rs. 70/dozen above city rate', 'Maham S.', 9),

  ('chicken', 'Live Chicken', 'Murghi', 'dairy_protein', 425, 'kg', 440, -3, 'fair', 'Malir Halt Poultry Market', 'Malir', 24.8902, 67.1995, 'Official board displayed clearly', 'Owais H.', 13),
  ('banana', 'Banana', 'Kela', 'fruits', 140, 'dozen', 160, -13, 'fair', 'Empress Market Fruit Lane', 'Saddar', 24.8615, 67.0294, 'Sweet local Sindh variety', 'Komal R.', 10)
) as v(
  item_key, item_name, urdu_name, category, price, unit, official_price,
  variance_pct, verdict, shop_name, area, lat, lng, notes, reporter_name, verified_count
)
where not exists (select 1 from public.price_reports limit 1);
