// 별칭 표 시험: 동의어·영어·복수형 질문이 맞는 후보를 찾고, 관계없는 질문은 못 찾는지 확인한다.
// 실행: node --experimental-strip-types scripts/check_aliases.mjs
import { readFileSync } from "node:fs";
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
registerHooks({ resolve(spec, context, next) { if (spec.startsWith(".")) { const url = new URL(spec.replace(/\.js$/, "") + ".ts", context.parentURL); if (existsSync(url)) return next(url.href, context); } return next(spec, context); } });
const { findCard } = await import("../src/lib/answer.ts");
const cards = JSON.parse(readFileSync("public/data/workpack.json","utf8")).cards;
const cases = [
 ["SMR 지금 어디까지 왔어?","소형모듈원자로"],["smr은 상용화됐나요","소형모듈원자로"],["Small Modular Reactors 현황","소형모듈원자로"],
 ["에이전트 협업 보안 문제 뭐로 해결해?","AI 에이전트 보안"],["agentic AI security는?","AI 에이전트 보안"],["AI 에이전트 보안은 지금 어디까지?","AI 에이전트 보안"],
 ["AI agents 동향","AI 에이전트"],["Agentic-AI 어디까지","AI 에이전트"],["coding agents 근황","코딩 에이전트"],["코딩 에이전트는?","코딩 에이전트"],
 ["humanoid robots 상용화?","휴머노이드 로봇"],["휴머노이드 로봇과 관련된 전공은?","휴머노이드 로봇"],["physical AI는 뭐야","피지컬 AI"],["체화 AI란","피지컬 AI"],
 ["HBM4 어디까지","고대역폭 메모리"],["패스키 도입 현황","패스키 등 비밀번호 없는 인증"],["스타링크 어떻게 돼가?","저궤도 위성 인터넷"],
 ["데이터센터 전력 수요와 원전","AI 데이터센터 전력–원전"],["PQC 표준화","양자내성 인증·서명"],["ePA가 뭐야","전자 환자기록(ePA)"],["separate","null"],
 ["오늘 날씨 어때","null"],["양자 컴퓨터 어디까지","양자컴퓨팅"],["폐배터리 재활용","배터리 재활용"],["oled 시장","OLED 디스플레이"],["leaders 의견","null"],
];
let bad=0; for (const [q,exp] of cases){ const got=findCard(cards,q)?.concept ?? "null"; const ok = got===exp; if(!ok){bad++;} console.log(ok?"OK ":"BAD",q,"→",got, ok?"":"(기대 "+exp+")"); }
// 별칭 중복 검사
const { ALIASES } = await import("../src/lib/aliases.ts");
const seen=new Map(); for(const [c,al] of Object.entries(ALIASES)) for(const a of al){ const k=a.toLowerCase().replace(/[\s·–\-]/g,""); if(seen.has(k)&&seen.get(k)!==c) console.log("중복",a,seen.get(k),c); seen.set(k,c);}
const names=new Set(cards.map((c)=>c.concept)); for(const c of Object.keys(ALIASES)) if(!names.has(c)) console.log("없는 후보",c); for(const n of names) if(!ALIASES[n]) console.log("별칭 없음",n);
console.log("실패",bad); if (bad) process.exit(1);
