// 후보 별칭 표: 질문에 후보 이름이 그대로 없어도 같은 후보를 찾기 위한 표 (온톨로지 1단계).
// 규칙: 한 별칭은 한 후보에만 둔다. 후보 이름 자체도 별칭으로 취급한다. 포함 관계(상위·하위)는 별칭이 아니다.
// 별칭을 추가하려면 이 표에 한 줄만 더하면 서버(/api/ask)와 브라우저가 함께 반영한다.
import type { Card } from "./types";

export const ALIASES: Record<string, string[]> = {
  "휴머노이드 로봇": ["humanoid robot", "humanoid", "인간형 로봇", "휴머노이드"],
  "전고체 전지": ["전고체 배터리", "solid-state battery", "solid state battery", "all-solid-state", "전고체"],
  "AI 에이전트": ["agentic ai", "ai agent", "ai agents", "에이전틱 ai", "에이전틱", "인공지능 에이전트"],
  "양자컴퓨팅": ["양자 컴퓨터", "양자컴퓨터", "quantum computing", "quantum computer"],
  "고대역폭 메모리": ["hbm", "hbm3", "hbm3e", "hbm4", "고대역폭메모리"],
  "위성 관측영상": ["위성 영상", "위성영상", "위성 관측", "satellite imagery", "earth observation", "지구 관측"],
  "핵융합 에너지": ["핵융합", "핵융합 발전", "fusion energy", "nuclear fusion", "토카막", "tokamak"],
  "그린수소": ["green hydrogen", "청정수소", "수전해", "수소 생산"],
  "위성통신": ["satellite communication", "satcom", "위성 통신"],
  "OLED 디스플레이": ["oled", "올레드", "유기발광", "유기 발광 디스플레이"],
  "소형모듈원자로": ["smr", "small modular reactor", "소형모듈원전", "소형 원자로", "소형원전", "소형 모듈 원자로"],
  "초전도 소재": ["초전도", "초전도체", "superconductor", "superconducting", "상온 초전도"],
  "AI 에이전트 보안": ["에이전트 보안", "에이전트 협업 보안", "agent security", "ai agent security", "agentic ai security", "에이전틱 ai 보안", "에이전트 격리", "ai 에이전트 격리"],
  "피지컬 AI": ["physical ai", "embodied ai", "체화 ai", "체화형 ai", "피지컬ai"],
  "AI 데이터센터 전력–원전": ["데이터센터 전력", "데이터센터 원전", "ai 데이터센터 전력", "data center nuclear", "data center power", "데이터센터와 원전"],
  "디지털 트윈": ["digital twin", "디지털트윈", "가상 쌍둥이"],
  "코딩 에이전트": ["coding agent", "coding agents", "코드 에이전트", "ai 코딩", "코딩 어시스턴트", "코드 생성 에이전트"],
  "에이전트 장기 메모리": ["agent memory", "long-term memory", "long term memory", "에이전트 메모리", "장기 기억", "ai 장기 메모리"],
  "로보택시": ["robotaxi", "robo-taxi", "무인 택시", "자율주행 택시", "자율주행택시"],
  "패스키 등 비밀번호 없는 인증": ["패스키", "passkey", "passkeys", "비밀번호 없는 인증", "passwordless", "fido2", "fido"],
  "AI 추론 칩": ["추론 칩", "추론용 칩", "inference chip", "ai inference", "npu", "ai 가속기", "ai accelerator"],
  "저궤도 위성 인터넷": ["leo", "스타링크", "starlink", "저궤도 위성", "저궤도 인터넷", "저궤도위성", "leo satellite"],
  "페로브스카이트 태양전지": ["perovskite", "페로브스카이트", "perovskite solar", "탠덤 태양전지", "tandem solar"],
  "뉴로모픽·인메모리 컴퓨팅": ["neuromorphic", "뉴로모픽", "in-memory computing", "인메모리 컴퓨팅", "pim", "processing in memory"],
  "의료영상 AI 판독": ["의료영상 ai", "의료 영상 ai", "ai 영상 판독", "medical imaging ai", "radiology ai", "영상 판독"],
  "원격진료": ["비대면 진료", "telemedicine", "telehealth", "원격 진료", "원격의료"],
  "나트륨이온 전지": ["나트륨이온 배터리", "나트륨 전지", "sodium-ion", "sodium ion", "sodium-ion battery", "나트륨 이온"],
  "배터리 재활용": ["battery recycling", "폐배터리", "폐전지", "배터리 리사이클링", "전지 재활용"],
  "양자내성 인증·서명": ["양자내성암호", "양자 내성 암호", "post-quantum", "pqc", "양자내성", "양자내성 서명", "포스트 퀀텀"],
  "그래핀 소재": ["그래핀", "graphene"],
  "양자 오류 정정": ["양자 오류정정", "quantum error correction", "qec", "오류 정정 양자", "양자 에러 정정"],
  "양자점 큐비트": ["양자점 qubit", "quantum dot qubit", "spin qubit", "스핀 큐비트", "실리콘 큐비트"],
  "전자 환자기록(ePA)": ["epa", "전자환자기록", "전자 환자 기록", "electronic patient record", "전자 건강기록", "ehr"],
  "궤도 태양광 반사경": ["궤도 반사경", "우주 반사경", "orbital reflector", "space mirror", "궤도 태양광 반사"],
};

const strip = (s: string) => s.toLowerCase().replace(/[\s·–—_\-]+/g, "");
const isAscii = (s: string) => /^[\x20-\x7e]+$/.test(s);
/** 영어 복수형 끝 s 하나는 같게 본다 (agents → agent, robots → robot) */
const singular = (w: string) => (w.length > 3 && w.endsWith("s") ? w.slice(0, -1) : w);

/** 질문에 들어 있는 별칭(후보 이름 포함)을 길이 순으로 맞춰 후보를 고른다. 짧은 영어 별칭은 단어 경계에서만 맞춘다 */
export function matchByAlias(cards: Card[], q: string): { card: Card; alias: string } | null {
  const spaced = ` ${q.toLowerCase().replace(/([a-z0-9])([가-힣])/g, "$1 $2").replace(/([가-힣])([a-z0-9])/g, "$1 $2").replace(/[^a-z0-9가-힣]+/g, " ")} `.replace(/\b([a-z0-9]{4,})s\b/g, "$1");
  const squeezed = strip(q);
  const entries: { card: Card; alias: string; len: number }[] = [];
  for (const card of cards) for (const alias of [card.concept, ...(ALIASES[card.concept] ?? [])]) entries.push({ card, alias, len: strip(alias).length });
  entries.sort((a, b) => b.len - a.len);
  for (const { card, alias } of entries) {
    if (isAscii(alias)) {
      const words = alias.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().split(" ").map(singular).join(" ");
      if (words && spaced.includes(` ${words} `)) return { card, alias };
      continue;
    }
    // 한글이 섞인 별칭: 공백·기호를 지운 글자끼리 맞춘다 (영어 단어 일부와 우연히 겹치는 건 한글이 섞이므로 드묾)
    if (squeezed.includes(strip(alias))) return { card, alias };
  }
  return null;
}
