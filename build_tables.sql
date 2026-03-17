-- ── DAILY CHECKS ─────────────────────────────────────────────
create table if not exists daily_checks (
  id uuid default gen_random_uuid() primary key,
  device_id text not null,
  check_date date not null,
  checks jsonb not null default '{}',
  updated_at timestamptz default now(),
  unique(device_id, check_date)
);

-- ── WEIGHT LOG ────────────────────────────────────────────────
create table if not exists weight_log (
  id uuid default gen_random_uuid() primary key,
  device_id text not null,
  log_date date not null,
  weight_lbs numeric(5,1) not null,
  updated_at timestamptz default now(),
  unique(device_id, log_date)
);

-- ── GRATITUDE ENTRIES ─────────────────────────────────────────
create table if not exists gratitude_entries (
  id uuid default gen_random_uuid() primary key,
  device_id text not null,
  entry_date date not null,
  items jsonb not null default '[]',
  intention text,
  updated_at timestamptz default now(),
  unique(device_id, entry_date)
);

-- ── MILESTONES ────────────────────────────────────────────────
create table if not exists milestones (
  id uuid default gen_random_uuid() primary key,
  device_id text not null,
  milestone_key text not null,
  completed boolean default false,
  updated_at timestamptz default now(),
  unique(device_id, milestone_key)
);

-- ── PREP CHECKS ───────────────────────────────────────────────
create table if not exists prep_checks (
  id uuid default gen_random_uuid() primary key,
  device_id text not null,
  session text not null,
  checks jsonb not null default '{}',
  updated_at timestamptz default now(),
  unique(device_id, session)
);

-- ── PREFERENCES ───────────────────────────────────────────────
create table if not exists preferences (
  id uuid default gen_random_uuid() primary key,
  device_id text not null,
  pref_key text not null,
  pref_value text,
  updated_at timestamptz default now(),
  unique(device_id, pref_key)
);

-- ── SHOP PANTRY ───────────────────────────────────────────────
create table if not exists shop_pantry (
  id uuid default gen_random_uuid() primary key,
  device_id text not null,
  item_key text not null,
  stocked boolean default false,
  updated_at timestamptz default now(),
  unique(device_id, item_key)
);

-- ── ENABLE ROW LEVEL SECURITY ─────────────────────────────────
alter table daily_checks enable row level security;
alter table weight_log enable row level security;
alter table gratitude_entries enable row level security;
alter table milestones enable row level security;
alter table prep_checks enable row level security;
alter table preferences enable row level security;
alter table shop_pantry enable row level security;

-- ── RLS POLICIES (allow anon access by device_id) ─────────────
create policy "anon read own" on daily_checks for select using (true);
create policy "anon write own" on daily_checks for insert with check (true);
create policy "anon update own" on daily_checks for update using (true);

create policy "anon read own" on weight_log for select using (true);
create policy "anon write own" on weight_log for insert with check (true);
create policy "anon update own" on weight_log for update using (true);
create policy "anon delete own" on weight_log for delete using (true);

create policy "anon read own" on gratitude_entries for select using (true);
create policy "anon write own" on gratitude_entries for insert with check (true);
create policy "anon update own" on gratitude_entries for update using (true);

create policy "anon read own" on milestones for select using (true);
create policy "anon write own" on milestones for insert with check (true);
create policy "anon update own" on milestones for update using (true);

create policy "anon read own" on prep_checks for select using (true);
create policy "anon write own" on prep_checks for insert with check (true);
create policy "anon update own" on prep_checks for update using (true);

create policy "anon read own" on preferences for select using (true);
create policy "anon write own" on preferences for insert with check (true);
create policy "anon update own" on preferences for update using (true);

create policy "anon read own" on shop_pantry for select using (true);
create policy "anon write own" on shop_pantry for insert with check (true);
create policy "anon update own" on shop_pantry for update using (true);