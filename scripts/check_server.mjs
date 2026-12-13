// 서버 핸들러 결과 = 브라우저 함수를 직접 부른 결과인지 비교한다.
// 실행: node --experimental-strip-types scripts/check_server.mjs
import { existsSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { isDeepStrictEqual } from "node:util";

// src·api는 번들러 방식 경로(.js 또는 확장자 없음)를 쓴다 → Node에서는 .ts 파일로 찾아 준다
registerHooks({
  resolve(spec, context, next) {
    if (spec.startsWith(".")) {
      const url = new URL(spec.replace(/\.js$/, "") + ".ts", context.parentURL);
      if (existsSync(url)) return next(url.href, context);
    }
    return next(spec, context);
  },
});

const core = await import("../src/atlas/core.ts");
const chat = await import("../src/atlas/chat.ts");
const { S } = await import("../src/atlas/store.ts");
const { ruleAnswer } = await import("../src/lib/answer.ts");
const { gateExtraFor } = await import("../src/lib/expression.ts");
const { EXTRA_FILE, mergeExtra, readExtra } = await import("../src/lib/extraEvidence.ts");
const { setOntology } = await import("../src/lib/ontology.ts");
setOntology(JSON.parse(readFileSync("public/data/ontology.json", "utf8")));
const ask = (await import("../api/ask.ts")).default;
const detect = (await import("../api/detect.ts")).default;

// 브라우저(useCtx.ts·data.ts)와 같은 순서로 Ctx를 따로 만든다
const read = (n) => readFileSync("public/data/" + n, "utf8");
const [pack, flow, A, mock] = ["workpack", "candidates", "atlas", "mock"].map((n) => JSON.parse(read(n + ".json")));
pack.cards = mergeExtra(pack.cards, readExtra(read(EXTRA_FILE)).rows);
const ctx = { pack, flow, A, mock, briefs: core.makeBriefs(pack, flow, A) };

const call = (handler, body) => {
  let out;
  handler({ method: "POST", body: body && JSON.parse(JSON.stringify(body)) }, { status: (code) => ({ json: (b) => { out = { code, ...JSON.parse(JSON.stringify(b)) }; } }) });
  return out;
};
const setState = (s) => Object.assign(S, structuredClone(s));
const tally = {};
const same = (name, server, browser) => {
  const t = (tally[name] ??= { ok: 0, total: 0 });
  t.total++;
  const { code, ranOn, ms, ...got } = server;
  if (code === 200 && ranOn === "server" && isDeepStrictEqual(got, JSON.parse(JSON.stringify(browser)))) t.ok++;
  else if (t.total - t.ok <= 3) console.log("불일치", name, t.total, code);
};

const EMPTY = { registry: { entries: {}, log: [] }, approved: {}, decisions: {} };
// 공개 상태가 갈리는 경우: 부적합(0번), 부분 적합(1번), 분석자 확정(전체)
const JUDGED = {
  registry: { entries: { 1: { grade: "X", note: "", target: 0 }, 2: { grade: "△", note: "", target: 1 } }, log: [] },
  approved: Object.fromEntries(pack.cards.map((c) => [c.concept, "[]"])), decisions: { 3: "O" },
};
const READERS = ["학생", "시민", "정책 담당자"];

for (const [label, state] of [["대화(판정 없음)", EMPTY], ["대화(판정 있음)", JUDGED]]) {
  pack.cards.forEach((card, index) => {
    for (const [intent, question] of Object.entries(A.chatQuestions)) for (const reader of READERS) {
      setState(JUDGED); // 앞 요청의 상태가 남아 있어도 서버가 덮어써야 한다
      const server = call(ask, { index, text: question, selected: intent, reader, ...state });
      setState(state);
      same(label, server, { target: index, intent, html: chat.chatReply(ctx, index, intent, undefined, reader) });
    }
  });
}

// 직접 입력: [질문, 직전 의도, 직전 맥락, 기대 의도]
const TYPED = [
  ["어디까지 개발됐어?", undefined, undefined, "stage"], ["응", "summary", undefined, "continue→stage"],
  ["왜?", "decision", undefined, "expand"], ["원문 보여줘", "source", "trend", "source"], ["오늘 날씨", undefined, undefined, "unknown"],
];
setState(EMPTY);
pack.cards.forEach((card, index) => {
  for (const [text, prevIntent, prevContext, expected] of TYPED) {
    const context = ["source", "expand"].includes(prevIntent) ? prevContext : prevIntent;
    const classified = chat.classifyChat(text, context);
    const intent = expected.startsWith("continue→") ? expected.split("→")[1] : classified;
    if (!expected.startsWith("continue→") && classified !== expected) console.log("분류 예상과 다름", text, classified);
    same("직접 입력", call(ask, { index, text, prevIntent, prevContext, reader: "시민", ...EMPTY }),
      { target: index, intent, context, html: chat.chatReply(ctx, index, intent, context, "시민") });
  }
  // 다른 후보 이름을 넣은 질문, 답변 대상 바꾸기
  const other = (index + 1) % pack.cards.length;
  const named = call(ask, { index: other, text: card.concept, reader: "시민", ...EMPTY });
  same("후보 이름으로 이동", named, { target: index, intent: "summary", html: chat.chatReply(ctx, index, "summary", undefined, "시민") });
  for (const reader of READERS) same("답변 대상 변경", call(ask, { index, intent: "expand", context: "trend", reader, ...EMPTY }),
    { target: index, intent: "expand", context: "trend", html: chat.chatReply(ctx, index, "expand", "trend", reader) });
  for (const audience of [null, "student", "citizen", "policy"]) {
    const text = `${card.concept}은 지금 어느 단계인가요?`;
    same("관람 모드", call(ask, { mode: "m", text, audience }), ruleAnswer(pack.cards, text, audience, gateExtraFor(A.snapshots, {})));
  }
});

same("탐지", call(detect), {
  results: core.reviewRows(ctx).map((r) => { const { card, ...scan } = core.scanCandidate(A, r.b, r.i); return scan; }),
});

console.log(`후보 ${pack.cards.length}개 × 의도 ${Object.keys(A.chatQuestions).length}종 × 답변 대상 ${READERS.length}종`);
for (const [name, t] of Object.entries(tally)) console.log(`${name}: ${t.ok}/${t.total} 일치`);
if (Object.values(tally).some((t) => t.ok !== t.total)) process.exit(1);
