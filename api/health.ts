// Vercel 서버리스 함수 자리. 배포하면 /api/health 로 응답한다.
// 에이전트(조사·전달)는 오래 도는 작업이라 서버리스가 아니라 agent-server(FastAPI)에서 돌린다.
export default function handler(_req: unknown, res: { status: (n: number) => { json: (b: unknown) => void } }) {
  res.status(200).json({ ok: true, service: "signal-atlas", note: "agent runs in agent-server" });
}
