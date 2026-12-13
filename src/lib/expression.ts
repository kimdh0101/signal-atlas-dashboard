import { docSources, type Card } from "./types.js";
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

/** 제안서 5)-나-(5) 공개 기준: 서로 다른 주체 3곳 이상, 출처 유형 2종 이상, 실증 이상 단계 근거 1건 이상 */
export function publicGate(card: Card) {
  // 데스크톱(src/atlas/core.ts)과 같게: 한 출처의 주체 수 최댓값을 보수적 하한으로 쓴다
  const actors = Math.max(0, ...docSources(card).map(([, s]) => s.actors));
  const cap = expressionCap(card.stage_evidence);
  const checks = [
    { label: "서로 다른 주체 3곳 이상", ok: actors >= 3, value: `하한 ${actors}곳` },
    { label: "출처 유형 2종 이상", ok: card.source_types_present >= 2, value: `${card.source_types_present}종` },
    { label: "실증 이상 단계 근거 1건 이상", ok: cap.level >= 2, value: cap.stage },
  ];
  return { checks, pass: checks.every((c) => c.ok), actors, cap };
}
