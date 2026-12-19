-- Fix admin_set_role RPC: public.profiles has no updated_at column.
-- Target project: cfbidzevcwnybluvxjfi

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
     set role = v_role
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
