-- Applied to project atbinkebaciujizluuqj. Earlier migrations (catalogue_schema, apply_catalogue_and_secret_check)
-- created tables wines/wine_variants/sync_runs and functions catalogue()/apply_catalogue(); they live in Supabase's migration history.
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;
create extension if not exists supabase_vault with schema vault;
do $$ begin
  if not exists (select 1 from vault.secrets where name = 'catalogue_sync_secret') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'catalogue_sync_secret', 'Authorises the nightly sync-odoo call');
  end if;
end $$;
create or replace function public.verify_sync_secret(candidate text) returns boolean language sql security definer set search_path = '' as $$
  select coalesce(candidate <> '' and exists (select 1 from vault.decrypted_secrets where name = 'catalogue_sync_secret' and decrypted_secret = candidate), false);
$$;
revoke all on function public.verify_sync_secret(text) from public, anon, authenticated;
grant execute on function public.verify_sync_secret(text) to service_role;
-- 02:00 Phnom Penh = 19:00 UTC
select cron.schedule('sync-odoo-nightly', '0 19 * * *', $$
  select net.http_post(url := 'https://atbinkebaciujizluuqj.supabase.co/functions/v1/sync-odoo',
    headers := jsonb_build_object('content-type','application/json','x-sync-secret',(select decrypted_secret from vault.decrypted_secrets where name='catalogue_sync_secret')),
    body := '{}'::jsonb, timeout_milliseconds := 120000);
$$);
