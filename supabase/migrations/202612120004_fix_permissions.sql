-- Fix Postgres table/function grants, backfill missing profiles & wallets for
-- existing auth.users, and reload PostgREST schema cache.
-- Target project: cfbidzevcwnybluvxjfi

-- ============================================================================
-- 1. LEAST-PRIVILEGE TABLE & FUNCTION GRANTS
-- ============================================================================

grant usage on schema public to authenticated, service_role;

-- Strip stray default/excess privileges (e.g. TRUNCATE/REFERENCES/TRIGGER) from
-- public, anon, and authenticated before granting exact least-privilege access.
revoke all on all tables in schema public from public, anon, authenticated;

-- Authenticated role grants (RLS enforces row ownership & admin checks)
grant select, update on public.profiles to authenticated;
grant select on public.wallets, public.wallet_ledger to authenticated;
grant select, update on public.reseller_settings to authenticated;
grant select, update on public.smm_orders, public.smm_refills, public.sms_orders, public.email_orders to authenticated;
grant select, insert, update, delete on public.sms_messages to authenticated;
grant select, insert, update on public.api_keys to authenticated;

-- Service role grants (Edge Functions)
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;

-- Function execute grants
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated, service_role;

revoke all on function public.wallet_topup(numeric, text) from public, anon;
grant execute on function public.wallet_topup(numeric, text) to authenticated;

revoke all on function public.wallet_debit(uuid, numeric, text, text, text) from public, anon, authenticated;
grant execute on function public.wallet_debit(uuid, numeric, text, text, text) to service_role;

revoke all on function public.wallet_credit(uuid, numeric, text, text, text) from public, anon, authenticated;
grant execute on function public.wallet_credit(uuid, numeric, text, text, text) to service_role;

-- ============================================================================
-- 2. ENSURE SIGNUP TRIGGER HANDLES OAUTH METADATA & BACKFILL EXISTING USERS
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
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''),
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
  for each row execute function public.handle_new_user();

-- Safely backfill any auth.users created before the trigger existed
insert into public.profiles (id, email, full_name, org_name, phone, role)
select
  u.id,
  coalesce(u.email, ''),
  coalesce(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name', ''),
  coalesce(u.raw_user_meta_data->>'org_name', ''),
  coalesce(u.raw_user_meta_data->>'phone', ''),
  case
    when coalesce(u.email, '') ilike '%@nexbridge.tech' then 'admin'
    else 'customer'
  end
from auth.users u
left join public.profiles p on p.id = u.id
where p.id is null
on conflict (id) do nothing;

insert into public.wallets (user_id, cash_balance)
select p.id, 0
from public.profiles p
left join public.wallets w on w.user_id = p.id
where w.user_id is null
on conflict (user_id) do nothing;

-- ============================================================================
-- 3. RELOAD POSTGREST SCHEMA CACHE
-- ============================================================================

notify pgrst, 'reload schema';
