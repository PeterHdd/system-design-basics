-- Run once in Supabase → SQL editor.
-- Each user can only read and write their own rows (row-level security).

create table if not exists public.answers (
  user_id     uuid not null references auth.users (id) on delete cascade,
  question_id text not null,
  choice      int  not null,
  correct     boolean not null,
  answered_at timestamptz not null default now(),
  primary key (user_id, question_id)          -- one answer per question: upserts are idempotent
);

create table if not exists public.chapter_reads (
  user_id uuid not null references auth.users (id) on delete cascade,
  slug    text not null,
  read_at timestamptz not null default now(),
  primary key (user_id, slug)
);

alter table public.answers enable row level security;
alter table public.chapter_reads enable row level security;

create policy "own answers" on public.answers
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "own reads" on public.chapter_reads
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
