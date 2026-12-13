// 목업 화면 스크립트의 공통 계산을 그대로 옮긴 것 (후보 판정·공개 기준·월별 관측)
/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Card, CandidateCases, Mock, Workpack, CaseEvidence } from "../lib/types";
import { S, saveLS, setS, VERDICT_KEY, type Stamp } from "./store.js";

export type Any = any;

/** scripts/extract_mockup.cjs 가 뽑은 목업 데이터 상수 (public/data/atlas.json) */
export interface AtlasExtra {
  routeReview: Record<string, Any>; monthlyActual: { uncertain: Record<string, boolean[]>; months: string[]; sources: string[]; coverage: number[][]; counts: Record<string, (number | null)[][]> };
  citedRelations: Record<string, Any[]>; snapshots: Record<string, Snapshot>; securityEvents: [string, string, string][];
  criteria: string[]; evidenceStages: string[]; pathLabels: Record<string, string>;
  peerOptions: Record<string, string[]>; peerRecords: Record<string, Any>; matchReasons: Record<string, Any>;
  evidenceSources: Record<string, Any>; sourceEvidence: Record<string, Any>; halfYearCounts: Record<string, Any>;
  monthlyCounts: Record<string, Any>; monthlyPatterns: Record<string, Any>; guideContexts: Record<string, Any>;
  signalGate: Record<string, Any>; signalQuadrant: Record<string, Any>; signalSteps: Any[]; quarterCorpus: Record<string, Any>;
  pstNodes: Record<string, Any>; flowSteps: string[];
  TASKS: Any[]; COLS: Any[]; ST: Record<string, Any>; PRI: Record<string, Any>; REASONS: Record<string, Any>;
  [k: string]: Any;
}
export interface Snapshot { paths: string[]; checks: boolean[]; stage: string; rec: string; why: string }
export interface Brief { card: Card; level: number; actors: number; entry: Any }
export interface Ctx {
  pack: Workpack; flow: CandidateCases; A: AtlasExtra; mock: Mock; briefs: Brief[];
  cases?: Record<string, CaseEvidence>; pstDoc: string; source: "supabase" | "static";
}

export const nf = (n: number | string) => Number(n).toLocaleString("ko-KR");

export const isUrl = (u?: string) => /^https?:\/\//i.test(u || "");

export function makeBriefs(pack: Workpack, flow: CandidateCases, A: AtlasExtra): Brief[] {
  return pack.cards.map((card) => {
    const records = card.stage_evidence || [];
    const level = Math.max(0, ...records.map((e) => A.evidenceStages.indexOf(e.stage)));
    const sources = Object.values(card.sources) as Any[];
    // 계정 수까지 센 값이라 독립 기관 수로 쓰지 않는다 (공개 기준은 verifiedIssuers)
    const actors = Math.max(0, ...sources.map((s) => s.actors || 0));
    const entry = flow.cases.find((item) => item.term === card.concept);
    return { card, level, actors, entry };
  });
}

export function historyLabel(h: Any) {
  if (!h.first) return "B 결합 시점 미확정";
  return (h.first >= "2026-08-01" ? "B 최초 관측 · " : "선행 결합 · ") + h.first;
}

export type IssuerDoc = { name: string; url: string; original: string; date?: string; title?: string };
/** 목업 issuerDocs: 단계 근거와 기업·기관 발표 원문을 주소 기준으로 한 번씩 */
export function issuerDocs(c: Card): IssuerDoc[] {
  const unique = new Map<string, IssuerDoc>();
  const examples = ["기업 공식 발표", "공식기관"].flatMap((k) => (c.sources as Any)[k]?.examples || []);
  for (const d of [...(c.stage_evidence || []), ...examples] as Any[]) {
    const name = String(d.publisher || d.actor || "").trim();
    if (!name || !isUrl(d.url)) continue;
    let url: string;
    try {
      const parsed = new URL(d.url); parsed.hash = "";
      for (const k of [...parsed.searchParams.keys()]) if (/^(utm_|fbclid|gclid)/i.test(k)) parsed.searchParams.delete(k);
      url = parsed.href.replace(/\/$/, "");
    } catch { continue; }
    if (!unique.has(url)) unique.set(url, { name, url, original: d.url, date: d.date, title: d.claim || d.title || d.action });
  }
  return [...unique.values()];
}
/** 목업 verifiedIssuers: 분석자가 확인한 원문의 서로 다른 기관명 (SNS 계정 수 제외) */
export function verifiedIssuers(c: Card, links: string[] | undefined = S.verifiedLinks[c.concept]) {
  const names = new Set<string>();
  for (const d of issuerDocs(c)) if (Array.isArray(links) && links.includes(d.url)) names.add(d.name.normalize("NFKC").toLowerCase().replace(/[\s.·,()]/g, ""));
  return [...names];
}

export function assessment(A: AtlasExtra, b: Brief): Snapshot {
  const f = A.snapshots[b.card.concept], rr = A.routeReview[b.card.concept], history = rr?.history;
  return f || {
    paths: rr?.paths || Object.keys(b.entry?.paths || {}),
    checks: [verifiedIssuers(b.card).length >= 3, b.card.source_types_present >= 2, b.level >= 2],
    stage: !b.level && b.card.stage_evidence?.length ? "근거 있음 · 단계 미분류" : A.evidenceStages[b.level],
    rec: history ? (rr.paths.length ? "탐지 경로 확인" : "경로 판정 보류") : (b.entry?.rec || "판정 미기재"),
    why: history ? historyLabel(history) + " · " + (history.problem || history.note) : b.entry?.why || b.card.next_evidence_needed || "독립된 단계 근거를 더 확인해야 합니다.",
  };
}

export function monthValues(A: AtlasExtra, name: string, src: number): (number | null)[] {
  const rows = A.monthlyActual.counts[name];
  if (!rows) return A.monthlyActual.months.map(() => null);
  if (src >= 0) return rows[src];
  return A.monthlyActual.months.map((_, i) => {
    const observed = rows.map((row) => row[i]).filter((n): n is number => n !== null);
    return observed.length ? observed.reduce((s, n) => s + n, 0) : null;
  });
}
export function isLowerBound(A: AtlasExtra, name: string, src: number, i: number) {
  return (src < 0 || A.monthlyActual.sources[src] === "채용공고") && Boolean(A.monthlyActual.uncertain[name]?.[i]);
}

/** 목업 scanCandidate: 오픈소스·앱·위키를 뺀 출처 중 전반 1건 이상, 후반 3건 이상이면서 늘어난 출처를 센다 */
export function scanCandidate(A: AtlasExtra, b: Brief, index: number) {
  const paths = assessment(A, b).paths;
  const sources = Object.entries(b.card.halves).filter(([name]) => name !== "위키 조회수" && !name.startsWith("오픈소스") && name !== "앱 출시");
  const rising = sources.filter(([, p]) => p[0] > 0 && p[1] >= 3 && p[1] > p[0]).sort(([, l], [, r]) => (r[1] - r[0]) - (l[1] - l[0]));
  const status: "priority" | "watch" | "pending" = !paths.length ? "pending" : rising.length >= 2 ? "priority" : "watch";
  return { index, card: b.card, paths, rising, status };
}
export type RevRow = { b: Brief; c: Card; i: number; a: Snapshot; pre: number; post: number; level: number; score: number; rise: number; priority: "priority" | "watch" | "pending"; pass: number };
const REV_LEVEL: Record<string, number> = { "AI 에이전트 보안": 2, "양자컴퓨팅": 3, "피지컬 AI": 0, "AI 데이터센터 전력–원전": 1 };
/** 목업 revRows: 종합 대시보드·기술 후보 목록·아틀라스 탐지가 같이 쓰는 검토 순서 */
export function reviewRows(ctx: Ctx): RevRow[] {
  return ctx.briefs.map((b, i) => {
    const a = assessment(ctx.A, b), c = b.card, scan = scanCandidate(ctx.A, b, i);
    const [pre, post] = Object.entries(c.halves).filter(([k]) => !k.startsWith("오픈소스") && !["앱 출시", "위키 조회수"].includes(k)).reduce(([x, y], [, [v, w]]) => [x + v, y + w], [0, 0]);
    const level = REV_LEVEL[c.concept] ?? b.level;
    return { b, c, i, a, pre, post, level, score: (post - pre) / (pre + post || 1), rise: scan.rising.length, priority: scan.status, pass: a.checks.filter(Boolean).length };
  }).sort((u, v) => Number(!!v.a.paths.length) - Number(!!u.a.paths.length) || v.rise - u.rise || v.post - v.pre - (u.post - u.pre));
}
/* ── 근거 검토 판정 (목업 reviewPanel 주변 함수) ── */
export const VNAMES: Record<string, string> = { "O": "적합", "△": "부분 적합", "X": "부적합" };
export const vshort = (g: string) => VNAMES[g] ? g + " " + VNAMES[g] : "미검토";
export const stamped = (id: number): Stamp => S.registry.entries[id] || { grade: VNAMES[S.decisions[id]] ? S.decisions[id] : "", note: "", target: -1 };
export type EvRow = { id: number; group: string; title: string; ai: string; why: string; excerpt: string; url: string; siblings: number[]; contrast: number[]; related: number[]; suggested: number; signals: string[]; different: boolean };
const evCache = new WeakMap<Workpack, EvRow[]>();
/** 목업 reviewRows: 검토 기록마다 판정 차이·관련 후보를 계산 */
export function evidenceRows(ctx: Ctx): EvRow[] {
  const pack = ctx.pack, hit = evCache.get(pack);
  if (hit) return hit;
  const urls = pack.cards.map((c) => new Set([...(c.stage_evidence || []), ...Object.values(c.sources).flatMap((x: Any) => x.examples || [])].map((x: Any) => x.url).filter(Boolean)));
  const alias: [RegExp, number][] = [[/physical ai/i, 13], [/agent(ic)? security|secure ai agents/i, 12], [/quantum error correction/i, 30], [/quantum hardware|quantum processors/i, 3], [/저궤도 위성/, 21], [/ai data centers/i, 14]];
  const reviews = pack.reviews as unknown as string[][];
  const rows = reviews.map((r, id) => {
    const [sourceGroup, title, ai, why, excerpt, url] = r;
    const group = sourceGroup === "KISTI 후속" ? "후속 관측" : sourceGroup;
    const siblings = reviews.flatMap((v, j) => j !== id && url && v[5] === url ? [j] : []);
    const shared = siblings.some((j) => reviews[j][2] !== ai);
    const contrast = reviews.flatMap((v, j) => title && url && v[5] && v[5] !== url && v[1].trim().toLowerCase() === title.trim().toLowerCase() && v[2] !== ai ? [j] : []);
    const text = [title, why, excerpt].join(" ").toLowerCase();
    const named = pack.cards.flatMap((c, i) => text.includes(c.concept.toLowerCase()) ? [i] : []);
    const byUrl = urls.flatMap((set, i) => set.has(url) ? [i] : []);
    const related = [...new Set([...named, ...alias.filter(([pat]) => pat.test(title)).map(([, i]) => i), ...byUrl])];
    const signals: string[] = [];
    if (shared) signals.push("동일 원문 판정 차이");
    if (contrast.length) signals.push("출처 간 판정 차이");
    if (ai === "△") signals.push("부분 적합");
    if (group === "사례 근거" && (!excerpt.trim() || /발췌가 비어|발췌 없음/.test(why))) signals.push("발췌 부족");
    if (/중복|혼입/.test(why)) signals.push("중복·혼입 의심");
    return { id, group, title: title || why || ("검토 기록 " + (id + 1)), ai, why, excerpt, url, siblings, contrast, related, suggested: related.length === 1 ? related[0] : -1, signals, different: shared || contrast.length > 0 };
  });
  evCache.set(pack, rows);
  return rows;
}
export function manualState(i: number) {
  const rows = Object.values(S.registry.entries).filter((x) => x.target === i && x.grade);
  const bad = rows.filter((x) => x.grade === "X").length, partial = rows.filter((x) => x.grade === "△").length;
  return { rows, bad, partial, blocked: !!(bad || partial), good: rows.length - bad - partial };
}
/** 확정 당시의 판정 기록 서명. 기존 평가가 없는 후보는 확인한 기관 원문도 함께 묶는다 */
export function reviewSig(ctx: Ctx, i: number) {
  const reviews: unknown[][] = Object.entries(S.registry.entries).filter(([, x]) => x.target === i && x.grade).map(([id, x]) => [id, x.grade]);
  const name = ctx.pack.cards[i].concept;
  if (!ctx.A.snapshots[name]) reviews.push(["기관 원문", ...(S.verifiedLinks[name] || [])]);
  return JSON.stringify(reviews);
}
/** 확정 당시와 판정 기록이 같을 때만 확정으로 본다 */
export function confirmed(ctx: Ctx, i: number) {
  const flag = S.approved[ctx.pack.cards[i].concept];
  return flag === true ? reviewSig(ctx, i) === "[]" : !!flag && flag === reviewSig(ctx, i);
}
export function needsAttention(ctx: Ctx, x: EvRow) {
  if (x.signals.length) return true;
  return x.suggested >= 0 && assessment(ctx.A, ctx.briefs[x.suggested]).checks.filter(Boolean).length === 2;
}
export const priorityCount = (ctx: Ctx) => evidenceRows(ctx).filter((x) => needsAttention(ctx, x) && !stamped(x.id).grade).length;
export function saveRegistry(entries: Record<string, Stamp>, log: typeof S.registry.log) {
  const next = { entries, log: log.slice(-300) };
  if (!saveLS(VERDICT_KEY, next)) return false;
  setS({ registry: next });
  return true;
}
export function labelFor(ctx: Ctx, b: Brief) {
  const i = ctx.briefs.indexOf(b), m = manualState(i);
  if (m.bad) return "공개 보류";
  if (m.partial) return "재검토";
  if (!assessment(ctx.A, b).checks.every(Boolean)) return "근거 보완";
  return confirmed(ctx, i) ? "분석자 확정" : "확정 대기";
}
