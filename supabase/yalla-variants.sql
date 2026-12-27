-- Exam variants. Run once in Supabase → SQL Editor (safe to run again).
do $$
declare t text;
begin
  select format_type(atttypid, atttypmod) into t from pg_attribute
   where attrelid = 'public.exams'::regclass and attname = 'id';
  execute format($f$
    create table if not exists public.exam_variants (
      id uuid primary key default gen_random_uuid(),
      exam_id %s not null references public.exams(id) on delete cascade,
      name text not null,
      mode text not null check (mode in ('mcq','essay')),
      question_ids jsonb,                            -- null = every question (new ones too)
      overrides jsonb not null default '{}'::jsonb,  -- manual answers / wrong choices
      created_at timestamptz not null default now()
    )$f$, t);
end $$;

alter table public.exam_variants enable row level security;
drop policy if exists variants_read on public.exam_variants;
drop policy if exists variants_write on public.exam_variants;
create policy variants_read on public.exam_variants for select using (true);
create policy variants_write on public.exam_variants for all to authenticated
  using (public.is_yalla_admin()) with check (public.is_yalla_admin());
grant select on public.exam_variants to anon, authenticated;
grant insert, update, delete on public.exam_variants to authenticated;

do $$ begin
  alter publication supabase_realtime add table public.exam_variants;
exception when others then null;
end $$;
