// 목업 화면 스크립트의 공통 계산을 그대로 옮긴 것 (후보 판정·공개 기준·월별 관측)
/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Card, CandidateCases, Mock, Workpack, CaseEvidence } from "../lib/types";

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
export interface Brief { card: Card; level: number; actors: number; enough: boolean; entry: Any }
export interface Ctx {
  pack: Workpack; flow: CandidateCases; A: AtlasExtra; mock: Mock; briefs: Brief[];
  cases?: Record<string, CaseEvidence>; pstDoc: string; source: "supabase" | "static";
}

export const nf = (n: number | string) => Number(n).toLocaleString("ko-KR");
// 후보 현황 맨 앞에 세울 사례 순서. 데스크톱과 관람 모드가 함께 쓴다.
const PRIORITY = ["AI 에이전트 보안", "양자컴퓨팅", "피지컬 AI", "AI 데이터센터 전력–원전", "코딩 에이전트"];
export const conceptRank = (concept: string) => PRIORITY.includes(concept) ? PRIORITY.indexOf(concept) : PRIORITY.length;

export const isUrl = (u?: string) => /^https?:\/\//i.test(u || "");

export function makeBriefs(pack: Workpack, flow: CandidateCases, A: AtlasExtra): Brief[] {
  return pack.cards.map((card) => {
    const records = card.stage_evidence || [];
    const level = Math.max(0, ...records.map((e) => A.evidenceStages.indexOf(e.stage)));
    const sources = Object.values(card.sources) as Any[];
    // 한 채널의 서로 다른 주체 수를 출처 전체의 보수적 하한으로 쓴다
    const actors = Math.max(0, ...sources.map((s) => s.actors || 0));
    const enough = actors >= 3 && card.source_types_present >= 2 && level >= 2;
    const entry = flow.cases.find((item) => item.term === card.concept);
    return { card, level, actors, enough, entry };
  });
}

export function historyLabel(h: Any) {
  if (!h.first) return "B 결합 시점 미확정";
  return (h.first >= "2026-08-01" ? "B 최초 관측 · " : "선행 결합 · ") + h.first;
}

export function assessment(A: AtlasExtra, b: Brief): Snapshot {
  const f = A.snapshots[b.card.concept], rr = A.routeReview[b.card.concept], history = rr?.history;
  return f || {
    paths: rr?.paths || Object.keys(b.entry?.paths || {}),
    checks: [b.actors >= 3, b.card.source_types_present >= 2, b.level >= 2],
    stage: A.evidenceStages[b.level],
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
