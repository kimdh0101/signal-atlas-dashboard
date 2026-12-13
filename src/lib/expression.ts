import type { Card } from "./types.js";
// 제안서 [표 4] 근거 단계에 따른 표현 상한
export const STAGE_LADDER = [
  { stage: "단계 근거 없음", word: "언급" },
  { stage: "계획·전망", word: "전망" },
  { stage: "기술화·실증", word: "실증" },
  { stage: "사업화·현장 운영", word: "도입" },
  { stage: "산업화·확산", word: "확산" },
] as const;

// 카드 stage_evidence 의 단계명 → 사다리 위치. 사다리 밖 단계는 보수적으로 둔다.
const STAGE_INDEX: Record<string, number> = {
  "계획·전망": 1, "기술화·실증": 2, "사업화·현장 운영": 3, "생산 규모 진술": 3, "산업화·확산": 4,
  "제도·허가": 2, // 허가는 제도 단계일 뿐 확산 근거가 아니다
};

/** 카드의 stage_evidence 중 가장 높은 단계를 찾아 표현 상한을 돌려준다 */
export function expressionCap(stages: { stage: string }[]): { level: number; stage: string; word: string } {
  let level = 0;
  for (const s of stages) {
    const i = STAGE_INDEX[s.stage] ?? 0;
    if (i > level) level = i;
  }
  return { level, ...STAGE_LADDER[level] };
}

export type Audience = "student" | "citizen" | "policy";
export const AUDIENCES: { key: Audience; label: string; emoji: string; asks: string }[] = [
  { key: "student", label: "학생", emoji: "🎓", asks: "어떤 전공·진로와 이어지나" },
  { key: "citizen", label: "시민", emoji: "🏠", asks: "생활에 어떤 영향, 지금 어디까지 왔나" },
  { key: "policy", label: "정책 담당자", emoji: "🏛️", asks: "근거 수준, 제도·예산 검토 시점" },
];

/** 질문 내용으로 대상을 추정 (제안서 2)-바-(2) 전달 에이전트) */
export function guessAudience(q: string): Audience | null {
  if (/전공|진로|취업|학과|공부/.test(q)) return "student";
  if (/제도|예산|정책|규제|지원 방향|검토/.test(q)) return "policy";
  if (/생활|안전|영향|위험|일상/.test(q)) return "citizen";
  return null;
}

/** 목업 issuerDocs: 단계 근거와 기업·기관 발표 원문을 주소 기준으로 한 번씩 */
export type IssuerDoc = { name: string; url: string; original: string; date?: string; title?: string };
export function issuerDocs(c: Card): IssuerDoc[] {
  const unique = new Map<string, IssuerDoc>();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const examples = ["기업 공식 발표", "공식기관"].flatMap((k) => (c.sources as any)[k]?.examples || []);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  for (const d of [...(c.stage_evidence || []), ...examples] as any[]) {
    const name = String(d.publisher || d.actor || "").trim();
    if (!name || !/^https?:\/\//i.test(d.url || "")) continue;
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
export function issuerNames(c: Card, links?: string[]): string[] {
  const names = new Set<string>();
  for (const d of issuerDocs(c)) if (Array.isArray(links) && links.includes(d.url)) names.add(d.name.normalize("NFKC").toLowerCase().replace(/[\s.·,()]/g, ""));
  return [...names];
}

/** 공개 기준 1번에 쓰는 값: 분석자가 확인한 원문 주소, 기존 심사 기록이 있으면 그 판정 */
export type GateExtra = { links?: string[]; fixed?: boolean };
type Snaps = Record<string, { checks?: boolean[] }> | undefined;
export const gateExtraFor = (snapshots: Snaps, links: Record<string, string[]> = {}) =>
  (c: Card): GateExtra => ({ links: links[c.concept], fixed: snapshots?.[c.concept]?.checks?.[0] });

/** 제안서 5)-나-(5) 공개 기준: 독립 주체 3곳 이상, 출처 유형 2종 이상, 실증 이상 단계 근거 1건 이상
 *  데스크톱(src/atlas/core.ts assessment)과 같게 1번은 계정 수가 아니라 분석자가 원문으로 확인한 기관 수 */
export function publicGate(card: Card, { links, fixed }: GateExtra = {}) {
  const issuers = issuerNames(card, links).length;
  const cap = expressionCap(card.stage_evidence);
  const checks = [
    { label: "독립 주체 3곳 이상", ok: fixed ?? issuers >= 3, value: fixed === undefined ? `확인 기관 ${issuers}곳 · 계정 수 제외` : "기존 심사 기록" },
    { label: "출처 유형 2종 이상", ok: card.source_types_present >= 2, value: `${card.source_types_present}종` },
    { label: "실증 이상 단계 근거 1건 이상", ok: cap.level >= 2, value: cap.stage },
  ];
  return { checks, pass: checks.every((c) => c.ok), issuers, fixed, cap };
}
