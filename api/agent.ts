// 시그널 아틀라스 조사 에이전트 (Vercel 서버리스 함수)
//   GET  /api/agent?op=health                    상태 확인 (검색 키·기록 저장소 연결 여부)
//   GET  /api/agent?op=actions                   최근 행동 기록
//   POST /api/agent?op=investigate {concept}     후보 하나를 실제로 조사
//
// 조사 순서: 근거 카드 읽기 → 공개 기준에서 빠진 근거 고르기 → 검색어 정하기 → 네이버 뉴스 실제 검색
//            → 결과 분류(단계 단서·발행처) → 다음 행동 결정 → 행동 기록
// 원칙: 에이전트는 단계를 스스로 올리지 않는다. 찾은 것은 '근거 후보'로만 내고, 사람이 확인해야 채택된다.
//       같은 후보는 하루 3회까지만 검색하고, 다 쓰면 사람에게 넘긴다.
//
// 환경변수 (모두 서버 전용, VITE_ 접두사 금지)
//   NAVER_CLIENT_ID, NAVER_CLIENT_SECRET          네이버 검색 API (없으면 검색 단계에서 멈추고 이유를 알려 준다)
//   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY       행동 기록 저장 (없으면 함수 메모리에만 잠시 남는다)
import { readFileSync } from "node:fs";
import { join } from "node:path";

type Req = { method?: string; query?: Record<string, string | string[] | undefined>; body?: unknown };
type Res = { status: (n: number) => Res; json: (b: unknown) => void; setHeader: (k: string, v: string) => void };
type StageEv = { stage: string };
type SourceStat = { actors?: number };
type Card = { concept: string; domain: string; source_types_present: number; stage_evidence: StageEv[]; sources: Record<string, SourceStat>; next_evidence_needed?: string | null };
export type Action = { candidate: string; tool: string; query: string; result: string; reason: string; created_at: string };
export type Hit = { title: string; url: string; publisher: string; date: string; stage: string; related: boolean };

const MAX_TRIES = 3;           // 후보당 하루 검색 횟수
const DAILY_LIMIT = 300;       // 전체 하루 검색 상한 (공개 주소라 API 한도 보호)

// ---------- 공통 규칙 (src/lib/expression.ts publicGate 와 같음) ----------
const STAGE_INDEX: Record<string, number> = { "계획·전망": 1, "기술화·실증": 2, "사업화·현장 운영": 3, "생산 규모 진술": 3, "산업화·확산": 4, "제도·허가": 2 };
const LADDER = ["단계 근거 없음", "계획·전망", "기술화·실증", "사업화·현장 운영", "산업화·확산"];
function gate(c: Card) {
  const actors = Math.max(0, ...Object.values(c.sources).filter((s) => s.actors != null).map((s) => s.actors as number));
  const level = Math.max(0, ...c.stage_evidence.map((s) => STAGE_INDEX[s.stage] ?? 0));
  const checks: [string, boolean][] = [["서로 다른 주체 3곳 이상", actors >= 3], ["출처 유형 2종 이상", c.source_types_present >= 2], ["실증 이상 단계 근거 1건 이상", level >= 2]];
  return { actors, level, checks };
}

let cards: Card[] | null = null;
function loadCards(): Card[] {
  if (!cards) cards = JSON.parse(readFileSync(join(process.cwd(), "public/data/workpack.json"), "utf8")).cards as Card[];
  return cards;
}

// ---------- 행동 기록: Supabase(있으면) 또는 함수 메모리 ----------
const memory: Action[] = [];
const db = () => (process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY ? { url: process.env.SUPABASE_URL.replace(/\/$/, ""), key: process.env.SUPABASE_SERVICE_ROLE_KEY } : null);
async function saveAction(a: Omit<Action, "created_at">): Promise<"db" | "memory"> {
  const d = db();
  if (d) {
    const r = await fetch(`${d.url}/rest/v1/agent_actions`, { method: "POST", headers: { apikey: d.key, Authorization: `Bearer ${d.key}`, "Content-Type": "application/json", Prefer: "return=minimal" }, body: JSON.stringify(a) });
    if (r.ok) return "db";
    console.warn("[agent] 기록 저장 실패", r.status, await r.text());
  }
  memory.unshift({ ...a, created_at: new Date().toISOString() });
  memory.length = Math.min(memory.length, 200);
  return "memory";
}
async function readActions(limit = 50): Promise<{ actions: Action[]; stored: "db" | "memory" }> {
  const d = db();
  if (d) {
    const r = await fetch(`${d.url}/rest/v1/agent_actions?select=candidate,tool,query,result,reason,created_at&order=created_at.desc&limit=${limit}`, { headers: { apikey: d.key, Authorization: `Bearer ${d.key}` } });
    if (r.ok) return { actions: (await r.json()) as Action[], stored: "db" };
  }
  return { actions: memory.slice(0, limit), stored: "memory" };
}
/** 오늘(한국 시간) 이 후보의 검색 횟수와 전체 검색 횟수 */
async function todayCounts(concept: string) {
  const start = new Date(Date.now() + 9 * 3600e3); start.setUTCHours(0, 0, 0, 0);
  const since = new Date(start.getTime() - 9 * 3600e3).toISOString();
  const d = db();
  let rows: Pick<Action, "candidate" | "tool">[] = memory.filter((a) => a.created_at >= since);
  if (d) {
    const r = await fetch(`${d.url}/rest/v1/agent_actions?select=candidate,tool&tool=eq.search&created_at=gte.${encodeURIComponent(since)}`, { headers: { apikey: d.key, Authorization: `Bearer ${d.key}` } });
    if (r.ok) rows = (await r.json()) as Pick<Action, "candidate" | "tool">[];
  }
  const searches = rows.filter((a) => a.tool === "search");
  return { mine: searches.filter((a) => a.candidate === concept).length, all: searches.length };
}

// ---------- 검색과 분류 ----------
const clean = (s: string) => s.replace(/<[^>]+>/g, "").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#39;|&apos;/g, "'").trim();
const terms = (concept: string) => concept.replace(/\(.*?\)/g, " ").split(/[\s·–\-]+/).filter((w) => w.length >= 2);
const norm = (s: string) => s.replace(/[\s·–\-]/g, "").toLowerCase();

/** 기사 문장으로 단계를 짐작한다. 앞으로의 일(예정·계획·목표)을 말하면 '계획·전망'으로 낮춰 잡는다 (과장 방지). */
function stageHint(text: string): string {
  if (/예정|계획|추진|목표|전망|검토|MOU|업무협약|협약 체결/.test(text)) return "계획·전망";
  if (/양산|대량 생산|전국 확대|확산/.test(text)) return "산업화·확산";
  if (/상용화|도입|출시|공급 계약|납품|운영 개시|서비스 시작|수주/.test(text)) return "사업화·현장 운영";
  if (/실증|시범|시연|테스트|검증|개발 완료|공개/.test(text)) return "기술화·실증";
  return "판단 보류";
}

/** 빠진 근거별 검색어 3가지. 시도할 때마다 다음 검색어로 바꾼다. */
function plan(c: Card, missing: string | null) {
  const name = c.concept.replace(/\(.*?\)/g, "").replace(/–/g, " ").trim();
  if (missing === "서로 다른 주체 3곳 이상") return { tool: "search_other_actors", reason: "한 주체만 반복 언급됨 → 다른 기관·기업의 사례를 찾는다", queries: [`${name} 도입`, `${name} 공급 계약`, `${name} 협력`] };
  if (missing === "실증 이상 단계 근거 1건 이상") return { tool: "search_stage_evidence", reason: "단계 근거가 실증에 못 미침 → 실증·시범 운영 기사를 찾는다", queries: [`${name} 실증`, `${name} 시범 운영`, `${name} 상용화`] };
  if (missing === "출처 유형 2종 이상") return { tool: "search_other_sources", reason: "출처 유형이 한 가지뿐 → 언론 보도에서 교차 확인한다", queries: [`${name}`, `${name} 기술`, `${name} 개발`] };
  return { tool: "search_next_evidence", reason: c.next_evidence_needed ? `공개 기준은 충족 → 다음에 필요한 근거 '${c.next_evidence_needed}'를 찾는다` : "공개 기준은 충족 → 최신 도입 사례로 근거를 보강한다", queries: [`${name} 도입 사례`, `${name} 실증 결과`, `${name} 상용화`] };
}

type RawHit = Hit & { _text: string };
async function naverNews(query: string): Promise<RawHit[] | null> {
  const id = process.env.NAVER_CLIENT_ID, secret = process.env.NAVER_CLIENT_SECRET;
  if (!id || !secret) return null;
  const r = await fetch(`https://openapi.naver.com/v1/search/news.json?query=${encodeURIComponent(query)}&display=20&sort=date`, { headers: { "X-Naver-Client-Id": id, "X-Naver-Client-Secret": secret } });
  if (!r.ok) {
    const why = await r.json().then((x) => { const e = x as { errorCode?: string; errorMessage?: string }; return `${e.errorCode ?? ""} ${e.errorMessage ?? ""}`.trim(); }).catch(() => "");
    throw new Error(`네이버 검색 실패 (${r.status}${why ? " · " + why : ""})` + (r.status === 401 || r.status === 403 ? " → 키 값이 맞는지, 네이버 애플리케이션 '사용 API'에 검색이 들어 있는지 확인하세요." : ""));
  }
  const { items } = await r.json() as { items: { title: string; originallink: string; link: string; description: string; pubDate: string }[] };
  return items.map((it) => {
    const url = it.originallink || it.link, title = clean(it.title), text = title + " " + clean(it.description);
    let publisher = ""; try { publisher = new URL(url).hostname.replace(/^www\./, ""); } catch { /* 주소가 이상하면 비워 둔다 */ }
    const d = new Date(it.pubDate);
    return { title, url, publisher, date: isNaN(+d) ? "" : new Date(+d + 9 * 3600e3).toISOString().slice(0, 10), stage: stageHint(text), related: false, _text: text };
  });
}

async function investigate(concept: string) {
  const c = loadCards().find((x) => x.concept === concept);
  if (!c) return { status: 404, body: { error: "후보 없음" } };
  const steps: { name: string; detail: string }[] = [];
  const g = gate(c), missing = g.checks.find(([, ok]) => !ok)?.[0] ?? null;
  steps.push({ name: "근거 카드 읽기", detail: `주체 하한 ${g.actors}곳 · 출처 ${c.source_types_present}종 · 최고 단계 '${LADDER[g.level]}'` });
  const p = plan(c, missing);
  steps.push({ name: "빠진 근거 판단", detail: missing ? `'${missing}' 미충족 → ${p.reason}` : p.reason });

  const used = await todayCounts(c.concept);
  if (used.mine >= MAX_TRIES) {
    const stored = await saveAction({ candidate: c.concept, tool: "handoff", query: "-", result: "사람에게 넘김", reason: `오늘 추가 검색 ${MAX_TRIES}회 소진` });
    steps.push({ name: "다음 행동", detail: `오늘 ${MAX_TRIES}회를 모두 써서 사람에게 넘깁니다.` });
    return { status: 200, body: { status: "handoff", candidate: c.concept, tries: used.mine, maxTries: MAX_TRIES, steps, hits: [], stored } };
  }
  if (used.all >= DAILY_LIMIT) return { status: 429, body: { status: "limit", candidate: c.concept, steps, error: "오늘 전체 검색 한도를 넘었습니다. 내일 다시 시도하세요." } };

  const query = p.queries[used.mine % p.queries.length];
  steps.push({ name: "검색어 결정", detail: `${used.mine + 1}번째 시도 · "${query}" (네이버 뉴스, 최신순 20건)` });
  const raw = await naverNews(query);
  if (!raw) {
    steps.push({ name: "네이버 뉴스 검색", detail: "검색 키(NAVER_CLIENT_ID·SECRET)가 서버에 없어 검색하지 못했습니다." });
    return { status: 200, body: { status: "no_key", candidate: c.concept, tries: used.mine, maxTries: MAX_TRIES, steps, hits: [], stored: db() ? "db" : "memory" } };
  }
  const want = terms(c.concept).map(norm);
  const hits: Hit[] = raw.map(({ _text, ...h }) => ({ ...h, related: want.length > 0 && want.every((w) => norm(_text).includes(w)) }));
  const related = hits.filter((h) => h.related);
  const publishers = [...new Set(related.map((h) => h.publisher).filter(Boolean))];
  const strong = related.filter((h) => (STAGE_INDEX[h.stage] ?? 0) >= 2);
  steps.push({ name: "네이버 뉴스 검색", detail: `기사 ${hits.length}건 수집 · 후보 이름이 모두 들어간 관련 기사 ${related.length}건` });
  steps.push({ name: "결과 분류", detail: `발행처 ${publishers.length}곳 · 실증 이상 단서 ${strong.length}건 · 계획·전망 ${related.filter((h) => h.stage === "계획·전망").length}건` });

  const found = missing === "서로 다른 주체 3곳 이상" ? publishers.length >= 2 : missing === "출처 유형 2종 이상" ? related.length > 0 : strong.length > 0;
  const tries = used.mine + 1;
  const next = found ? `근거 후보 ${missing === "서로 다른 주체 3곳 이상" ? publishers.length + "곳" : (missing === "출처 유형 2종 이상" ? related.length : strong.length) + "건"}을 찾았습니다 → 사람 검토 대기 (단계는 자동으로 올리지 않음)`
    : tries < MAX_TRIES ? `조건에 맞는 근거가 없습니다 → 다음 시도에서 검색어를 바꿉니다 (${tries}/${MAX_TRIES})`
    : `${MAX_TRIES}회 모두 못 찾았습니다 → 사람에게 넘깁니다`;
  steps.push({ name: "다음 행동", detail: next });
  const stored = await saveAction({ candidate: c.concept, tool: "search", query, result: `${p.tool}: 관련 ${related.length}건 / 수집 ${hits.length}건${found ? " · 검토 대기" : ""}`, reason: p.reason });
  if (!found && tries >= MAX_TRIES) await saveAction({ candidate: c.concept, tool: "handoff", query: "-", result: "사람에게 넘김", reason: `추가 검색 ${MAX_TRIES}회에도 근거 없음` });
  return { status: 200, body: { status: found ? "review" : tries >= MAX_TRIES ? "handoff" : "searched", candidate: c.concept, tool: p.tool, query, tries, maxTries: MAX_TRIES, steps, hits: [...related, ...hits.filter((h) => !h.related)].slice(0, 10), stored } };
}

export default async function handler(req: Req, res: Res) {
  res.setHeader("Cache-Control", "no-store");
  const op = String(req.query?.op ?? "health");
  try {
    if (op === "health") return res.status(200).json({ ok: true, search: Boolean(process.env.NAVER_CLIENT_ID && process.env.NAVER_CLIENT_SECRET), store: db() ? "db" : "memory", cards: loadCards().length, maxTries: MAX_TRIES });
    if (op === "actions") return res.status(200).json(await readActions());
    if (op === "investigate") {
      if (req.method !== "POST") return res.status(405).json({ error: "POST로 보내 주세요" });
      const body = (typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body ?? {}) as { concept?: string };
      if (!body.concept) return res.status(400).json({ error: "concept가 필요합니다" });
      const r = await investigate(body.concept);
      return res.status(r.status).json(r.body);
    }
    return res.status(404).json({ error: "알 수 없는 op" });
  } catch (e) {
    return res.status(500).json({ status: "error", error: e instanceof Error ? e.message : String(e) });
  }
}
