# 시그널 아틀라스 대시보드

KISTI "에이전트 기반 미래기술 탐지·분석" 공모전 발표용 대시보드입니다.
React(Vite) + 서버리스 정적 배포 + Supabase 무료 플랜. 에이전트는 GPU 없이 규칙 기반으로 돕니다.

## 구조

```
signal-atlas-dashboard/
├─ src/                 React 화면 11개 (src/pages)
│  └─ lib/              데이터 계층(data.ts), Supabase 연결, 표현 상한·공개 기준 규칙, 규칙 기반 답변
├─ public/data/         목업에서 꺼낸 JSON (workpack, candidates, mock)
├─ public/pst-network.html  3D PST 네트워크 (목업에 들어 있던 독립 문서)
├─ scripts/build_data.py    목업 HTML → public/data/*.json (이어서 scripts/extract_mockup.cjs가 실행 후 값으로 atlas·workpack·candidates를 덮어씀)
├─ scripts/seed.mjs         public/data → Supabase datasets 테이블
├─ supabase/schema.sql      테이블·권한(읽기 전용)·검색 3회 제한
├─ supabase/lock_writes.sql 이미 만든 DB의 쓰기 잠금 (한 번 실행)
├─ agent-server/            예전 로컬 서버 (FastAPI)
└─ api/                     Vercel 서버 함수 (탐지 /api/detect · 답변 /api/ask)
```

## 화면

| 메뉴 | 경로 | 내용 |
|---|---|---|
| 종합 대시보드 | `#/overview` (첫 화면) | 요약 지표 4개, 관측 변화 × 발전 단계 그래프(같은 단계에서 겹치는 점은 위아래로 나눔), 선택 후보, 분야별 검토 순서 |
| 기술 후보 목록 | `#/catalog` (`#/catalog/confirmed`, `#/priority`, `#/all`) | 분야·공개 상태·경로 필터, CSV 저장, 후보 카드 |
| 후보 상세 | `#/detail/:번호` | 공개 기준, 독립 주체 검토(분석자가 원문을 확인한 기관만 기준 1번에 집계), 월별 관측량, 출처 이동, 저장된 판정과 분석자 확정, 출처별 관측, PPSTE, 현장 근거 |
| 미래기술 탐지 | `#/candidates` | 모의 수집 상태(매일 08:00 KST), 출처별 자료(11종 탭, 오늘의 주요 자료·전체 수록 자료), 아틀라스가 저장 자료로 34개 후보를 다시 살펴 우선 검토·계속 관찰·경로 보류로 제안 |
| 탐지 근거 점검 | `#/candidates/:번호` | 탐지 경로 A·B·C, 규칙 비교, 7가지 표현 비교 실험 |
| PST 네트워크 | `#/network`, `#/network/:번호` | 원본 네트워크 위에 후보 요약(문제·해결책·기술·목적)을 붙여 이동. 전체 보기·후보 중심·원본 연결, 항목 찾기 |
| 출처별 관측 지도 | `#/map` | 기술 × 출처 관측 건수 표(분야·정렬·방향), 숫자를 누르면 원문 예시 |
| 물어보기 | 오른쪽 아래 말풍선 버튼 (`#/ask/:번호` 주소는 창을 열고 종합 화면으로 이동) | 글로사와 후보별 대화(작은 창), 답변 대상(학생·시민·정책 담당자) 전환, 새 대화·이전 대화 복원 |
| 근거 검토 | `#/review`, `#/review/:번호` | 검토 기록 215건에 O·△·X 판정을 남기고 후보에 연결. 부적합이 있으면 공개 보류, 부분 적합이 있으면 재검토 |
| 탐지 성능 검증 | `#/replay` (`#/replay/method`) | 기준월별 상위 50/200/1,000개 적중률, 적중·미적중 예시, 데이터 및 분석 방법 |

예전 주소 `#/field`는 기술 후보 목록, `#/tasks`는 미래기술 탐지, `#/method`는 탐지 성능 검증의 '데이터 및 분석 방법'으로 이동해요.
근거 검토 판정, 독립 주체 확인 기록, 분석자 확정은 이 브라우저의 localStorage(`signal-atlas-verdicts-2`, `signal-atlas-org-evidence-1`, `signal-atlas-publication-v1`)에만 저장돼요.
공개 기준 1번(독립 주체 3곳)은 SNS 계정 수가 아니라 분석자가 원문을 확인해 저장한 기관 수로 따져요. 그래서 처음 열면 기존 심사 기록이 있는 후보를 빼고는 이 항목이 비어 있어요.
관람 모드(`#/m`)도 같은 기준을 써요. 단, 확인 기록이 이 브라우저에만 저장되므로 관람객의 휴대폰에서는 기존 심사 기록이 있는 후보(양자컴퓨팅 등)를 빼고는 독립 주체가 0곳으로 나와요.

## 온톨로지 (동의어 질문과 근거 경로)

- **별칭 표** `src/lib/aliases.ts`: 후보 34개마다 동의어·영어 표기를 적어 둔 표예요. "SMR 어디까지 왔어?", "agentic AI security는?"처럼 후보 이름이 그대로 없어도 같은 후보를 찾아요. 한 별칭은 한 후보에만 두고, 줄 하나만 더하면 서버·브라우저·관람 모드가 함께 반영해요. 시험: `node --experimental-strip-types scripts/check_aliases.mjs`
- **관계망** `public/data/ontology.json`: PST 네트워크의 관계 382개(원문 명시 275 + 추론 107)를 후보와 이은 파일이에요. 노드 글자에 후보 이름·별칭이 들어 있으면 그 후보의 관련 노드로 봐요. 다시 만들 때: `node --experimental-strip-types scripts/build_ontology.mjs`
- **답에 붙는 경로:** 문제·해결을 묻거나 관람 모드로 물으면 "기술 → 해결책 → 문제" 경로와 원문 문장이 붙고, 추론 관계는 '추정 연결'로 표시해요.
- **범위:** 관계망과 이어진 후보는 지금 34개 중 13개예요(관계 382개 안에 나머지 21개 후보의 관계가 없어요. 이 관계는 관측 원장의 일부 조각(OBS·BM 등 138개)에서만 뽑은 것이라서예요)(예: AI 에이전트 보안, 휴머노이드 로봇, 양자컴퓨팅, 고대역폭 메모리). 나머지는 경로 없이 기존 PST 항목을 보여 줘요. 이 한계는 관계망이 후보 단위로 추출되지 않아서 생겨요.

## 서버 파이프라인

GitHub Actions(`.github/workflows/pipeline.yml`)가 새 자료를 모아 `public/data/pipeline.json`에만 써요. 기존 데이터 파일은 바꾸지 않아요.

- **주기:** 매주 월요일 03:00(한국 시각) + Actions 탭의 수동 실행(Run workflow).
- **순서:** 수집 → URL 중복 제거 → 후보별 월별 건수 → 화면과 같은 탐지·공개 기준 규칙으로 판정 → 커밋 → Vercel 배포.
- **화면:** 종합 대시보드의 "서버 파이프라인 최근 실행" 줄과 실행 기록.

| 출처 | 모으는 것 | 실행당 요청 상한 |
|---|---|---|
| Hacker News (Algolia API) | 글 (URL 중복 제거) | 1,500 |
| GitHub 검색 API | 새 저장소 수 (후보당 첫 번째 검색어만) | 500 |
| Wikipedia 조회수 API | 영어 문서 일별 조회수 | 50 |

- **검색어:** `scripts/pipeline.mjs`의 `TERMS`와 `atlas.json`의 `monthlyPatterns`.
- **판정:** 탐지 규칙은 오픈소스·위키를 빼므로 상태를 바꿀 수 있는 건 Hacker News뿐이에요. 저장된 '개발자·기술 커뮤니티'가 이미 증가 중이면 두 번 세지 않아요. 판정 변화는 직전 실행(첫 실행은 저장 결과)과 비교한 참고값이고, 화면의 기존 판정은 그대로예요.
- **LLM:** PPSTE 추출 자리와 월 토큰 상한(0)만 있고 꺼져 있어요. 호출하는 코드는 없어요.
- **끄는 법:** GitHub → Actions → "서버 파이프라인" → ⋯ → Disable workflow.
- **로컬 실행:** `npm ci && node scripts/pipeline.mjs --sources=hn` (Node 24 이상)

## 관람 모드 (QR 접속용 휴대폰 화면)

주소 뒤에 `#/m`을 붙이면 관람 모드가 열려요. 휴대폰으로 첫 화면에 들어와도 자동으로 관람 모드로 바뀌어요.

| 탭 | 경로 | 내용 |
|---|---|---|
| 물어보기 | `#/m` | 첫 화면. 예시 질문 버튼, 대상 선택, 근거가 붙은 답변 |
| 기술 후보 | `#/m/c` | 34개 후보 카드 → 상세(공개 기준, 표현 상한, 근거, 출처) |
| 시점 재생 | `#/m/replay` | 시점 슬라이더 |
| 소개 | `#/m/about` | 시그널 아틀라스 한 장 요약 |

- 분석자 기능(근거 심사, 공개 승인, PST 네트워크 이동)은 보이지 않아요.
- **탐지와 답변은 Vercel 서버 함수에서 실행돼요. LLM 호출은 없어요.** 서버에 닿지 않으면 같은 규칙으로 브라우저에서 계산하고 화면에 표시해요.
- 발표자 화면에서는 주소 뒤에 `#/m`을 붙여 미리 볼 수 있어요.
- QR에는 `https://signal-atlas-kr.vercel.app/#/m`을 넣어요.

## 실행

```bash
npm install
npm run dev            # http://localhost:5173
```

Supabase 값이 없으면 `public/data`의 정적 파일로 화면이 뜹니다.

예전 로컬 서버 (지금 화면은 쓰지 않아요):

```bash
cd agent-server
pip install -r requirements.txt
uvicorn main:app --port 8000      # 기본 LLM_MODE=rule (비용 0원)
```


`LLM_MODE=openai`로 켜면 외부 LLM이 문장만 다듬고, 표현 상한보다 강한 단어가 생기면 코드가 원래 문장으로 되돌립니다.

## Supabase 연결 (무료 플랜)

1. https://supabase.com 가입 → **New project** (Region: Northeast Asia (Seoul))
2. 왼쪽 **SQL Editor** → `supabase/schema.sql` 내용을 붙여 넣고 **Run**
3. **Project Settings → API**에서 Project URL, `anon` 키, `service_role` 키 복사
4. 프로젝트 폴더에 `.env.local` 만들기 (`.env.example` 참고)
   ```
   VITE_SUPABASE_URL=...
   VITE_SUPABASE_ANON_KEY=...
   SUPABASE_SERVICE_ROLE_KEY=...
   ```
   `service_role` 키에는 절대 `VITE_`를 붙이지 마세요 (브라우저로 새어 나갑니다).
5. `npm run db:seed` → 데이터 올리기
6. **Authentication → Sign In / Providers**에서 **Allow new users to sign up**을 끄기 (공개 배포본은 가입이 필요 없어요)
7. `npm run dev` → 개발자 도구 Network 탭에 `supabase.co` 요청이 성공(200)으로 보이면 연결된 거예요

이미 예전 `schema.sql`로 만든 프로젝트라면 SQL Editor에서 `supabase/lock_writes.sql`을 한 번 실행하세요.

권한 규칙: 공개 배포본은 **읽기 전용**이에요. 브라우저(anon·로그인 사용자)는 어떤 테이블에도 쓰지 못하고, 데이터 적재는 `service_role` 키를 쓰는 `npm run db:seed`로만 해요. 화면에서 누른 분석자 결정(근거 판정·확정)은 그 브라우저(localStorage)에만 저장돼요. 추가 검색은 후보당 3회를 넘으면 DB가 거부합니다.

글꼴: Pretendard와 Tossface를 `public/fonts`에 넣어 우리 배포본에서 바로 받아요(외부 CDN 없음, 라이선스 파일 동봉).

무료 프로젝트는 7일 동안 쓰지 않으면 일시 정지됩니다. 발표 전날 한 번 열어 두세요. 읽기가 6초를 넘으면 정적 파일로 자동 전환됩니다.

## 데이터 다시 만들기

```bash
npm run data -- "<목업 HTML 경로>"
```

## 사례 A·B·C 원본 근거

`public/data/case_evidence.json`은 원본 작업물(`작업물_20261126/08_사례_기술발견`)의 `case_evidence.json`과 `사례_기술발견_4건.md`에서 옮긴 거예요. 다시 만들려면 아래처럼 실행해요.

```
python3 scripts/build_cases.py <case_evidence.json 경로> <사례_기술발견_4건.md 경로> <검수표_에이전트판정_사람확인용.xlsx 경로>
```

근거마다 검수표(1_사례근거)의 에이전트 판정 O/△/X가 붙어요. 원본에는 단계(언급·전망·실증·도입·확산) 판정이 없어서, 이 파일은 단계 판정에 쓰지 않아요. 단계 근거는 팀이 원문을 확인한 뒤 `public/data/추가_단계근거.csv`에 적어요.
