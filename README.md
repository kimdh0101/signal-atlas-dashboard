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
├─ agent-server/            로컬 전용 에이전트 서버 (FastAPI, 예전 구성)
└─ api/agent.ts             조사 에이전트 (Vercel 서버리스 함수, 배포본에서 실제 실행)
```

## 화면

| 메뉴 | 경로 | 내용 |
|---|---|---|
| 종합 대시보드 | `#/overview` | 요약 지표 4개, 관측 변화 × 발전 단계 그래프, 선택 후보, 분야별 검토 순서 |
| 기술 후보 목록 | `#/catalog` (`#/priority`, `#/all`) | 분야·공개 상태·경로 필터, CSV 저장, 후보 카드 |
| 후보 상세 | `#/detail/:번호` | 공개 기준, 월별 관측량, 출처 이동, 저장된 판정과 분석자 확정, 출처별 관측, PPSTE, 현장 근거 |
| 미래기술 탐지 | `#/candidates` | 아틀라스가 저장 자료로 34개 후보를 다시 살펴 우선 검토·계속 관찰·경로 보류로 제안 |
| 탐지 근거 점검 | `#/candidates/:번호` | 탐지 경로 A·B·C, 규칙 비교, 7가지 표현 비교 실험 |
| PST 네트워크 | `#/network`, `#/network/:번호` | 원본 네트워크 위에 후보 요약(문제·해결책·기술·목적)을 붙여 이동. 전체 보기·후보 중심·원본 연결, 항목 찾기 |
| 출처별 관측 지도 | `#/map` | 기술 × 출처 관측 건수 표(분야·정렬·방향), 숫자를 누르면 원문 예시 |
| 물어보기 | `#/ask/:번호` | 글로사와 후보별 대화, 답변 대상(학생·시민·정책 담당자) 전환, 새 대화·이전 대화 복원 |
| 근거 검토 | `#/review`, `#/review/:번호` | 검토 기록 215건에 O·△·X 판정을 남기고 후보에 연결. 부적합이 있으면 공개 보류, 부분 적합이 있으면 재검토 |
| 탐지 성능 검증 | `#/replay` (`#/replay/method`) | 기준월별 상위 50/200/1,000개 적중률, 적중·미적중 예시, 데이터 및 분석 방법 |

예전 주소 `#/field`는 기술 후보 목록, `#/tasks`는 미래기술 탐지, `#/method`는 탐지 성능 검증의 '데이터 및 분석 방법'으로 이동해요.
근거 검토 판정과 분석자 확정은 이 브라우저의 localStorage(`signal-atlas-verdicts-2`, `signal-atlas-publication-v1`)에만 저장돼요.

## 관람 모드 (QR 접속용 휴대폰 화면)

주소 뒤에 `#/m`을 붙이면 관람 모드가 열려요. 휴대폰으로 첫 화면에 들어와도 자동으로 관람 모드로 바뀌어요.

| 탭 | 경로 | 내용 |
|---|---|---|
| 물어보기 | `#/m` | 첫 화면. 예시 질문 버튼, 대상 선택, 근거가 붙은 답변 |
| 기술 후보 | `#/m/c` | 34개 후보 카드 → 상세(공개 기준, 표현 상한, 근거, 출처) |
| 시점 재생 | `#/m/replay` | 시점 슬라이더 |
| 소개 | `#/m/about` | 시그널 아틀라스 한 장 요약 |

- 분석자 기능(근거 심사, 공개 승인, PST 네트워크 이동)은 보이지 않아요.
- 물어보기는 서버를 거치지 않고 브라우저에서 규칙 기반으로 답해요. 그래서 여러 명이 동시에 접속해도 서버 부담이 없어요.
- 발표자 화면 오른쪽 위의 **📱 관람 모드** 버튼으로 미리 볼 수 있어요.
- QR에는 `https://signal-atlas-kr.vercel.app/#/m`을 넣어요.

## 실행

```bash
npm install
npm run dev            # http://localhost:5173
```

Supabase 값이 없으면 `public/data`의 정적 파일로 화면이 뜹니다.

조사 에이전트 (서버 실행):

`api/agent.ts`가 Vercel 서버에서 돌아가요. `npm run dev`에서도 같은 코드가 `/api/agent`로 실행돼요. 화면은 **미래기술 탐지 → 후보 선택(탐지 근거 점검 `#/candidates/번호`) → 조사 에이전트 · 서버 실행**이에요.

| 요청 | 하는 일 |
|---|---|
| `GET /api/agent?op=health` | 검색 키·기록 저장소 연결 상태 |
| `POST /api/agent?op=investigate` `{"concept":"…"}` | 근거 카드 읽기 → 빠진 근거 고르기 → 네이버 뉴스 검색 → 결과 분류 → 다음 행동 결정 → 기록 |
| `GET /api/agent?op=actions` | 최근 행동 기록 |

규칙: 찾은 기사는 근거 후보로만 내고 단계를 자동으로 올리지 않아요. 같은 후보는 하루(한국 시간) 3회까지 검색하고, 다 쓰면 사람에게 넘겨요. 전체 검색은 하루 300회까지예요.

Vercel 환경변수 (모두 서버 전용, `VITE_`를 붙이지 않음):

| 이름 | 없으면 |
|---|---|
| `NAVER_CLIENT_ID`, `NAVER_CLIENT_SECRET` | 검색 단계에서 멈추고 "검색 키 없음"을 보여 줘요 |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | 행동 기록이 서버 메모리에만 잠시 남아요 (재시작하면 사라짐, 3회 제한도 느슨해짐) |

예전 로컬 전용 에이전트 서버 (선택):

```bash
cd agent-server
pip install -r requirements.txt
uvicorn main:app --port 8000      # 기본 LLM_MODE=rule (비용 0원)
```

서버가 꺼져 있으면 물어보기 화면은 같은 규칙으로 브라우저에서 "오프라인 예시 답변"을 만듭니다.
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
7. `npm run dev` → 왼쪽 아래 "자료 출처"가 **Supabase**로 바뀌면 성공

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
