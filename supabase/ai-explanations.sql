create table if not exists public.ai_explanations (
  key text primary key,
  data jsonb not null,
  created_at timestamptz not null default now()
);
-- no policies: only the server (service role) can read or write
alter table public.ai_explanations enable row level security;
