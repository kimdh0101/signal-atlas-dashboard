// 서버 파이프라인: 수집 → URL 중복 제거 → 월별 집계 → 탐지·공개 기준 판정 → public/data/pipeline.json
// 실행: node scripts/pipeline.mjs [--sources=hn,github,wiki]   (Node 24 이상, GITHUB_TOKEN이 있으면 빨라져요)
// 기존 데이터 파일은 읽기만 해요.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { registerHooks } from "node:module";

// src·api는 번들러 방식 경로(.js 또는 확장자 없음)를 쓴다 → Node에서는 .ts 파일로 찾아 준다
registerHooks({
  resolve(spec, context, next) {
    if (spec.startsWith(".")) {
      const url = new URL(spec.replace(/\.js$/, "") + ".ts", context.parentURL);
      if (existsSync(url)) return next(url.href, context);
    }
    return next(spec, context);
  },
});
const { assessment, makeBriefs, scanCandidate } = await import("../src/atlas/core.ts");
const { serverCtx } = await import("../api/_ctx.ts");

const OUT = "public/data/pipeline.json";
const MAX_REQUESTS = { hn: 1500, github: 500, wiki: 50 }; // 출처별 실행당 요청 상한
// PPSTE 추출(LLM) 자리. 꺼져 있고 호출하는 코드도 없다. 켤지는 팀이 정한다.
export const LLM = { enabled: false, monthlyTokenCap: 0 };
export const extractPpste = (_chunks) => null;

// 후보별 [영어 위키백과 문서, 영어 검색어…]. 검색어를 비운 후보는 atlas.json monthlyPatterns의 영어 표현을 쓴다.
const TERMS = {
  "휴머노이드 로봇": ["Humanoid_robot"], "전고체 전지": ["Solid-state_battery", "solid-state battery"],
  "AI 에이전트": ["AI_agent"], "양자컴퓨팅": ["Quantum_computing", "quantum computing"],
  "고대역폭 메모리": ["High_Bandwidth_Memory", "high bandwidth memory"], "위성 관측영상": ["Satellite_imagery", "satellite imagery"],
  "핵융합 에너지": ["Fusion_power", "fusion energy"], "그린수소": ["Green_hydrogen", "green hydrogen"],
  "위성통신": ["Communications_satellite", "satellite communication"], "OLED 디스플레이": ["OLED", "OLED display"],
  "소형모듈원자로": ["Small_modular_reactor", "small modular reactor"], "초전도 소재": ["Superconductivity", "superconductor"],
  "AI 에이전트 보안": ["Prompt_injection"], "피지컬 AI": [""],
  "AI 데이터센터 전력–원전": ["Data_center", '"nuclear power" AI'], "디지털 트윈": ["Digital_twin", "digital twin"],
  "코딩 에이전트": ["AI-assisted_software_development"], "에이전트 장기 메모리": ["Retrieval-augmented_generation"],
  "로보택시": ["Robotaxi"], "패스키 등 비밀번호 없는 인증": ["Passkey"],
  "AI 추론 칩": ["Neural_processing_unit", "inference chip"], "저궤도 위성 인터넷": ["Satellite_internet_constellation", "satellite internet"],
  "페로브스카이트 태양전지": ["Perovskite_solar_cell", "perovskite solar"], "뉴로모픽·인메모리 컴퓨팅": ["Neuromorphic_computing", "neuromorphic"],
  "의료영상 AI 판독": ["Computer-aided_diagnosis", '"medical imaging" AI'], "원격진료": ["Telehealth", "telemedicine"],
  "나트륨이온 전지": ["Sodium-ion_battery", "sodium-ion battery"], "배터리 재활용": ["Battery_recycling", "battery recycling"],
  "양자내성 인증·서명": ["Post-quantum_cryptography"], "그래핀 소재": ["Graphene", "graphene"],
  "양자 오류 정정": ["Quantum_error_correction", "quantum error correction"], "양자점 큐비트": ["Spin_qubit_quantum_computer", "quantum dot qubit"],
  "전자 환자기록(ePA)": ["Electronic_health_record", "electronic health record"], "궤도 태양광 반사경": ["Space_mirror", "space mirror"],
};

const started = Date.now(), now = new Date(started);
const monthStart = (n) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + n, 1));
// 끝난 12개월 + 이번 달(부분). 판정의 전반·후반은 끝난 12개월만 쓴다.
const MONTHS = Array.from({ length: 13 }, (_, i) => ({ from: monthStart(i - 12), to: monthStart(i - 11) }));
const since = new Date(started - 7 * 864e5); // 주 1회 실행이므로 "새 관측" = 최근 7일
const ymd = (d) => d.toISOString().slice(0, 10);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const stats = Object.fromEntries(Object.keys(MAX_REQUESTS).map((k) => [k, { requests: 0, items: 0, fresh: 0, ms: 0, errors: [], failStreak: 0 }]));
const token = process.env.GITHUB_TOKEN;
async function get(source, url, gap, headers = {}) {
  const s = stats[source];
  if (s.failStreak >= 5) throw new Error("연속 실패로 중단");
  for (let attempt = 0; ; attempt++) {
    if (s.requests >= MAX_REQUESTS[source]) throw new Error("요청 상한 도달");
    s.requests++;
    await sleep(gap);
    const res = await fetch(url, { headers: { "User-Agent": "signal-atlas-pipeline/1.0", ...headers }, signal: AbortSignal.timeout(20000) });
    if (res.ok) { s.failStreak = 0; return res.json(); }
    if (attempt < 2 && [403, 429, 502, 503].includes(res.status)) {
      const reset = Number(res.headers.get("x-ratelimit-reset")) * 1000 - Date.now();
      await sleep(Math.min(90000, Math.max(Number(res.headers.get("retry-after")) * 1000 || 0, reset || 0, 5000) + 1000));
      continue;
    }
    s.failStreak++;
    const error = new Error("HTTP " + res.status);
    error.status = res.status;
    throw error;
  }
}

const urlKey = (u) => u.replace(/^https?:\/\/(www\.)?/i, "").replace(/([?&])(utm_[^&]*|ref=[^&]*)/g, "$1").replace(/[?&]+$|\/$/g, "");
// 검색어에 따옴표가 있으면 그대로(낱말 조합), 없으면 전체를 한 구절로 찾는다
const phrase = (term) => (term.includes('"') ? term : `"${term}"`);
/** 1,000건이 넘는 구간은 반으로 나눠 다시 받는다 */
async function hnRange(term, a, b) {
  const q = new URLSearchParams({ query: phrase(term), tags: "story", hitsPerPage: "1000", advancedSyntax: "true", typoTolerance: "false", queryType: "prefixNone", ignorePlurals: "true", numericFilters: `created_at_i>=${a},created_at_i<${b}` });
  const r = await get("hn", "https://hn.algolia.com/api/v1/search_by_date?" + q, 150);
  if (r.nbHits <= r.hits.length || b - a < 7200) return r.hits;
  const mid = Math.floor((a + b) / 2);
  return [...await hnRange(term, a, mid), ...await hnRange(term, mid, b)];
}
async function hn(terms) {
  const seen = new Set(), actors = new Set(), monthly = [];
  let fresh = 0;
  for (const { from, to } of MONTHS) {
    let n = 0;
    for (const term of terms) for (const h of await hnRange(term, from / 1000, Math.min(to, now) / 1000 | 0)) {
      const key = h.url ? urlKey(h.url) : h.objectID;
      if (seen.has(key)) continue;
      seen.add(key); actors.add(h.author); n++;
      if (h.created_at_i * 1000 >= since) fresh++;
    }
    monthly.push(n);
  }
  return { monthly, actors: actors.size, fresh };
}

// 저장소 주소는 겹치지 않으므로 total_count가 곧 중복 없는 건수. 검색어는 첫 번째만 쓴다(요청 상한).
const githubSearch = (term, created, per) => get("github",
  "https://api.github.com/search/repositories?" + new URLSearchParams({ q: `${phrase(term)} in:name,description created:${created}`, per_page: per }),
  token ? 2100 : 6500, { Accept: "application/vnd.github+json", ...(token && { Authorization: "Bearer " + token }) });
async function github([term]) {
  const actors = new Set(), monthly = [];
  for (const { from, to } of MONTHS) {
    const r = await githubSearch(term, `${ymd(from)}..${ymd(new Date(to - 1))}`, 100);
    if (r.incomplete_results) throw new Error("검색 결과 불완전");
    r.items.forEach((x) => actors.add(x.owner.login));
    monthly.push(r.total_count);
  }
  const r = await githubSearch(term, ">=" + since.toISOString().slice(0, 19) + "Z", 1);
  return { monthly, actors: actors.size, fresh: r.total_count };
}

/** 일별 조회수를 월별로 합친다. 문서가 아니므로 "새 관측"에 넣지 않는다. */
async function wiki(_terms, page) {
  const day = (d) => ymd(d).replaceAll("-", "");
  let r;
  try {
    r = await get("wiki", `https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia/all-access/user/${encodeURIComponent(page)}/daily/${day(MONTHS[0].from)}/${day(now)}`, 200);
  } catch (e) {
    if (e.status === 404) { stats.wiki.failStreak = 0; throw new Error("문서 없음: " + page); }
    throw e;
  }
  const monthly = MONTHS.map(({ from }) => r.items.filter((x) => x.timestamp.startsWith(day(from).slice(0, 6))).reduce((sum, x) => sum + x.views, 0));
  return { monthly };
}

const SOURCES = { hn, github, wiki };
const pick = process.argv.find((a) => a.startsWith("--sources="))?.slice(10).split(",") ?? Object.keys(SOURCES);
const ctx = serverCtx();
const englishPatterns = (name) => (ctx.A.monthlyPatterns[name] || "").split(",").map((t) => t.replaceAll("(s)", "").trim()).filter((t) => /^[\x20-\x7e]+$/.test(t)).slice(0, 3);
const found = ctx.pack.cards.map((card) => {
  const [page, ...own] = TERMS[card.concept] ?? [];
  return { page, terms: own.length ? own : englishPatterns(card.concept), data: {} };
});

// 출처끼리는 동시에, 한 출처 안에서는 차례대로 (속도 제한은 출처마다 따로다)
await Promise.all(pick.map(async (id) => {
  const t0 = Date.now(), s = stats[id];
  for (const [i, f] of found.entries()) {
    const concept = ctx.pack.cards[i].concept;
    try {
      if (id === "wiki" && !f.page) continue; // 영어 위키백과에 문서가 없는 후보
      if (id !== "wiki" && !f.terms.length) throw new Error("검색어 없음");
      const d = (f.data[id] = await SOURCES[id](f.terms, f.page));
      s.items += d.monthly.reduce((a, b) => a + b, 0); // 위키는 조회수
      s.fresh += d.fresh ?? 0;
    } catch (e) {
      s.errors.push(`${concept}: ${e.message}`);
    }
  }
  s.ms = Date.now() - t0;
}));
if (!found.some((f) => Object.keys(f.data).length)) {
  console.error("모든 출처가 실패해서 파일을 쓰지 않았어요.", Object.fromEntries(pick.map((id) => [id, stats[id].errors.slice(0, 3)])));
  process.exit(1);
}

// 판정: 화면과 같은 규칙 코드(scanCandidate·makeBriefs·assessment)를 복사본에 적용한다
const halves = (d) => d && [d.monthly.slice(0, 6), d.monthly.slice(6, 12)].map((m) => m.reduce((a, b) => a + b, 0));
const merged = structuredClone(ctx.pack);
merged.cards.forEach((card, i) => {
  const { hn: h, github: g } = found[i].data;
  // 저장된 값은 덮어쓰지 않는다. HN은 '개발자·기술 커뮤니티'의 일부라, 그 출처가 이미 증가 중이면 두 번 세지 않는다.
  const [a, b] = card.halves["개발자·기술 커뮤니티"] ?? [0, 0];
  if (h && !(a > 0 && b >= 3 && b > a)) card.halves["파이프라인 HN"] = halves(h);
  for (const [name, d] of [["파이프라인 HN", h], ["파이프라인 GitHub", g]]) if (d) card.sources[name] = { n: d.monthly.reduce((x, y) => x + y, 0), actors: d.actors };
});
const judge = (briefs, i) => ({ status: scanCandidate(ctx.A, briefs[i], i).status, checks: assessment(ctx.A, briefs[i]).checks.filter(Boolean).length });
const mergedBriefs = makeBriefs(merged, ctx.flow, ctx.A);

const prev = existsSync(OUT) ? JSON.parse(readFileSync(OUT, "utf8")) : null;
const changes = [];
const candidates = ctx.pack.cards.map((card, i) => {
  const stored = judge(ctx.briefs, i), result = judge(mergedBriefs, i);
  const before = prev?.candidates.find((c) => c.concept === card.concept)?.result ?? stored;
  if (before.status !== result.status || before.checks !== result.checks) changes.push({ concept: card.concept, from: before, to: result });
  const { data, terms, page } = found[i];
  return {
    concept: card.concept, terms, wikiPage: page,
    observed: Object.fromEntries(Object.entries(data).map(([id, d]) => [id, { ...d, ...(id !== "wiki" && { halves: halves(d) }) }])),
    stored, result,
  };
});

const sources = pick.map((id) => {
  const { failStreak, errors, ...s } = stats[id];
  return { id, ...s, cap: MAX_REQUESTS[id], errorCount: errors.length, errors: errors.slice(0, 10) };
});
const run = {
  ranAt: now.toISOString(), ms: Date.now() - started,
  fresh: sources.reduce((n, s) => n + s.fresh, 0), changes,
  sources: sources.map(({ id, requests, items, fresh, ms, errorCount }) => ({ id, requests, items, fresh, ms, errorCount })),
};
writeFileSync(OUT, JSON.stringify({
  ranAt: run.ranAt, since: since.toISOString(), months: MONTHS.map((m) => ymd(m.from).slice(0, 7)),
  note: "halves는 끝난 12개월의 전반·후반 6개월이며, 저장 자료(2025.11.21–2026.11.20)와 수집 범위가 달라요. 마지막 달은 부분 집계예요. wiki는 문서가 아닌 조회수예요.",
  llm: LLM, sources, candidates, runs: [run, ...(prev?.runs ?? [])].slice(0, 20),
}) + "\n");
console.log(JSON.stringify(run, null, 1));
for (const s of sources) if (s.errorCount) console.log(s.id, "오류", s.errorCount, s.errors);
