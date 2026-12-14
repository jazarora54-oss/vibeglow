-- Migration 19: bulk-buy prices ("Buy 2: $X each, Buy 3: $Y each"). Safe to run more than once.
-- Run in Supabase -> SQL Editor (dev first, then live). Without it the site keeps working; only saving bulk prices needs it.
alter table public.products add column if not exists bulk_tiers jsonb;
