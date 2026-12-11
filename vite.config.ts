import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// /agent 요청은 로컬 에이전트 서버(FastAPI, 8000번)로 넘긴다.
export default defineConfig({
  plugins: [react()],
  server: { proxy: { "/agent": "http://localhost:8000" } },
});
