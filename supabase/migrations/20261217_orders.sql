create table public.orders (
  id bigint generated always as identity primary key,
  request_id uuid not null unique,
  created_at timestamptz not null default now(),
  name text not null, phone text not null, note text, locale text,
  lines jsonb not null, total numeric(12,2) not null, ip_hash text,
  telegram_sent boolean not null default false,
  email_sent boolean not null default false,
  delivery_error text
);
create index orders_created_at_idx on public.orders (created_at);
alter table public.orders enable row level security; -- no policies: service role only (customer details)
revoke all on public.orders from anon, authenticated;
create table public.app_settings (key text primary key, value text not null);
alter table public.app_settings enable row level security;
revoke all on public.app_settings from anon, authenticated;
