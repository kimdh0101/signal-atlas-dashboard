/** Vercel 서버 함수(/api/*) 호출. 닿지 않으면 null → 부른 쪽이 브라우저 규칙으로 계산한다 */
export async function callServer<T>(name: "ask" | "detect", body: unknown): Promise<(T & { ms: number }) | null> {
  try {
    const r = await fetch("/api/" + name, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(4000) });
    const j = r.ok ? await r.json() : null;
    return j?.ranOn === "server" ? j : null;
  } catch { return null; }
}
export const ranLabel = (ms?: number) => ms === undefined ? "서버 연결 안 됨 · 브라우저에서 계산" : `서버 실행 · ${ms}ms`;
