-- Run after schema.sql. Server-side grading + verified certificates.
-- Answer key lives in the database, so correctness is decided server-side, not by the browser.
create table public.question_keys (
  question_id text primary key,
  answer      int  not null,
  kind        text not null check (kind in ('chapter', 'exam'))
);
alter table public.question_keys enable row level security; -- no policies: not readable through the API

insert into public.question_keys (question_id, answer, kind) values
('01-1', 1, 'chapter'),
('01-2', 2, 'chapter'),
('01-3', 0, 'chapter'),
('01-4', 1, 'chapter'),
('02-1', 1, 'chapter'),
('02-2', 2, 'chapter'),
('02-3', 1, 'chapter'),
('02-4', 1, 'chapter'),
('03-1', 1, 'chapter'),
('03-2', 1, 'chapter'),
('03-3', 1, 'chapter'),
('03-4', 1, 'chapter'),
('03-5', 1, 'chapter'),
('04-1', 1, 'chapter'),
('04-2', 2, 'chapter'),
('04-3', 1, 'chapter'),
('04-4', 0, 'chapter'),
('05-1', 1, 'chapter'),
('05-2', 1, 'chapter'),
('05-3', 3, 'chapter'),
('05-4', 1, 'chapter'),
('05-5', 1, 'chapter'),
('06-1', 1, 'chapter'),
('06-2', 2, 'chapter'),
('06-3', 1, 'chapter'),
('06-4', 1, 'chapter'),
('06-5', 1, 'chapter'),
('07-1', 1, 'chapter'),
('07-2', 1, 'chapter'),
('07-3', 0, 'chapter'),
('07-4', 1, 'chapter'),
('07-5', 2, 'chapter'),
('08-1', 1, 'chapter'),
('08-2', 1, 'chapter'),
('08-3', 1, 'chapter'),
('08-4', 1, 'chapter'),
('09-1', 1, 'chapter'),
('09-2', 1, 'chapter'),
('09-3', 1, 'chapter'),
('09-4', 1, 'chapter'),
('09-5', 1, 'chapter'),
('10-1', 2, 'chapter'),
('10-2', 1, 'chapter'),
('10-3', 1, 'chapter'),
('10-4', 2, 'chapter'),
('11-1', 1, 'chapter'),
('11-2', 2, 'chapter'),
('11-3', 1, 'chapter'),
('11-4', 2, 'chapter'),
('11-5', 1, 'chapter'),
('12-1', 1, 'chapter'),
('12-2', 0, 'chapter'),
('12-3', 1, 'chapter'),
('12-4', 1, 'chapter'),
('12-5', 1, 'chapter'),
('13-1', 1, 'chapter'),
('13-2', 1, 'chapter'),
('13-3', 1, 'chapter'),
('13-4', 1, 'chapter'),
('13-5', 1, 'chapter'),
('14-1', 1, 'chapter'),
('14-2', 1, 'chapter'),
('14-3', 1, 'chapter'),
('14-4', 1, 'chapter'),
('15-1', 1, 'chapter'),
('15-2', 1, 'chapter'),
('15-3', 1, 'chapter'),
('16-1', 2, 'chapter'),
('16-2', 1, 'chapter'),
('16-3', 1, 'chapter'),
('16-4', 1, 'chapter'),
('17-1', 1, 'chapter'),
('17-2', 1, 'chapter'),
('17-3', 1, 'chapter'),
('17-4', 1, 'chapter'),
('18-1', 1, 'chapter'),
('18-2', 1, 'chapter'),
('18-3', 1, 'chapter'),
('18-4', 1, 'chapter'),
('19-1', 1, 'chapter'),
('19-2', 1, 'chapter'),
('19-3', 1, 'chapter'),
('19-4', 1, 'chapter'),
('19-5', 1, 'chapter'),
('exam-1', 2, 'exam'),
('exam-2', 1, 'exam'),
('exam-3', 3, 'exam'),
('exam-4', 1, 'exam'),
('exam-5', 1, 'exam'),
('exam-6', 1, 'exam'),
('exam-7', 2, 'exam'),
('exam-8', 1, 'exam'),
('exam-9', 1, 'exam'),
('exam-10', 1, 'exam'),
('exam-11', 1, 'exam'),
('exam-12', 1, 'exam');

create or replace function public.grade_answer() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.correct := coalesce(
    (select k.answer = new.choice from public.question_keys k where k.question_id = new.question_id),
    false);
  return new;
end;
$$;

create trigger grade_answer before insert or update on public.answers
  for each row execute function public.grade_answer();

-- Verified certificates: one per user, re-issuing updates the name and score.
create table public.certificates (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null unique references auth.users (id) on delete cascade,
  name            text not null check (char_length(name) between 1 and 80),
  chapter_correct int  not null,
  chapter_total   int  not null,
  exam_correct    int  not null,
  exam_total      int  not null,
  issued_at       timestamptz not null default now()
);
alter table public.certificates enable row level security;
create policy "own certificate" on public.certificates
  for select to authenticated using ((select auth.uid()) = user_id);

create or replace function public.issue_certificate(p_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  ch_total int; ch_answered int; ch_correct int;
  ex_total int; ex_answered int; ex_correct int;
  cert_id uuid;
begin
  if uid is null then raise exception 'sign in first'; end if;
  if p_name is null or char_length(trim(p_name)) = 0 then raise exception 'name required'; end if;

  select count(*) into ch_total from public.question_keys where kind = 'chapter';
  select count(*) into ex_total from public.question_keys where kind = 'exam';
  select count(*), count(*) filter (where a.correct) into ch_answered, ch_correct
    from public.answers a join public.question_keys k using (question_id)
    where a.user_id = uid and k.kind = 'chapter';
  select count(*), count(*) filter (where a.correct) into ex_answered, ex_correct
    from public.answers a join public.question_keys k using (question_id)
    where a.user_id = uid and k.kind = 'exam';

  if ch_answered < ch_total then raise exception 'finish every chapter quiz first (% of % answered)', ch_answered, ch_total; end if;
  if ex_answered < ex_total then raise exception 'finish the final exam first'; end if;
  if ex_correct * 10 < ex_total * 7 then raise exception 'the exam needs 70%% to pass'; end if;

  insert into public.certificates (user_id, name, chapter_correct, chapter_total, exam_correct, exam_total)
  values (uid, trim(p_name), ch_correct, ch_total, ex_correct, ex_total)
  on conflict (user_id) do update set
    name = excluded.name, chapter_correct = excluded.chapter_correct, chapter_total = excluded.chapter_total,
    exam_correct = excluded.exam_correct, exam_total = excluded.exam_total, issued_at = now()
  returning id into cert_id;
  return cert_id;
end;
$$;

-- Public lookup by id only (no listing of all certificates).
create or replace function public.get_certificate(p_id uuid)
returns table (id uuid, name text, chapter_correct int, chapter_total int, exam_correct int, exam_total int, issued_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select c.id, c.name, c.chapter_correct, c.chapter_total, c.exam_correct, c.exam_total, c.issued_at
  from public.certificates c where c.id = p_id;
$$;

revoke all on function public.issue_certificate(text) from public, anon;
grant execute on function public.issue_certificate(text) to authenticated;
revoke all on function public.get_certificate(uuid) from public;
grant execute on function public.get_certificate(uuid) to anon, authenticated;
revoke all on function public.grade_answer() from public, anon, authenticated;
