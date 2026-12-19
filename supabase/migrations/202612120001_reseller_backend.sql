-- NexBridge Connect: Reseller Backend Schema, RLS Policies, Triggers & Atomic Wallet RPCs
-- Idempotent migration for Supabase project: cfbidzevcwnybluvxjfi

create extension if not exists pgcrypto;

-- ============================================================================
-- 1. TABLES
-- ============================================================================

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null default '',
  org_name text not null default '',
  phone text not null default '',
  role text not null default 'customer' check (role in ('customer', 'admin')),
  created_at timestamptz not null default now()
);

create table if not exists public.wallets (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  cash_balance numeric(12,2) not null default 0 check (cash_balance >= 0),
  updated_at timestamptz not null default now()
);

create table if not exists public.wallet_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null check (type in ('debit', 'credit')),
  amount numeric(12,2) not null check (amount > 0),
  memo text not null default '',
  balance_after numeric(12,2) not null,
  ref_type text,
  ref_id text,
  created_at timestamptz not null default now()
);

create table if not exists public.reseller_settings (
  id integer primary key default 1 check (id = 1),
  base_url text not null default 'https://smmlockedin.com/api/v2',
  global_markup numeric(6,2) not null default 25 check (global_markup >= 0),
  category_overrides jsonb not null default '{}'::jsonb,
  disabled_services jsonb not null default '[]'::jsonb,
  auto_sync boolean not null default true,
  sync_every_mins integer not null default 60 check (sync_every_mins > 0),
  low_balance_threshold numeric(12,2) not null default 500 check (low_balance_threshold >= 0),
  key_hint text not null default '',
  updated_at timestamptz not null default now()
);

insert into public.reseller_settings (id)
values (1)
on conflict (id) do nothing;

create table if not exists public.smm_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  upstream_order_id text not null,
  service_id integer not null,
  service_name text not null default '',
  category text not null default '',
  service_type text not null default 'Default',
  link text not null default '',
  quantity integer not null default 1 check (quantity > 0),
  runs integer not null default 1 check (runs > 0),
  cost numeric(12,4) not null default 0 check (cost >= 0),
  sell numeric(12,2) not null default 0 check (sell >= 0),
  markup_pct numeric(6,2) not null default 25,
  status text not null default 'Pending',
  start_count integer not null default 0,
  remains integer not null default 0,
  refunded_amount numeric(12,2) not null default 0 check (refunded_amount >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.smm_refills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  upstream_refill_id text not null,
  upstream_order_id text not null,
  status text not null default 'Pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.sms_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  upstream_id text not null,
  service text not null,
  service_name text not null default '',
  country text not null,
  country_name text not null default '',
  number text not null default '',
  cost numeric(12,4) not null default 0 check (cost >= 0),
  sell numeric(12,2) not null default 0 check (sell >= 0),
  markup_pct numeric(6,2) not null default 25,
  auto_retry boolean not null default false,
  status text not null default 'waiting',
  code text,
  sms text,
  retry_id text,
  parent_id text,
  attempt integer not null default 1 check (attempt >= 1),
  refunded_amount numeric(12,2) not null default 0 check (refunded_amount >= 0),
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.email_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  upstream_id text not null,
  site text not null,
  domain text not null,
  email text not null default '',
  cost numeric(12,4) not null default 0 check (cost >= 0),
  sell numeric(12,2) not null default 0 check (sell >= 0),
  markup_pct numeric(6,2) not null default 25,
  status text not null default 'waiting',
  code text,
  message text,
  refunded_amount numeric(12,2) not null default 0 check (refunded_amount >= 0),
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.api_keys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null default 'Default Key',
  prefix text not null default 'nxb_live_',
  key_hash text not null unique,
  masked text not null,
  status text not null default 'active' check (status in ('active', 'revoked')),
  scope text not null default 'reseller:all',
  last_used_at timestamptz,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- 2. INDEXES
-- ============================================================================

create index if not exists idx_wallet_ledger_user_created
  on public.wallet_ledger (user_id, created_at desc);

create unique index if not exists idx_wallet_ledger_refund_idempotent
  on public.wallet_ledger (user_id, ref_type, ref_id)
  where ref_type like 'refund_%' and ref_id is not null;

create index if not exists idx_smm_orders_user_created
  on public.smm_orders (user_id, created_at desc);

create index if not exists idx_smm_orders_user_upstream
  on public.smm_orders (user_id, upstream_order_id);

create index if not exists idx_smm_orders_created
  on public.smm_orders (created_at desc);

create index if not exists idx_smm_refills_user_created
  on public.smm_refills (user_id, created_at desc);

create index if not exists idx_smm_refills_user_upstream
  on public.smm_refills (user_id, upstream_refill_id);

create index if not exists idx_sms_orders_user_created
  on public.sms_orders (user_id, created_at desc);

create index if not exists idx_sms_orders_user_upstream
  on public.sms_orders (user_id, upstream_id);

create index if not exists idx_sms_orders_created
  on public.sms_orders (created_at desc);

create index if not exists idx_email_orders_user_created
  on public.email_orders (user_id, created_at desc);

create index if not exists idx_email_orders_user_upstream
  on public.email_orders (user_id, upstream_id);

create index if not exists idx_email_orders_created
  on public.email_orders (created_at desc);

create index if not exists idx_api_keys_user_created
  on public.api_keys (user_id, created_at desc);

-- ============================================================================
-- 3. AUTH USER PROVISIONING TRIGGER
-- ============================================================================

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text;
  v_role text;
begin
  v_email := coalesce(new.email, '');
  v_role := case
    when v_email ilike '%@nexbridge.tech' then 'admin'
    else 'customer'
  end;

  insert into public.profiles (id, email, full_name, org_name, phone, role)
  values (
    new.id,
    v_email,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    coalesce(new.raw_user_meta_data->>'org_name', ''),
    coalesce(new.raw_user_meta_data->>'phone', ''),
    v_role
  )
  on conflict (id) do nothing;

  insert into public.wallets (user_id, cash_balance)
  values (new.id, 0)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

-- ============================================================================
-- 4. SECURITY DEFINER HELPERS & ATOMIC WALLET RPCS
-- ============================================================================

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated, service_role;

create or replace function public.wallet_debit(
  p_user_id uuid,
  p_amount numeric,
  p_memo text,
  p_ref_type text default null,
  p_ref_id text default null
)
returns numeric
language plpgsql
security definer
set search_path = public
as $$
declare
  v_amount numeric(12,2);
  v_balance numeric(12,2);
  v_next numeric(12,2);
begin
  v_amount := round(p_amount, 2);
  if v_amount is null or v_amount <= 0 then
    raise exception 'INVALID_AMOUNT';
  end if;

  select cash_balance
    into v_balance
    from public.wallets
   where user_id = p_user_id
     for update;

  if not found then
    raise exception 'WALLET_NOT_FOUND';
  end if;

  if v_balance < v_amount then
    raise exception 'INSUFFICIENT_BALANCE';
  end if;

  v_next := round(v_balance - v_amount, 2);

  update public.wallets
     set cash_balance = v_next,
         updated_at = now()
   where user_id = p_user_id;

  insert into public.wallet_ledger (
    user_id, type, amount, memo, balance_after, ref_type, ref_id
  )
  values (
    p_user_id,
    'debit',
    v_amount,
    coalesce(nullif(trim(p_memo), ''), 'Debit'),
    v_next,
    p_ref_type,
    p_ref_id
  );

  return v_next;
end;
$$;

revoke all on function public.wallet_debit(uuid, numeric, text, text, text) from public, anon, authenticated;
grant execute on function public.wallet_debit(uuid, numeric, text, text, text) to service_role;

create or replace function public.wallet_credit(
  p_user_id uuid,
  p_amount numeric,
  p_memo text,
  p_ref_type text default null,
  p_ref_id text default null
)
returns numeric
language plpgsql
security definer
set search_path = public
as $$
declare
  v_amount numeric(12,2);
  v_balance numeric(12,2);
  v_next numeric(12,2);
begin
  v_amount := round(p_amount, 2);
  if v_amount is null or v_amount <= 0 then
    raise exception 'INVALID_AMOUNT';
  end if;

  select cash_balance
    into v_balance
    from public.wallets
   where user_id = p_user_id
     for update;

  if not found then
    raise exception 'WALLET_NOT_FOUND';
  end if;

  if p_ref_type is not null and p_ref_type like 'refund_%' and p_ref_id is not null then
    if exists (
      select 1
      from public.wallet_ledger
      where user_id = p_user_id
        and ref_type = p_ref_type
        and ref_id = p_ref_id
    ) then
      return v_balance;
    end if;
  end if;

  v_next := round(v_balance + v_amount, 2);

  update public.wallets
     set cash_balance = v_next,
         updated_at = now()
   where user_id = p_user_id;

  insert into public.wallet_ledger (
    user_id, type, amount, memo, balance_after, ref_type, ref_id
  )
  values (
    p_user_id,
    'credit',
    v_amount,
    coalesce(nullif(trim(p_memo), ''), 'Credit'),
    v_next,
    p_ref_type,
    p_ref_id
  );

  return v_next;
end;
$$;

revoke all on function public.wallet_credit(uuid, numeric, text, text, text) from public, anon, authenticated;
grant execute on function public.wallet_credit(uuid, numeric, text, text, text) to service_role;

create or replace function public.wallet_topup(
  p_amount numeric,
  p_method text default 'Mobile Money'
)
returns numeric
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid;
  v_amount numeric(12,2);
  v_method text;
begin
  v_uid := auth.uid();
  if v_uid is null then
    raise exception 'UNAUTHENTICATED';
  end if;

  v_amount := round(p_amount, 2);
  if v_amount is null or v_amount < 10 or v_amount > 20000 then
    raise exception 'INVALID_TOPUP_AMOUNT';
  end if;

  v_method := coalesce(nullif(trim(p_method), ''), 'Mobile Money');

  return public.wallet_credit(
    v_uid,
    v_amount,
    'Cash top-up · ' || v_method,
    'topup',
    null
  );
end;
$$;

revoke all on function public.wallet_topup(numeric, text) from public, anon;
grant execute on function public.wallet_topup(numeric, text) to authenticated;

-- ============================================================================
-- 5. ROW LEVEL SECURITY (RLS)
-- ============================================================================

alter table public.profiles enable row level security;
alter table public.wallets enable row level security;
alter table public.wallet_ledger enable row level security;
alter table public.reseller_settings enable row level security;
alter table public.smm_orders enable row level security;
alter table public.smm_refills enable row level security;
alter table public.sms_orders enable row level security;
alter table public.email_orders enable row level security;
alter table public.api_keys enable row level security;

-- profiles
drop policy if exists profiles_select_own_or_admin on public.profiles;
create policy profiles_select_own_or_admin
  on public.profiles
  for select
  to authenticated
  using (id = (select auth.uid()) or public.is_admin());

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own
  on public.profiles
  for update
  to authenticated
  using (id = (select auth.uid()))
  with check (
    id = (select auth.uid())
    and role = (select p.role from public.profiles p where p.id = (select auth.uid()))
  );

drop policy if exists profiles_update_admin on public.profiles;
create policy profiles_update_admin
  on public.profiles
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- wallets (read-only for clients; mutations via RPC / service_role only)
drop policy if exists wallets_select_own_or_admin on public.wallets;
create policy wallets_select_own_or_admin
  on public.wallets
  for select
  to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());

-- wallet_ledger (read-only for clients; mutations via RPC / service_role only)
drop policy if exists wallet_ledger_select_own_or_admin on public.wallet_ledger;
create policy wallet_ledger_select_own_or_admin
  on public.wallet_ledger
  for select
  to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());

-- reseller_settings (readable by authenticated users; writable by admins only)
drop policy if exists reseller_settings_select_authenticated on public.reseller_settings;
create policy reseller_settings_select_authenticated
  on public.reseller_settings
  for select
  to authenticated
  using (true);

drop policy if exists reseller_settings_update_admin on public.reseller_settings;
create policy reseller_settings_update_admin
  on public.reseller_settings
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- smm_orders
drop policy if exists smm_orders_select_own_or_admin on public.smm_orders;
create policy smm_orders_select_own_or_admin
  on public.smm_orders
  for select
  to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());

drop policy if exists smm_orders_update_admin on public.smm_orders;
create policy smm_orders_update_admin
  on public.smm_orders
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- smm_refills
drop policy if exists smm_refills_select_own_or_admin on public.smm_refills;
create policy smm_refills_select_own_or_admin
  on public.smm_refills
  for select
  to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());

drop policy if exists smm_refills_update_admin on public.smm_refills;
create policy smm_refills_update_admin
  on public.smm_refills
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- sms_orders
drop policy if exists sms_orders_select_own_or_admin on public.sms_orders;
create policy sms_orders_select_own_or_admin
  on public.sms_orders
  for select
  to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());

drop policy if exists sms_orders_update_admin on public.sms_orders;
create policy sms_orders_update_admin
  on public.sms_orders
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- email_orders
drop policy if exists email_orders_select_own_or_admin on public.email_orders;
create policy email_orders_select_own_or_admin
  on public.email_orders
  for select
  to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());

drop policy if exists email_orders_update_admin on public.email_orders;
create policy email_orders_update_admin
  on public.email_orders
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- api_keys
drop policy if exists api_keys_select_own_or_admin on public.api_keys;
create policy api_keys_select_own_or_admin
  on public.api_keys
  for select
  to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());

drop policy if exists api_keys_insert_own on public.api_keys;
create policy api_keys_insert_own
  on public.api_keys
  for insert
  to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists api_keys_update_own_or_admin on public.api_keys;
create policy api_keys_update_own_or_admin
  on public.api_keys
  for update
  to authenticated
  using (user_id = (select auth.uid()) or public.is_admin())
  with check (user_id = (select auth.uid()) or public.is_admin());
