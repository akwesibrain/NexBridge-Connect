-- NexBridge Connect: Pro Admin System Control Plane, Account Suspension,
-- Postgres-backed Sender ID Moderation, and Audited Admin RPCs.
-- Target project: cfbidzevcwnybluvxjfi

-- ============================================================================
-- 1. EXTEND RESELLER_SETTINGS WITH JSONB SYSTEM_CONFIG
-- ============================================================================

alter table public.reseller_settings
  add column if not exists system_config jsonb not null default '{}'::jsonb;

-- Ensure row id = 1 has structured default keys without overwriting existing overrides
update public.reseller_settings
   set system_config = jsonb_build_object(
     'branding', jsonb_build_object(
       'brand_name', 'NexBridge Connect',
       'support_email', 'support@nexbridge.tech',
       'support_whatsapp', '233000000000'
     ),
     'maintenance', jsonb_build_object(
       'enabled', false,
       'title', 'Scheduled platform maintenance',
       'message', 'NexBridge Connect is undergoing a brief upgrade. Your wallet balance and pending orders are safe — please check back shortly.'
     ),
     'announcement', jsonb_build_object(
       'enabled', false,
       'tone', 'info',
       'message', '',
       'cta_label', '',
       'cta_url', '',
       'audience', 'all'
     ),
     'modules', jsonb_build_object(
       'digital_store', true,
       'smm_growth', true,
       'refills', true,
       'sms_numbers', true,
       'email_codes', true,
       'quick_sms', true,
       'bulk_sms', true,
       'rewards', true,
       'api_v2', true
     ),
     'auth', jsonb_build_object(
       'allow_personal_signup', true,
       'allow_org_signup', true,
       'allow_google_oauth', true,
       'require_phone_otp', true,
       'otp_sender_id', 'NexBridge',
       'otp_cooldown_seconds', 60,
       'otp_max_per_hour', 5
     ),
     'commerce', jsonb_build_object(
       'digital_store_markup', 25,
       'min_topup_ghs', 10,
       'welcome_bonus_ghs', 0,
       'low_txtconnect_units', 100
     ),
     'sms_policy', jsonb_build_object(
       'default_sender_id', 'NexBridge',
       'auto_approve_senders', true,
       'max_bulk_recipients', 500,
       'blocked_senders', jsonb_build_array('BANK', 'MOMO', 'MTNMOMO', 'ADMIN', 'POLICE')
     )
   ) || coalesce(system_config, '{}'::jsonb)
 where id = 1;

-- ============================================================================
-- 2. EXTEND PROFILES WITH ACCOUNT SUSPENSION CONTROLS
-- ============================================================================

alter table public.profiles
  add column if not exists suspended boolean not null default false,
  add column if not exists suspended_reason text not null default '';

create or replace function public.current_user_suspended()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(suspended, false) from public.profiles where id = auth.uid() limit 1;
$$;

revoke all on function public.current_user_suspended() from public, anon;
grant execute on function public.current_user_suspended() to authenticated, service_role;

-- Prevent users from self-modifying role, account_type, account_type_locked, phone_verified, or suspended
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
    and suspended = public.current_user_suspended()
  );

-- ============================================================================
-- 3. POSTGRES-BACKED SENDER IDS TABLE WITH ADMIN MODERATION
-- ============================================================================

create table if not exists public.sender_ids (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  purpose text not null default 'Transactional & promotional SMS',
  status text not null default 'approved' check (status in ('pending', 'approved', 'rejected')),
  admin_note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists idx_sender_ids_user_upper_name
  on public.sender_ids (user_id, upper(name));

create index if not exists idx_sender_ids_status_created
  on public.sender_ids (status, created_at desc);

alter table public.sender_ids enable row level security;

drop policy if exists sender_ids_select_own_or_admin on public.sender_ids;
create policy sender_ids_select_own_or_admin
  on public.sender_ids
  for select
  to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());

drop policy if exists sender_ids_insert_own on public.sender_ids;
create policy sender_ids_insert_own
  on public.sender_ids
  for insert
  to authenticated
  with check (
    user_id = (select auth.uid())
    and status in ('pending', 'approved')
  );

drop policy if exists sender_ids_delete_own_or_admin on public.sender_ids;
create policy sender_ids_delete_own_or_admin
  on public.sender_ids
  for delete
  to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());

drop policy if exists sender_ids_update_admin on public.sender_ids;
create policy sender_ids_update_admin
  on public.sender_ids
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

grant select, insert, update, delete on public.sender_ids to authenticated;
grant all on public.sender_ids to service_role;

-- ============================================================================
-- 4. PUBLIC SYSTEM CONFIG READ RPC (SAFE FOR ANON + AUTHENTICATED)
-- ============================================================================

create or replace function public.get_public_system_config()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_row record;
begin
  select global_markup, sms_rate_ghs, auto_sync, sync_every_mins, low_balance_threshold, system_config, updated_at
    into v_row
    from public.reseller_settings
   where id = 1
   limit 1;

  if v_row is null then
    return '{}'::jsonb;
  end if;

  return coalesce(v_row.system_config, '{}'::jsonb) || jsonb_build_object(
    'global_markup', coalesce(v_row.global_markup, 25),
    'sms_rate_ghs', coalesce(v_row.sms_rate_ghs, 0.04),
    'auto_sync', coalesce(v_row.auto_sync, true),
    'sync_every_mins', coalesce(v_row.sync_every_mins, 60),
    'low_balance_threshold', coalesce(v_row.low_balance_threshold, 500),
    'updated_at', v_row.updated_at
  );
end;
$$;

revoke all on function public.get_public_system_config() from public;
grant execute on function public.get_public_system_config() to anon, authenticated, service_role;

-- ============================================================================
-- 5. AUDITED ADMIN SYSTEM CONFIG UPDATE RPC
-- ============================================================================

create or replace function public.admin_update_system_config(
  p_system_config jsonb,
  p_global_markup numeric default null,
  p_sms_rate_ghs numeric default null,
  p_auto_sync boolean default null,
  p_sync_every_mins integer default null,
  p_low_balance_threshold numeric default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid;
  v_email text;
  v_merged jsonb;
begin
  v_uid := auth.uid();
  if v_uid is null or not public.is_admin() then
    raise exception 'FORBIDDEN';
  end if;

  select email into v_email from public.profiles where id = v_uid;

  update public.reseller_settings
     set system_config = coalesce(system_config, '{}'::jsonb) || coalesce(p_system_config, '{}'::jsonb),
         global_markup = coalesce(p_global_markup, global_markup),
         sms_rate_ghs = coalesce(p_sms_rate_ghs, sms_rate_ghs),
         auto_sync = coalesce(p_auto_sync, auto_sync),
         sync_every_mins = coalesce(p_sync_every_mins, sync_every_mins),
         low_balance_threshold = coalesce(p_low_balance_threshold, low_balance_threshold),
         updated_at = now()
   where id = 1;

  insert into public.admin_audit_logs (actor_id, actor_email, action, target, metadata)
  values (
    v_uid,
    coalesce(v_email, ''),
    'Updated system control settings',
    'reseller_settings.system_config',
    jsonb_build_object(
      'sections', (select jsonb_agg(k) from jsonb_object_keys(coalesce(p_system_config, '{}'::jsonb)) as k),
      'global_markup', p_global_markup,
      'sms_rate_ghs', p_sms_rate_ghs,
      'maintenance', p_system_config->'maintenance'->>'enabled'
    )
  );

  select public.get_public_system_config() into v_merged;
  return v_merged;
end;
$$;

revoke all on function public.admin_update_system_config(jsonb, numeric, numeric, boolean, integer, numeric) from public, anon;
grant execute on function public.admin_update_system_config(jsonb, numeric, numeric, boolean, integer, numeric) to authenticated, service_role;

-- ============================================================================
-- 6. AUDITED ADMIN CUSTOMER ACCOUNT GOVERNANCE RPC
-- ============================================================================

create or replace function public.admin_update_customer_account(
  p_user_id uuid,
  p_account_type text default null,
  p_phone_verified boolean default null,
  p_suspended boolean default null,
  p_suspended_reason text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid;
  v_actor_email text;
  v_target record;
  v_next_type text;
  v_next_verified boolean;
  v_next_suspended boolean;
  v_next_reason text;
begin
  v_uid := auth.uid();
  if v_uid is null or not public.is_admin() then
    raise exception 'FORBIDDEN';
  end if;

  select email into v_actor_email from public.profiles where id = v_uid;

  select id, email, account_type, phone_verified, suspended, suspended_reason
    into v_target
    from public.profiles
   where id = p_user_id
   limit 1;

  if v_target.id is null then
    raise exception 'USER_NOT_FOUND';
  end if;

  if p_user_id = v_uid and coalesce(p_suspended, false) = true then
    raise exception 'CANNOT_SUSPEND_SELF';
  end if;

  v_next_type := coalesce(nullif(lower(trim(coalesce(p_account_type, ''))), ''), v_target.account_type);
  if v_next_type not in ('personal', 'organization') then
    raise exception 'INVALID_ACCOUNT_TYPE';
  end if;

  v_next_verified := coalesce(p_phone_verified, v_target.phone_verified);
  v_next_suspended := coalesce(p_suspended, v_target.suspended);
  v_next_reason := case
    when v_next_suspended = false then ''
    when p_suspended_reason is not null then trim(p_suspended_reason)
    else v_target.suspended_reason
  end;

  update public.profiles
     set account_type = v_next_type,
         account_type_locked = true,
         phone_verified = v_next_verified,
         phone_verified_at = case
           when v_next_verified and not v_target.phone_verified then now()
           when not v_next_verified then null
           else phone_verified_at
         end,
         suspended = v_next_suspended,
         suspended_reason = v_next_reason
   where id = p_user_id;

  insert into public.admin_audit_logs (actor_id, actor_email, action, target, metadata)
  values (
    v_uid,
    coalesce(v_actor_email, ''),
    'Updated customer account governance',
    v_target.email,
    jsonb_build_object(
      'user_id', p_user_id,
      'account_type', v_next_type,
      'phone_verified', v_next_verified,
      'suspended', v_next_suspended,
      'suspended_reason', v_next_reason
    )
  );

  return jsonb_build_object(
    'id', p_user_id,
    'account_type', v_next_type,
    'phone_verified', v_next_verified,
    'suspended', v_next_suspended,
    'suspended_reason', v_next_reason
  );
end;
$$;

revoke all on function public.admin_update_customer_account(uuid, text, boolean, boolean, text) from public, anon;
grant execute on function public.admin_update_customer_account(uuid, text, boolean, boolean, text) to authenticated, service_role;

-- ============================================================================
-- 7. AUDITED ADMIN SENDER ID MODERATION RPC
-- ============================================================================

create or replace function public.admin_review_sender_id(
  p_sender_id uuid,
  p_status text,
  p_note text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid;
  v_actor_email text;
  v_status text;
  v_row record;
begin
  v_uid := auth.uid();
  if v_uid is null or not public.is_admin() then
    raise exception 'FORBIDDEN';
  end if;

  v_status := lower(trim(coalesce(p_status, '')));
  if v_status not in ('approved', 'rejected', 'pending') then
    raise exception 'INVALID_STATUS';
  end if;

  select email into v_actor_email from public.profiles where id = v_uid;

  update public.sender_ids
     set status = v_status,
         admin_note = coalesce(trim(p_note), ''),
         updated_at = now()
   where id = p_sender_id
   returning id, name, user_id, status, admin_note into v_row;

  if v_row.id is null then
    raise exception 'SENDER_NOT_FOUND';
  end if;

  insert into public.admin_audit_logs (actor_id, actor_email, action, target, metadata)
  values (
    v_uid,
    coalesce(v_actor_email, ''),
    case when v_status = 'approved' then 'Approved Sender ID' when v_status = 'rejected' then 'Rejected Sender ID' else 'Updated Sender ID' end,
    v_row.name,
    jsonb_build_object('sender_id', v_row.id, 'user_id', v_row.user_id, 'status', v_status, 'note', v_row.admin_note)
  );

  return jsonb_build_object('id', v_row.id, 'name', v_row.name, 'status', v_row.status, 'admin_note', v_row.admin_note);
end;
$$;

revoke all on function public.admin_review_sender_id(uuid, text, text) from public, anon;
grant execute on function public.admin_review_sender_id(uuid, text, text) to authenticated, service_role;

notify pgrst, 'reload schema';
