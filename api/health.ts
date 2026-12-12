// 배포 상태 확인용 서버리스 함수: /api/health
// 조사 에이전트는 api/agent.ts (/api/agent?op=health|actions|investigate) 에서 실제로 돈다.
export default function handler(_req: unknown, res: { status: (n: number) => { json: (b: unknown) => void } }) {
  res.status(200).json({ ok: true, service: "signal-atlas", agent: "/api/agent?op=health" });
}
