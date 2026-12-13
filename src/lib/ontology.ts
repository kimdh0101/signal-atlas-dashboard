// 온톨로지 2단계: PST 네트워크(노드·관계)를 따라 "기술 → 해결 → 문제" 근거 경로를 찾는다.
// 데이터는 scripts/build_ontology.mjs가 만든 public/data/ontology.json. 없으면 경로 없이 기존 답을 그대로 쓴다.
export interface OntoNode { i: number; cat: string; text: string }
export interface OntoEdge { a: number; b: number; t: string; chunk: string; explicit: boolean; quote: string }
export interface Onto { version: string; nodes: OntoNode[]; edges: OntoEdge[]; links: Record<string, number[]>; cooccur: number }

let ONTO: Onto | null = null;
export const setOntology = (o: Onto | null | undefined) => { if (o && Array.isArray(o.edges) && Array.isArray(o.nodes)) ONTO = o; };
export const getOntology = () => ONTO;

const REL: Record<string, string> = {
  TECHNOLOGY_IMPLEMENTS_SOLUTION: "기술 → 해결책 구현", SOLUTION_ADDRESSES_PROBLEM: "해결책 → 문제 대응", PURPOSE_ADDRESSES_PROBLEM: "목적 → 문제 대응",
  TECHNOLOGY_ADDRESSES_PROBLEM: "기술 → 문제 대응", SOLUTION_SUPPORTS_PURPOSE: "해결책 → 목적 지원", TECHNOLOGY_SUPPORTS_PURPOSE: "기술 → 목적 지원",
  TECHNOLOGY_RELATED_TO: "기술 연관", RELATED_CONCEPT: "개념 연관", TECHNOLOGY_COMPARED_WITH: "비교", TECHNOLOGY_IS_SUBTYPE_OF: "하위 유형",
};
const CHAIN_FIRST = ["TECHNOLOGY_IMPLEMENTS_SOLUTION", "SOLUTION_ADDRESSES_PROBLEM", "TECHNOLOGY_ADDRESSES_PROBLEM", "PURPOSE_ADDRESSES_PROBLEM", "SOLUTION_SUPPORTS_PURPOSE", "TECHNOLOGY_SUPPORTS_PURPOSE"];

export interface OntoStep { from: string; to: string; rel: string; explicit: boolean; quote: string; chunk: string }
const clip = (s: string, n = 90) => (s.length > n ? s.slice(0, n) + "…" : s);

/** 후보에 이어진 노드에서 출발해 관계를 최대 2단계까지 따라간 경로. 원문 명시 관계·인용문이 있는 경로를 먼저, 최대 max개 */
export function relationPaths(concept: string, max = 3): OntoStep[][] {
  const o = ONTO, start = o?.links[concept];
  if (!o || !start?.length) return [];
  const text = new Map(o.nodes.map((n) => [n.i, n.text] as const));
  const out = new Map<number, OntoEdge[]>(), into = new Map<number, OntoEdge[]>();
  for (const e of o.edges) { if (!CHAIN_FIRST.includes(e.t)) continue; (out.get(e.a) ?? out.set(e.a, []).get(e.a)!).push(e); (into.get(e.b) ?? into.set(e.b, []).get(e.b)!).push(e); }
  const step = (e: OntoEdge): OntoStep => ({ from: clip(text.get(e.a) ?? ""), to: clip(text.get(e.b) ?? ""), rel: REL[e.t] ?? e.t, explicit: e.explicit, quote: e.quote, chunk: e.chunk });
  const chains: { steps: OntoEdge[]; score: number }[] = [];
  const score = (es: OntoEdge[]) => es.reduce((s, e) => s + (e.explicit ? 2 : 0) + (e.quote ? 1 : 0), 0) + es.length;
  for (const s of start) {
    for (const e1 of out.get(s) ?? []) {
      chains.push({ steps: [e1], score: score([e1]) });
      for (const e2 of out.get(e1.b) ?? []) if (e2.b !== s) chains.push({ steps: [e1, e2], score: score([e1, e2]) });
    }
    for (const e0 of into.get(s) ?? []) chains.push({ steps: [e0], score: score([e0]) });
  }
  // 같은 마지막 관계는 한 번만, 긴(두 단계) 경로 우선
  const seen = new Set<string>();
  return chains.sort((x, y) => y.steps.length - x.steps.length || y.score - x.score)
    .filter((c) => { const k = c.steps.map((e) => e.a + ">" + e.b).join("|"); if (seen.has(k)) return false; seen.add(k); return true; })
    .slice(0, max).map((c) => c.steps.map(step));
}

/** 답에 붙일 한 줄: 추론·공동 출현 관계는 "추정 연결"로 밝힌다 */
export const stepLabel = (s: OntoStep) => `${s.rel} · ${s.explicit ? "원문 명시" : "추정 연결"}`;
