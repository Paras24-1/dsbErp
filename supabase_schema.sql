-- Run this once in your Supabase project's SQL Editor:
create table if not exists public.erp_store (
  key text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.erp_store enable row level security;
