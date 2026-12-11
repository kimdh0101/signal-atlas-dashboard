import { lazy, Suspense, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";

// 데스크톱(목업 디자인)과 관람 모드는 스타일이 서로 달라서 따로 불러온다
const DesktopApp = lazy(() => import("./DesktopApp"));
const MobileApp = lazy(() => import("./MobileApp"));
const isMobilePath = (p: string) => p === "/m" || p.startsWith("/m/");
let firstMode: boolean | null = null;

export default function App() {
  const loc = useLocation();
  const nav = useNavigate();
  // 첫 화면을 휴대폰으로 열면 관람 모드로 보낸다 (QR 주소에 #/m 을 빠뜨려도 동작)
  useEffect(() => {
    if ((loc.pathname === "/" || loc.pathname === "") && window.innerWidth < 768) nav("/m", { replace: true });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const mobile = isMobilePath(loc.pathname);
  if (firstMode === null) firstMode = mobile;
  // 모드를 바꿀 때는 한쪽 스타일이 남지 않도록 페이지를 새로 연다
  useEffect(() => { if (firstMode !== mobile) location.reload(); }, [mobile]);
  if (firstMode !== mobile) return null;
  return (
    <Suspense fallback={<div className="loading" style={{ padding: 40 }}>불러오는 중…</div>}>
      {mobile ? <MobileApp /> : <DesktopApp />}
    </Suspense>
  );
}
