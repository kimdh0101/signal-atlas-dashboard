import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

/** 개발 서버에서도 Vercel 함수(api/agent.ts)를 같은 방식으로 실행한다. 배포본에서는 Vercel이 직접 실행. */
function apiDev(): Plugin {
  return {
    name: "api-dev",
    configureServer(server) {
      server.middlewares.use("/api/agent", async (req, res) => {
        const url = new URL(req.url ?? "/", "http://localhost");
        let raw = ""; for await (const ch of req) raw += ch;
        const mod = await server.ssrLoadModule("/api/agent.ts");
        const out = {
          status(n: number) { res.statusCode = n; return out; },
          setHeader(k: string, v: string) { res.setHeader(k, v); },
          json(b: unknown) { res.setHeader("Content-Type", "application/json; charset=utf-8"); res.end(JSON.stringify(b)); },
        };
        await mod.default({ method: req.method, query: Object.fromEntries(url.searchParams), body: raw ? JSON.parse(raw) : undefined }, out);
      });
    },
  };
}

// /agent 요청은 로컬 에이전트 서버(FastAPI, 8000번)로 넘긴다. (예전 로컬 전용 서버)
export default defineConfig({
  plugins: [react(), apiDev()],
  // 화면에 "업데이트" 날짜를 표시해 배포 반영 여부를 확인한다 (빌드한 날짜, 한국 시간)
  define: { __BUILD_DATE__: JSON.stringify(new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 16).replace("T", " ")) },
  server: { proxy: { "/agent": "http://localhost:8000" } },
});
