import { lazy, Suspense } from "react";
import { Navigate, useLocation } from "react-router-dom";

const DesktopApp = lazy(() => import("./DesktopApp"));

// 예전 관람 모드 주소(QR의 #/m 포함)는 같은 내용의 대시보드 화면으로 보낸다. 대시보드가 휴대폰 화면에도 맞춰져 있음
const fromViewer = (p: string) => {
  if (p !== "/m" && !p.startsWith("/m/")) return null;
  const m = p.match(/^\/m\/c\/(\d+)/);
  return m ? `/detail/${m[1]}` : p.startsWith("/m/c") ? "/all" : p.startsWith("/m/replay") ? "/replay" : "/";
};

export default function App() {
  const to = fromViewer(useLocation().pathname);
  if (to) return <Navigate to={to} replace />;
  return (
    <Suspense fallback={<div className="loading" style={{ padding: 40 }}>불러오는 중…</div>}>
      <DesktopApp />
    </Suspense>
  );
}
