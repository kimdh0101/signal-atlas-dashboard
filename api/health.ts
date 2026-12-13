// Vercel 서버리스 함수 자리. 배포하면 /api/health 로 응답한다.
// 탐지(/api/detect)와 답변(/api/ask)도 서버 함수에서 실행된다. LLM 호출은 없다.
export default function handler(_req: unknown, res: { status: (n: number) => { json: (b: unknown) => void } }) {
  res.status(200).json({ ok: true, service: "signal-atlas", note: "detect and ask run in /api (no LLM)" });
}
