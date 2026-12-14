// 화면을 옮겨 다녀도 유지되는 상태 (목업의 모듈 변수 obs·state·필터 값과 같은 역할)
import { useSyncExternalStore } from "react";

export const REVIEW_KEY = "signal-atlas-publication-v1"; // 분석자 확정
export const HUMAN_KEY = "hj-workpack-review-20261126"; // 예전 근거 검토 판정 (목업처럼 기본값으로만 읽음)
export const VERDICT_KEY = "signal-atlas-verdicts-2"; // 근거 검토 판정 기록
export const ISSUER_KEY = "signal-atlas-org-evidence-1"; // 독립 주체 검토: 직접 확인한 기관 원문 (후보 이름 → 원문 주소)
export type Stamp = { grade: string; note: string; target: number; at?: number };
export type Registry = { entries: Record<string, Stamp>; log: { id: number; before: Stamp; after: Stamp }[] };

function readLS<T>(k: string, fallback: T): T {
  try { return JSON.parse(localStorage.getItem(k) || "null") ?? fallback; } catch { return fallback; }
}

export const S = {
  concept: -1, // 선택된 후보 (목업 obs.concept)
  seed: 0, cut: "12", group: "전체", grade: "전체", page: 0, source: "", reviewScope: undefined as string | undefined,
  reader: "시민", topic: "어떤 문제를 해결하나요?", question: "",
  searchTerm: "", domain: "전체", statusFilter: "전체", pathFilter: "전체", stageFilter: "전체", verdictFilter: "전체",
  networkNode: null as number | null, mapQuery: "", chat: false, // chat: 오른쪽 아래 물어보기 창이 열려 있는가
  rvFocus: -1, rvDomain: "전체", sortKey: "추천순", mapDomain: "", mapDir: -1,
  approved: readLS<Record<string, boolean | string>>(REVIEW_KEY, {}), // true(예전 기록) 또는 확정 당시 판정 서명
  registry: ((r) => r?.entries && Array.isArray(r.log) ? r : { entries: {}, log: [] })(readLS<Registry | null>(VERDICT_KEY, null)) as Registry,
  decisions: readLS<Record<string, string>>(HUMAN_KEY, {}),
  verifiedLinks: readLS<Record<string, string[]>>(ISSUER_KEY, {}),
};
export type State = typeof S;

let version = 0;
const listeners = new Set<() => void>();
export function setS(patch: Partial<State>) { Object.assign(S, patch); version++; listeners.forEach((f) => f()); }
export function useS(): State {
  useSyncExternalStore((f) => { listeners.add(f); return () => listeners.delete(f); }, () => version);
  return S;
}
export function saveLS(k: string, v: unknown): boolean {
  try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; }
}

/** 오른쪽 아래 물어보기 창 열기 (후보 번호를 주면 그 후보로) */
export function openChat(i?: number) { setS({ chat: true, ...(i != null ? { concept: i, question: "" } : S.concept < 0 ? { concept: 0 } : {}) }); }
