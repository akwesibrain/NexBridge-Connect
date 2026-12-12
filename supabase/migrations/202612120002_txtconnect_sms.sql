-- TxtConnect SMS Gateway integration: outbound SMS log & per-segment GHS rate.

alter table public.reseller_settings
  add column if not exists sms_rate_ghs numeric(10,4) not null default 0.0400 check (sms_rate_ghs >= 0);

create table if not exists public.sms_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  provider_message_id text,
  recipient text not null,
  sender_id text not null,
  content text not null,
  unicode boolean not null default false,
  segments integer not null default 1 check (segments >= 1),
  cost_ghs numeric(12,4) not null default 0 check (cost_ghs >= 0),
  status text not null default 'queued',
  provider_msg text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_sms_messages_user_created
  on public.sms_messages (user_id, created_at desc);

create index if not exists idx_sms_messages_provider_id
  on public.sms_messages (provider_message_id)
  where provider_message_id is not null;

alter table public.sms_messages enable row level security;

drop policy if exists sms_messages_select_own_or_admin on public.sms_messages;
create policy sms_messages_select_own_or_admin
  on public.sms_messages
  for select
  to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());

drop policy if exists sms_messages_all_admin on public.sms_messages;
create policy sms_messages_all_admin
  on public.sms_messages
  for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());
