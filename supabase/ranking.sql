-- 월영 주간 순위 (Supabase → SQL Editor에 이 파일 전체를 붙여넣고 Run. 여러 번 실행해도 괜찮다)
--  · 로그인 없음. 공개 키(anon)로는 기록 추가와 조회만 된다 (고치기·지우기 안 됨)
--  · 말이 안 되는 점수는 서버가 거른다: 점수를 처치·시간·경지·심마로 다시 계산해 맞는지 본다
--  · 점수 공식은 src/config/balance.js의 score·sima와 같아야 한다. 바꾸면 여기도 바꾸고 다시 실행 (npm run check가 둘을 견준다)

-- 이번 주 번호: 월요일 새벽 4시(한국 시각)에 바뀐다. 게임의 systems/daily.js weekNumber와 같은 셈
create or replace function public.wolyoung_week() returns int language sql stable set search_path = '' as $$
  select (((((now() at time zone 'Asia/Seoul') - interval '4 hours')::date - date '1970-01-01') + 3) / 7)::int
$$;

create table if not exists public.scores (
  id bigint generated always as identity primary key,
  week int not null,
  nick text not null,
  score int not null,
  realm smallint not null,
  kills int not null,
  sec int not null,
  clear boolean not null,
  sima smallint not null,
  created_at timestamptz not null default now()
);
create index if not exists scores_week_score on public.scores (week, score desc);
create index if not exists scores_created on public.scores (created_at);

-- 넣기 전에 검사 (주와 시각은 서버가 정한다)
create or replace function public.wolyoung_check_score() returns trigger language plpgsql security definer set search_path = '' as $$
declare
  expected numeric;
begin
  new.week := public.wolyoung_week();
  new.created_at := now();
  if new.nick !~ '^[가-힣a-zA-Z0-9]{2,8}$' then raise exception 'bad nick' using errcode = '22023'; end if;
  if new.realm not between 0 and 4 or new.sima not between 0 and 10 or new.sec not between 1 and 1800 or new.kills < 0 then
    raise exception 'bad range' using errcode = '22023';
  end if;
  expected := round((new.kills + new.sec * 10 + (array[0, 200, 500, 1000, 2000])[new.realm + 1]
    + case when new.clear then 3000 else 0 end) * (1 + 0.15 * new.sima));
  if abs(new.score - expected) > 1 then raise exception 'bad score' using errcode = '22023'; end if;
  if new.kills > 60 + new.sec * 12            -- 너무 많이 잡음
    or new.sec < new.realm * 5                -- 너무 빨리 돌파
    or (new.clear and new.sec < 120)          -- 장소 네 곳에서 30초씩은 버텨야 봉인할 수 있다
  then raise exception 'impossible run' using errcode = '22023'; end if;
  -- 한꺼번에 쏟아붓는 것 막기 · 두 달 지난 기록 지우기
  if (select count(*) from public.scores where created_at > now() - interval '1 minute') >= 120 then
    raise exception 'too many' using errcode = '22023';
  end if;
  delete from public.scores where week < new.week - 8;
  return new;
end $$;
drop trigger if exists wolyoung_check on public.scores;
create trigger wolyoung_check before insert on public.scores for each row execute function public.wolyoung_check_score();

-- 권한: 추가와 조회만
alter table public.scores enable row level security;
revoke all on public.scores from anon, authenticated;
grant insert (nick, score, realm, kills, sec, clear, sima) on public.scores to anon;
grant select (week, nick, score, realm, clear, sima) on public.scores to anon;
drop policy if exists "add" on public.scores;
drop policy if exists "read" on public.scores;
create policy "add" on public.scores for insert to anon with check (true);
create policy "read" on public.scores for select to anon using (true);

-- 이번 주 순위표: 이름마다 가장 높은 기록 하나
create or replace view public.weekly_top with (security_invoker = true) as
  select nick, score, realm, clear, sima from (
    select distinct on (nick) nick, score, realm, clear, sima from public.scores
    where week = public.wolyoung_week() order by nick, score desc
  ) best order by score desc, nick limit 50;
revoke all on public.weekly_top from anon, authenticated;
grant select on public.weekly_top to anon;

-- 이 점수면 이번 주 몇 위인지
create or replace function public.weekly_rank(p_score int) returns int language sql stable set search_path = '' as $$
  select (count(distinct nick) + 1)::int from public.scores where week = public.wolyoung_week() and score > p_score
$$;
revoke all on function public.wolyoung_check_score() from public, anon, authenticated;
grant execute on function public.weekly_rank(int), public.wolyoung_week() to anon;
