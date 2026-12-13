-- Separate Personal & Organization account types + Mandatory Phone OTP verification.
-- Target project: cfbidzevcwnybluvxjfi

-- ============================================================================
-- 1. EXTEND PUBLIC.PROFILES WITH IMMUTABLE ACCOUNT TYPE & PHONE VERIFICATION
-- ============================================================================

alter table public.profiles
  add column if not exists account_type text not null default 'personal'
    check (account_type in ('personal', 'organization')),
  add column if not exists account_type_locked boolean not null default false,
  add column if not exists phone_verified boolean not null default false,
  add column if not exists phone_verified_at timestamptz;

-- Backfill existing profiles: if org_name is set and not admin, mark as organization
update public.profiles
   set account_type = case
         when coalesce(trim(org_name), '') <> '' then 'organization'
         else 'personal'
       end,
       account_type_locked = true
 where account_type_locked = false;

-- Enforce unique verified phone numbers across all accounts
create unique index if not exists idx_profiles_verified_phone_unique
  on public.profiles (phone)
  where phone_verified = true and phone <> '';

-- ============================================================================
-- 2. SECURITY DEFINER HELPERS & HARDENED PROFILES RLS
-- ============================================================================

create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid() limit 1;
$$;

create or replace function public.current_user_account_type()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select account_type from public.profiles where id = auth.uid() limit 1;
$$;

create or replace function public.current_user_account_type_locked()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select account_type_locked from public.profiles where id = auth.uid() limit 1;
$$;

create or replace function public.current_user_phone_verified()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select phone_verified from public.profiles where id = auth.uid() limit 1;
$$;

revoke all on function public.current_user_role() from public, anon;
revoke all on function public.current_user_account_type() from public, anon;
revoke all on function public.current_user_account_type_locked() from public, anon;
revoke all on function public.current_user_phone_verified() from public, anon;
grant execute on function public.current_user_role() to authenticated, service_role;
grant execute on function public.current_user_account_type() to authenticated, service_role;
grant execute on function public.current_user_account_type_locked() to authenticated, service_role;
grant execute on function public.current_user_phone_verified() to authenticated, service_role;

-- Non-admin users cannot self-change role, account_type, account_type_locked, or phone_verified
drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own
  on public.profiles
  for update
  to authenticated
  using (id = (select auth.uid()))
  with check (
    id = (select auth.uid())
    and role = public.current_user_role()
    and account_type = public.current_user_account_type()
    and account_type_locked = public.current_user_account_type_locked()
    and phone_verified = public.current_user_phone_verified()
  );

-- ============================================================================
-- 3. UPDATE HANDLE_NEW_USER TRIGGER FOR ACCOUNT TYPE LOCKING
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
  v_raw_type text;
  v_account_type text;
  v_locked boolean;
begin
  v_email := coalesce(new.email, '');
  v_role := case
    when v_email ilike '%@nexbridge.tech' then 'admin'
    else 'customer'
  end;

  v_raw_type := lower(trim(coalesce(new.raw_user_meta_data->>'account_type', '')));
  if v_raw_type in ('personal', 'organization') then
    v_account_type := v_raw_type;
    v_locked := true;
  else
    -- Fresh OAuth signup without explicit metadata: lock during /verify-phone
    v_account_type := 'personal';
    v_locked := false;
  end if;

  insert into public.profiles (
    id, email, full_name, org_name, phone, role,
    account_type, account_type_locked, phone_verified
  )
  values (
    new.id,
    v_email,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''),
    coalesce(new.raw_user_meta_data->>'org_name', ''),
    coalesce(new.raw_user_meta_data->>'phone', ''),
    v_role,
    v_account_type,
    v_locked,
    false
  )
  on conflict (id) do nothing;

  insert into public.wallets (user_id, cash_balance)
  values (new.id, 0)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

-- ============================================================================
-- 4. SERVER-ONLY PHONE_OTPS TABLE (SERVICE_ROLE ONLY)
-- ============================================================================

create table if not exists public.phone_otps (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  phone text not null,
  code_hash text not null,
  attempts integer not null default 0,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_phone_otps_user_created
  on public.phone_otps (user_id, created_at desc);

alter table public.phone_otps enable row level security;
revoke all on public.phone_otps from public, anon, authenticated;
grant all on public.phone_otps to service_role;

notify pgrst, 'reload schema';
