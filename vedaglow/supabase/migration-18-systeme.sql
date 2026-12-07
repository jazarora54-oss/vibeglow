-- Migration 18: Systeme.io integration (email marketing). Safe to run more than once. Run it in Supabase -> SQL Editor.
-- Keeps the integration switch, a short error log and "already sent to Systeme.io" marks on the newsletter list.
create table if not exists public.integration_state (key text primary key, value jsonb not null default '{}'::jsonb, updated_at timestamptz not null default now());
create table if not exists public.integration_log (id bigserial primary key, provider text not null, level text not null, action text not null, message text, created_at timestamptz not null default now());
create index if not exists integration_log_created_idx on public.integration_log (provider, created_at desc);
alter table public.integration_state enable row level security;
alter table public.integration_log enable row level security;
drop policy if exists "integration_state admin all" on public.integration_state;
create policy "integration_state admin all" on public.integration_state for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "integration_log admin all" on public.integration_log;
create policy "integration_log admin all" on public.integration_log for all to authenticated using (public.is_admin()) with check (public.is_admin());
alter table public.newsletter_subscribers add column if not exists systeme_contact_id text;
alter table public.newsletter_subscribers add column if not exists systeme_synced_at timestamptz;
alter table public.newsletter_subscribers add column if not exists systeme_unsub_at timestamptz;
alter table public.newsletter_subscribers add column if not exists systeme_error text;
insert into public.schema_migrations (version, note) values ('18', 'Systeme.io integration: switch, log and sync marks')
on conflict (version) do nothing;
