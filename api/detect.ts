// POST /api/detect — 아틀라스 탐지. 화면과 같은 규칙 코드를 서버에서 실행한다.
import { reviewRows, scanCandidate } from "../src/atlas/core.js";
import { serverCtx, type Req, type Res } from "./_ctx.js";

export default function handler(req: Req, res: Res) {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const t0 = performance.now(), ctx = serverCtx();
  const results = reviewRows(ctx).map((r) => {
    const { card: _card, ...scan } = scanCandidate(ctx.A, r.b, r.i); // 카드는 화면에 이미 있어 번호만 보낸다
    return scan;
  });
  res.status(200).json({ results, ranOn: "server", ms: Math.round(performance.now() - t0) });
}
