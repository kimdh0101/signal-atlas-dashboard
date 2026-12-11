import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// /agent 요청은 로컬 에이전트 서버(FastAPI, 8000번)로 넘긴다.
export default defineConfig({
  plugins: [react()],
  // 화면에 "업데이트" 날짜를 표시해 배포 반영 여부를 확인한다 (빌드한 날짜, 한국 시간)
  define: { __BUILD_DATE__: JSON.stringify(new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 16).replace("T", " ")) },
  server: { proxy: { "/agent": "http://localhost:8000" } },
});
