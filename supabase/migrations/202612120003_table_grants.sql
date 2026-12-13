-- Grant least-privilege table permissions to `authenticated` (RLS enforces row-level ownership & admin checks)
-- and full access to `service_role` for Edge Functions.

grant usage on schema public to authenticated, service_role;

grant select, update on public.profiles to authenticated;
grant select on public.wallets, public.wallet_ledger to authenticated;
grant select, update on public.reseller_settings to authenticated;
grant select on public.smm_orders, public.smm_refills, public.sms_orders, public.email_orders, public.sms_messages to authenticated;
grant select, insert, update on public.api_keys to authenticated;

grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
