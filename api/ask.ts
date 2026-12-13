// POST /api/ask — 글로사 답변, mode "m"은 관람 모드 답변. LLM 호출 없음.
import { chatReply, chatTurn } from "../src/atlas/chat.js";
import { S } from "../src/atlas/store.js";
import { ruleAnswer } from "../src/lib/answer.js";
import { gateExtraFor } from "../src/lib/expression.js";
import { serverCtx, type Req, type Res } from "./_ctx.js";

const READERS = ["학생", "시민", "정책 담당자"];
const isText = (v: unknown): v is string => typeof v === "string" && v.length <= 2000;
const optional = (v: unknown) => v === undefined || v === null || isText(v);
const obj = (v: any) => (v && typeof v === "object" ? v : {});

export default function handler(req: Req, res: Res) {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const t0 = performance.now(), b = obj(req.body), ctx = serverCtx();
  const bad = () => res.status(400).json({ error: "bad request" });
  const send = (a: object) => res.status(200).json({ ...a, ranOn: "server", ms: Math.round(performance.now() - t0) });

  if (b.mode === "m") {
    if (!isText(b.text) || ![null, "student", "citizen", "policy"].includes(b.audience)) return bad();
    const links = Object.fromEntries(Object.entries(obj(b.verifiedLinks)).filter(([, v]) => Array.isArray(v) && v.every(isText)).slice(0, 100)) as Record<string, string[]>;
    return send(ruleAnswer(ctx.pack.cards, b.text, b.audience, gateExtraFor(ctx.A.snapshots, links)));
  }
  if (!Number.isInteger(b.index) || !ctx.briefs[b.index] || !READERS.includes(b.reader)
    || ![b.selected, b.prevIntent, b.prevContext, b.intent, b.context].every(optional)) return bad();

  // S는 모듈 변수라 다음 요청까지 남는다 → 매번 덮어쓴다. 여기부터 계산까지 await를 넣지 않는다
  S.registry = { entries: obj(b.registry?.entries), log: [] };
  S.approved = obj(b.approved);
  S.decisions = obj(b.decisions);
  S.verifiedLinks = Object.fromEntries(Object.entries(obj(b.verifiedLinks)).filter(([, v]) => Array.isArray(v) && v.every(isText)).slice(0, 100)) as Record<string, string[]>;

  // 답변 대상만 바꿀 때: 직전 의도·맥락 그대로 다시 답한다
  if (b.intent !== undefined) return send({ target: b.index, intent: b.intent, context: b.context, html: chatReply(ctx, b.index, b.intent, b.context, b.reader) });
  if (!isText(b.text)) return bad();
  send(chatTurn(ctx, { index: b.index, text: b.text, selected: b.selected, prevIntent: b.prevIntent, prevContext: b.prevContext, reader: b.reader }));
}
