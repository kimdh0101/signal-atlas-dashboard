// 전달 에이전트의 규칙 기반 답변. 에이전트 서버(agent-server/main.py)의 rule 모드와 같은 규칙.
// 서버가 꺼져 있을 때 "오프라인 예시 답변"으로 쓴다.
import type { Card } from "./types";
import { matchByAlias } from "./aliases.js";
import { relationPaths, stepLabel } from "./ontology.js";
import { expressionCap, guessAudience, publicGate, type Audience, type GateExtra } from "./expression.js";

export interface Answer {
  audience: Audience; audienceGuessed: boolean; concept: string | null; cap: string; text: string[];
  citations: { label: string; url: string; date: string }[]; links: { from: string; to: string; kind: string }[];
  next: string[]; preview: boolean; mode: "server-rule" | "server-llm" | "offline";
}

const MAJORS: Record<string, string> = {
  "인공지능": "컴퓨터공학·인공지능학·데이터과학", "첨단로봇·모빌리티": "기계공학·로봇공학·인공지능",
  "반도체·디스플레이": "전자공학·재료공학·물리학", "미래에너지·원자력": "원자력공학·전기공학·에너지공학",
  "차세대전지": "화학공학·신소재공학·전기화학", "양자": "물리학·전자공학·컴퓨터공학",
  "우주항공·해양": "항공우주공학·전자공학·지구과학", "차세대보안·네트워크": "정보보호학·컴퓨터공학·통신공학",
  "혁신·미래소재": "신소재공학·화학·물리학", "첨단바이오": "생명과학·의공학·바이오인공지능",
};

export function findCard(cards: Card[], q: string): Card | null {
  const byAlias = matchByAlias(cards, q);
  if (byAlias) return byAlias.card;
  // 별칭에도 없으면 예전처럼 이름의 단어가 모두 들어 있는 후보
  const norm = (s: string) => s.replace(/[\s·–-]/g, "").toLowerCase();
  const nq = norm(q);
  const sorted = [...cards].sort((a, b) => b.concept.length - a.concept.length);
  return sorted.find((c) => c.concept.split(/[\s·–]/).filter((w) => w.length >= 2).every((w) => nq.includes(norm(w)))) ?? null;
}

export function ruleAnswer(cards: Card[], q: string, chosen: Audience | null, gate: (c: Card) => GateExtra = () => ({})): Answer {
  const guessed = guessAudience(q);
  const audience: Audience = chosen ?? guessed ?? "citizen";
  const c = findCard(cards, q);
  if (!c) return {
    audience, audienceGuessed: !chosen, concept: null, cap: "언급", preview: true, mode: "offline", citations: [], links: [],
    text: ["시그널 아틀라스가 추적 중인 34개 후보에서 이 질문에 맞는 기술을 찾지 못했어요.", "근거 없는 내용을 만들어 답하지 않습니다. 후보 이름을 넣어 다시 물어봐 주세요."],
    next: cards.slice(0, 3).map((x) => `${x.concept}은 지금 어느 단계인가요?`),
  };
  const cap = expressionCap(c.stage_evidence);
  const g = publicGate(c, gate(c));
  const top = [...c.stage_evidence].sort((a, b) => b.date.localeCompare(a.date))[0];
  const text: string[] = [];
  if (audience === "student") {
    text.push(`${c.concept}은(는) ${c.domain} 분야의 기술이에요.`);
    text.push(`관련 전공: ${MAJORS[c.domain] ?? "관련 공학·자연과학 전공"}.`);
    if (c.pst.PROBLEM?.[0]) text.push(`이 기술이 풀려는 문제: ${c.pst.PROBLEM[0]}`);
    text.push(cap.level === 0 ? "아직 단계를 판단할 근거가 없어서, '언급되고 있다'는 수준까지만 말할 수 있어요." : `지금 근거는 '${cap.stage}' 단계까지 확인돼서, '${cap.word}' 수준까지만 말할 수 있어요.`);
  } else if (audience === "citizen") {
    text.push(cap.level === 0 ? `${c.concept}은(는) 여러 곳에서 언급되고 있지만, 어느 단계까지 왔는지 판단할 근거는 아직 없어요.` : `${c.concept}은(는) 현재 '${cap.stage}' 단계로 확인돼요.`);
    if (c.pst.PURPOSE?.[0]) text.push(`목적: ${c.pst.PURPOSE[0]}`);
    if (top) text.push(`가장 최근 근거: ${top.date} ${top.publisher} — ${top.claim}`);
    text.push(c.next_evidence_needed ? `아직 확인 중인 것: ${c.next_evidence_needed}.` : "추가로 확인할 근거를 정리하는 중이에요.");
  } else {
    text.push(`${g.fixed === undefined ? `분석자가 원문으로 확인한 독립 기관 ${g.issuers}곳(계정 수 제외)` : "독립 주체는 기존 심사 기록 기준"}, 출처 ${c.source_types_present}종. 최고 단계 근거는 ${cap.stage}${top ? `(${top.publisher}, ${top.date})` : ""}.`);
    text.push(`공개 기준: ${g.checks.map((x) => `${x.label} ${x.ok ? "충족" : "미충족"}`).join(" · ")}.`);
    if (c.next_evidence_needed) text.push(`검토 항목: ${c.next_evidence_needed}.`);
  }
  const links: Answer["links"] = [];
  // 온톨로지(PST 관계 382개)에 이어진 경로가 있으면 그 경로를, 없으면 카드의 PST 항목을 보여 준다
  const paths = relationPaths(c.concept, 3);
  if (paths.length) paths.flat().forEach((st) => links.push({ from: st.from, to: st.to, kind: stepLabel(st) }));
  else {
    (c.pst.SOLUTION ?? []).slice(0, 2).forEach((s) => links.push({ from: s, to: c.pst.PROBLEM?.[0] ?? c.concept, kind: "해결 → 문제" }));
    (c.pst.TECHNOLOGY ?? []).slice(0, 2).forEach((t) => links.push({ from: t, to: c.pst.SOLUTION?.[0] ?? c.concept, kind: "기술 → 해결" }));
  }
  return {
    audience, audienceGuessed: !chosen, concept: c.concept, cap: cap.word, preview: true, mode: "offline", text, links,
    citations: c.stage_evidence.slice(0, 3).map((s) => ({ label: `${s.publisher}: ${s.claim}`, url: s.url, date: s.date })),
    next: [`${c.concept}의 반대 근거는 무엇인가요?`, `${c.concept}은 어떤 출처에서 먼저 나타났나요?`, audience === "policy" ? `${c.concept} 관련 제도 검토가 필요한 시점은?` : `${c.concept}과 이어진 다른 기술은?`],
  };
}
