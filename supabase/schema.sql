-- 시그널 아틀라스 Supabase 스키마 (무료 플랜 기준)
-- Supabase 대시보드 > SQL Editor 에 통째로 붙여 넣고 Run.
-- 원칙: 원문(datasets)은 누구도 브라우저에서 수정·삭제하지 못한다. 해석·판정은 지우지 않고 버전으로 쌓는다.

-- 1) 원문·집계 데이터 (npm run db:seed 가 service_role 키로만 올린다)
create table if not exists public.datasets (
  name       text primary key,            -- 'mock' | 'workpack' | 'candidates'
  payload    jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.datasets enable row level security;
drop policy if exists "datasets read" on public.datasets;
create policy "datasets read" on public.datasets for select using (true);
-- insert/update/delete 정책 없음 → anon·로그인 사용자 모두 쓰기 불가 (service_role 만 가능)

-- 2) 분석자 결정: 근거 채택/보류/제외, 공개 승인, 개념 병합 등
create table if not exists public.decisions (
  id         bigint generated always as identity primary key,
  target     text not null,                -- 'review:12', 'card:휴머노이드 로봇' ...
  kind       text not null check (kind in ('evidence','publish','merge','collect')),
  verdict    text not null,
  note       text,
  analyst    uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now()
);
alter table public.decisions enable row level security;
drop policy if exists "decisions read" on public.decisions;
create policy "decisions read" on public.decisions for select using (true);
drop policy if exists "decisions insert by analyst" on public.decisions;
-- 공개 배포본은 읽기 전용: insert/update/delete 정책을 두지 않는다 (supabase/lock_writes.sql 참고).
-- 다시 분석자 기록을 받으려면 허용 계정 목록과 함께 insert 정책을 새로 만들 것.

-- 3) 해석 버전: LLM·규칙이 만든 판정과 이유
create table if not exists public.interpretations (
  id         bigint generated always as identity primary key,
  concept    text not null,
  version    int  not null,
  stage      text,
  cap_word   text,
  reason     text,
  made_by    text not null default 'rule',  -- 'rule' | 'llm' | 'analyst'
  created_at timestamptz not null default now(),
  unique (concept, version)
);
alter table public.interpretations enable row level security;
drop policy if exists "interp read" on public.interpretations;
create policy "interp read" on public.interpretations for select using (true);
drop policy if exists "interp insert by analyst" on public.interpretations;
-- 읽기 전용: insert 정책 없음

-- 4) 조사 에이전트 행동 기록
create table if not exists public.agent_actions (
  id         bigint generated always as identity primary key,
  candidate  text not null,
  tool       text not null,                 -- 'search' | 'handoff' | 'answer' ...
  query      text,
  result     text,
  reason     text,
  created_at timestamptz not null default now()
);
alter table public.agent_actions enable row level security;
drop policy if exists "actions read" on public.agent_actions;
create policy "actions read" on public.agent_actions for select using (true);
-- 쓰기는 에이전트 서버(api/agent.ts)가 서버 전용 service_role 키로만

-- 5) 추가 검색은 후보당 하루(한국 시간) 3회까지 — DB 에서 막는다 (api/agent.ts 와 같은 규칙)
create or replace function public.limit_search_tries() returns trigger language plpgsql as $$
begin
  if new.tool = 'search' and
     (select count(*) from public.agent_actions where candidate = new.candidate and tool = 'search'
        and created_at >= (date_trunc('day', now() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul')) >= 3 then
    raise exception '추가 검색은 후보당 하루 3회까지입니다: %', new.candidate;
  end if;
  return new;
end $$;
drop trigger if exists trg_limit_search on public.agent_actions;
create trigger trg_limit_search before insert on public.agent_actions
  for each row execute function public.limit_search_tries();
