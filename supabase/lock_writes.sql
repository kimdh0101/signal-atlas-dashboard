-- 시그널 아틀라스: 공개 배포본 Supabase 쓰기 잠금
-- Supabase 대시보드 > SQL Editor에 붙여 넣고 한 번 실행하세요. 여러 번 실행해도 안전합니다.
-- 효과: anon·로그인 사용자 모두 읽기만 가능. service_role(서버 전용 키)은 RLS를 우회하므로 데이터 적재는 그대로 됩니다.

-- 1) 쓰기 정책 제거 (RLS가 켜져 있으면 정책이 없는 동작은 모두 거부됨)
drop policy if exists "decisions insert by analyst" on public.decisions;
drop policy if exists "interp insert by analyst" on public.interpretations;

-- 2) RLS가 확실히 켜져 있도록
alter table public.datasets        enable row level security;
alter table public.decisions       enable row level security;
alter table public.interpretations enable row level security;
alter table public.agent_actions   enable row level security;

-- 3) 이중 잠금: 테이블 권한에서도 쓰기 회수
revoke insert, update, delete on public.datasets, public.decisions, public.interpretations, public.agent_actions from anon, authenticated;

-- 4) 확인: 아래 결과에 cmd가 SELECT인 정책만 남아 있어야 합니다.
select tablename, policyname, cmd from pg_policies where schemaname = 'public' order by tablename;

-- 이미 들어간 기록이 화면에 보일 수 있습니다. 확인 후 필요하면 정리하세요 (service_role 또는 SQL Editor에서):
-- select kind, target, verdict, created_at from public.decisions order by created_at desc;
-- delete from public.decisions where created_at > '2026-12-01';
