import { supabase } from "./supabase";
import type { AtlasData, CandidateCases, Mock, Workpack } from "./types";
import { EXTRA_FILE, mergeExtra, readExtra } from "./extraEvidence";

const TIMEOUT_MS = 6000; // Supabase 무료 프로젝트가 잠들어 있으면 오래 걸린다 → 6초 뒤 정적 파일로

async function fromStatic(): Promise<AtlasData> {
  const get = (n: string) => fetch(`${import.meta.env.BASE_URL}data/${n}.json`).then((r) => r.json());
  const [mock, pack, cand] = await Promise.all([get("mock"), get("workpack"), get("candidates")]);
  return { mock, pack, cand, source: "static" };
}

async function fromSupabase(): Promise<AtlasData> {
  const q = supabase!.from("datasets").select("name,payload").in("name", ["mock", "workpack", "candidates"]);
  const timeout = new Promise<never>((_, rej) => setTimeout(() => rej(new Error("timeout")), TIMEOUT_MS));
  const { data, error } = await Promise.race([q, timeout]);
  if (error || !data || data.length < 3) throw error ?? new Error("datasets 비어 있음 — npm run db:seed 필요");
  const by = Object.fromEntries(data.map((r: { name: string; payload: unknown }) => [r.name, r.payload]));
  return { mock: by.mock as Mock, pack: by.workpack as Workpack, cand: by.candidates as CandidateCases, source: "supabase" };
}

/** 분석자가 확인한 추가 단계 근거를 합친다 (파일이 없거나 비어 있으면 그대로) */
async function withExtra(d: AtlasData): Promise<AtlasData> {
  try {
    const r = await fetch(`${import.meta.env.BASE_URL}data/${encodeURIComponent(EXTRA_FILE)}`);
    if (!r.ok) return d;
    const { rows } = readExtra(await r.text());
    return rows.length ? { ...d, pack: { ...d.pack, cards: mergeExtra(d.pack.cards, rows) } } : d;
  } catch { return d; }
}

/** 사례 A·B·C 원본 근거 문서 (없으면 그대로) */
async function withCases(d: AtlasData): Promise<AtlasData> {
  try {
    const r = await fetch(`${import.meta.env.BASE_URL}data/case_evidence.json`);
    if (!r.ok) return d;
    const j = await r.json();
    return { ...d, cases: j.cards };
  } catch { return d; }
}

let cache: Promise<AtlasData> | null = null;
export function loadAtlas(): Promise<AtlasData> {
  if (!cache) {
    const base = supabase
      ? fromSupabase().catch((e) => { console.warn("[atlas] Supabase 읽기 실패, 정적 파일 사용:", e.message); return fromStatic(); })
      : fromStatic();
    cache = base.then(withExtra).then(withCases);
  }
  return cache;
}

// ---- 분석자 결정 기록 (근거 심사, 공개 승인, 개념 병합 등) ----
export interface Decision { target: string; kind: string; verdict: string; note?: string; at?: string }
const LS_KEY = "atlas.decisions";

export async function saveDecision(d: Decision): Promise<"supabase" | "local"> {
  if (supabase) {
    const { data: s } = await supabase.auth.getSession();
    if (s.session) {
      const { error } = await supabase.from("decisions").insert({ target: d.target, kind: d.kind, verdict: d.verdict, note: d.note ?? null });
      if (!error) return "supabase";
      console.warn("[atlas] 결정 저장 실패:", error.message);
    }
  }
  const all: Decision[] = JSON.parse(localStorage.getItem(LS_KEY) ?? "[]");
  all.push({ ...d, at: new Date().toISOString() });
  localStorage.setItem(LS_KEY, JSON.stringify(all));
  return "local";
}

export async function loadDecisions(): Promise<Decision[]> {
  const local: Decision[] = JSON.parse(localStorage.getItem(LS_KEY) ?? "[]");
  if (!supabase) return local;
  const { data } = await supabase.from("decisions").select("target,kind,verdict,note,created_at").order("created_at");
  const remote = (data ?? []).map((r: any) => ({ ...r, at: r.created_at }));
  return [...remote, ...local];
}

/** 같은 대상에 대한 마지막 결정만 남긴다 */
export function latestByTarget(ds: Decision[]): Record<string, Decision> {
  return Object.fromEntries(ds.map((d) => [d.target, d]));
}
