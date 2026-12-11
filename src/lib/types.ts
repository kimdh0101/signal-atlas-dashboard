// 목업에서 꺼낸 데이터의 모양. scripts/build_data.py 가 만든 JSON 과 맞춘다.
export type SrcKey = "corp" | "inst" | "dev" | "oss" | "sns" | "person" | "job";

export interface Source { key: SrcKey; emoji: string; name: string; short: string; since: string; color: string }
export interface Prediction {
  id: string; name: string; short: string; field: string; date: string; report: string;
  pre: number; post: number; outcome: string; outcomeName: string;
  termsThen: string[]; termsNow: { t: string; rel: string }[]; changedAt?: string; changeNote?: string;
}
export interface Evidence {
  id: string; pid: string; claim: string; date: string; src: SrcKey; kind: string; entity: string;
  indep: boolean; rel: string; stance: "support" | "oppose" | string; stage: number; term: string;
  title: string; quote: string; ai: string; aiWhy: string; human?: string;
}
export interface Claim { id: string; pid: string; text: string; owner: string; history: { d: string; who: string; t: string }[] }
export interface Candidate { id: string; term: string; ko: string; series: number[]; entities: number; tech: boolean; pid?: string }
export interface Concept { id: string; name: string; field: string; pid?: string; flags: string[]; d: Partial<Record<SrcKey, number[]>> }
export interface TaskQuery { q: string; src: string; scanned: number; hit: number; note: string; found?: Evidence }
export interface Task {
  id: string; pri: string; pid: string; claim: string; status: string; tries: number; maxTries: number;
  title: string; have: string; missing: string; action: string; stop: string; why: string; queries: TaskQuery[];
}
export interface Mock {
  TODAY: string; SOURCES: Source[]; FIELDS: string[]; RELATION: Record<string, { name: string; cls: string; desc: string }>;
  STAGES: string[]; PREDICTIONS: Prediction[]; EVIDENCE: Evidence[]; CLAIMS: Claim[]; MONTHS: string[];
  CANDIDATES: Candidate[]; REPLAY_EVIDENCE: Record<string, { d: string; src: SrcKey; who: string; t: string }[]>;
  VERDICT_LOG: Record<string, { d: string; v: string; why: string }[]>; CONCEPTS: Concept[];
  FLAG_INFO: Record<string, string | { name: string; desc?: string }>;
  EGO: Record<string, { to: string; type: string; rel: string; q: string }[]>; TASKS: Task[];
}

export interface Example { date: string; actor: string; title: string; url: string }
export interface SourceStat { n: number; actors: number; first: string; last: string; by_year?: Record<string, number>; examples?: Example[] }
export interface StageEvidence { stage: string; action: string; claim: string; date: string; publisher: string; url: string; [k: string]: unknown }
export interface Card {
  concept: string; domain: string; origin: string; source_types_present: number;
  halves: Record<string, [number, number]>; reach3: Record<string, string>;
  // 주의: sources 안에 '위키 조회수'({n, pageviews, first})가 섞여 있다. 문서 출처는 docSources()로 꺼낼 것
  sources: Record<string, SourceStat | { n: number; pageviews: number; first: string | null }>;
  first_seen_order: [string, string][]; stage_evidence: StageEvidence[]; next_evidence_needed: string;
  pst: Partial<Record<"PURPOSE" | "PROBLEM" | "SOLUTION" | "TECHNOLOGY", string[]>>;
  technology_roles: Record<string, number>; structured_items: number; kisti_prediction: unknown; next_terms: unknown[]; node: number;
}
export interface Workpack {
  observations: number; full: number; concepts: number; cards: Card[];
  coverage: Record<string, { first: string; last: string; n: number }>;
  cases: { title: string; docs_core: number; docs_focus: number }[];
  kisti: { seeds: Record<string, any>[]; next_terms: Record<string, any[]>; method: string; limits: string };
  back: Record<string, any>; corpus: Record<string, any>; clean: Record<string, any>; qa: Record<string, any>;
  primary: Record<string, any>; kw: Record<string, any>; net: Record<string, any>;
  reviews: string[][];
}
export interface CandidateCases {
  cases: { term: string; paths: Record<string, string>; metrics: unknown[]; post: string;
    obs: { src: string; n: number; halves: [number, number]; month: string; examples: Example[] }[] }[];
  coverage: Record<string, { first: string; last: string; n: number }>; model: string; small: string; p200: number;
}
/** 원본 작업물 08_사례_기술발견의 사례 근거 (scripts/build_cases.py) */
export interface CaseEvidence {
  case: string; title: string; docs_core: number; docs_focus: number;
  flow: { when: string; source: string; content: string }[];
  roles_change: string; interpretation: string; limits: string;
  evidence: { date: string; source: string; actor: string; title: string; url: string; snippet: string; suspect: boolean;
    verdict?: "O" | "△" | "X"; reason?: string; human?: string | null; memo?: string | null }[];
}
export interface AtlasData { mock: Mock; pack: Workpack; cand: CandidateCases; source: "supabase" | "static"; cases?: Record<string, CaseEvidence> }

/** 위키 조회수처럼 문서가 아닌 관측을 뺀 문서 출처만 */
export function docSources(card: Card): [string, SourceStat][] {
  return Object.entries(card.sources).filter((e): e is [string, SourceStat] => "actors" in e[1]);
}
/** 위키 조회수 (있으면) */
export function pageviews(card: Card): number | null {
  const w = Object.values(card.sources).find((s) => "pageviews" in s) as { pageviews: number } | undefined;
  return w && w.pageviews > 0 ? w.pageviews : null;
}
