-- Admin operations: audit logs table + SECURITY DEFINER RPCs for
-- atomic wallet adjustments, role management, and audit logging.
-- Target project: cfbidzevcwnybluvxjfi

-- ============================================================================
-- 1. ADMIN AUDIT LOGS TABLE
-- ============================================================================

create table if not exists public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  actor_email text not null default '',
  action text not null,
  target text not null default '',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_admin_audit_logs_created
  on public.admin_audit_logs (created_at desc);

alter table public.admin_audit_logs enable row level security;

drop policy if exists admin_audit_logs_select_admin on public.admin_audit_logs;
create policy admin_audit_logs_select_admin
  on public.admin_audit_logs
  for select
  to authenticated
  using (public.is_admin());

drop policy if exists admin_audit_logs_insert_admin on public.admin_audit_logs;
create policy admin_audit_logs_insert_admin
  on public.admin_audit_logs
  for insert
  to authenticated
  with check (public.is_admin());

grant select, insert on public.admin_audit_logs to authenticated;
grant all on public.admin_audit_logs to service_role;

-- ============================================================================
-- 2. ADMIN AUDIT HELPER RPC
-- ============================================================================

create or replace function public.admin_log_action(
  p_action text,
  p_target text default '',
  p_metadata jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid;
  v_email text;
  v_id uuid;
begin
  v_uid := auth.uid();
  if v_uid is null or not public.is_admin() then
    raise exception 'FORBIDDEN';
  end if;

  select email into v_email from public.profiles where id = v_uid;

  insert into public.admin_audit_logs (actor_id, actor_email, action, target, metadata)
  values (
    v_uid,
    coalesce(v_email, ''),
    coalesce(nullif(trim(p_action), ''), 'Admin action'),
    coalesce(p_target, ''),
    coalesce(p_metadata, '{}'::jsonb)
  )
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function public.admin_log_action(text, text, jsonb) from public, anon;
grant execute on function public.admin_log_action(text, text, jsonb) to authenticated, service_role;

-- ============================================================================
-- 3. ATOMIC ADMIN WALLET ADJUSTMENT RPC
-- ============================================================================

create or replace function public.admin_adjust_wallet(
  p_user_id uuid,
  p_delta numeric,
  p_memo text default ''
)
returns numeric
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid;
  v_actor_email text;
  v_target_email text;
  v_delta numeric(12,2);
  v_balance numeric(12,2);
  v_next numeric(12,2);
  v_type text;
  v_memo text;
begin
  v_uid := auth.uid();
  if v_uid is null or not public.is_admin() then
    raise exception 'FORBIDDEN';
  end if;

  v_delta := round(p_delta, 2);
  if v_delta is null or v_delta = 0 then
    raise exception 'INVALID_AMOUNT';
  end if;

  select email into v_actor_email from public.profiles where id = v_uid;
  select email into v_target_email from public.profiles where id = p_user_id;
  if v_target_email is null then
    raise exception 'CUSTOMER_NOT_FOUND';
  end if;

  -- Ensure wallet row exists before locking
  insert into public.wallets (user_id, cash_balance)
  values (p_user_id, 0)
  on conflict (user_id) do nothing;

  select cash_balance
    into v_balance
    from public.wallets
   where user_id = p_user_id
     for update;

  v_next := round(v_balance + v_delta, 2);
  if v_next < 0 then
    raise exception 'INSUFFICIENT_BALANCE';
  end if;

  v_type := case when v_delta > 0 then 'credit' else 'debit' end;
  v_memo := coalesce(
    nullif(trim(p_memo), ''),
    case when v_delta > 0 then 'Admin wallet credit' else 'Admin wallet deduction' end
  );

  update public.wallets
     set cash_balance = v_next,
         updated_at = now()
   where user_id = p_user_id;

  insert into public.wallet_ledger (
    user_id, type, amount, memo, balance_after, ref_type, ref_id
  )
  values (
    p_user_id,
    v_type,
    abs(v_delta),
    v_memo,
    v_next,
    'admin_adjustment',
    v_uid::text
  );

  insert into public.admin_audit_logs (actor_id, actor_email, action, target, metadata)
  values (
    v_uid,
    coalesce(v_actor_email, ''),
    case when v_delta > 0 then 'Wallet credited' else 'Wallet deducted' end,
    v_target_email,
    jsonb_build_object(
      'user_id', p_user_id,
      'delta', v_delta,
      'balance_after', v_next,
      'memo', v_memo
    )
  );

  return v_next;
end;
$$;

revoke all on function public.admin_adjust_wallet(uuid, numeric, text) from public, anon;
grant execute on function public.admin_adjust_wallet(uuid, numeric, text) to authenticated, service_role;

-- ============================================================================
-- 4. ADMIN ROLE MANAGEMENT RPC (WITH SELF-DEMOTION GUARD)
-- ============================================================================

create or replace function public.admin_set_role(
  p_email text,
  p_role text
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
  v_role text;
begin
  v_uid := auth.uid();
  if v_uid is null or not public.is_admin() then
    raise exception 'FORBIDDEN';
  end if;

  v_role := lower(trim(coalesce(p_role, '')));
  if v_role not in ('admin', 'customer') then
    raise exception 'INVALID_ROLE';
  end if;

  select email into v_actor_email from public.profiles where id = v_uid;

  select id, email, full_name, org_name, role
    into v_target
    from public.profiles
   where lower(email) = lower(trim(coalesce(p_email, '')))
   limit 1;

  if v_target.id is null then
    raise exception 'USER_NOT_FOUND';
  end if;

  if v_target.id = v_uid and v_role <> 'admin' then
    raise exception 'CANNOT_DEMOTE_SELF';
  end if;

  update public.profiles
     set role = v_role,
         updated_at = now()
   where id = v_target.id;

  insert into public.admin_audit_logs (actor_id, actor_email, action, target, metadata)
  values (
    v_uid,
    coalesce(v_actor_email, ''),
    case when v_role = 'admin' then 'Promoted to admin' else 'Demoted to customer' end,
    v_target.email,
    jsonb_build_object('user_id', v_target.id, 'previous_role', v_target.role, 'new_role', v_role)
  );

  return jsonb_build_object(
    'id', v_target.id,
    'email', v_target.email,
    'full_name', v_target.full_name,
    'org_name', v_target.org_name,
    'role', v_role
  );
end;
$$;

revoke all on function public.admin_set_role(text, text) from public, anon;
grant execute on function public.admin_set_role(text, text) to authenticated, service_role;

notify pgrst, 'reload schema';
