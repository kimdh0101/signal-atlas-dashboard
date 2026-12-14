import "../styles.css";
import { useEffect, type ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";

// 관람 모드: QR 로 들어온 휴대폰 사용자를 위한 화면. 분석자 기능은 없다.
const TABS = [
  { to: "/m", label: "물어보기", icon: "💬", end: true },
  { to: "/m/c", label: "기술 후보", icon: "🗂️" },
  { to: "/m/replay", label: "시점 재생", icon: "⏪" },
  { to: "/m/about", label: "소개", icon: "◆" },
];

export default function MobileLayout({ children }: { children: ReactNode }) {
  const loc = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [loc.pathname]);
  return (
    <div className="m-shell">
      <header className="m-top">
        <Link to="/m/about" className="m-brand"><span className="logo"><img src="/logo-mark.png" alt="" width="22" height="22" /></span><b>시그널 아틀라스</b></Link>
        <small>미래기술 약신호 탐지 에이전트</small>
      </header>
      <main className="m-view" key={loc.pathname}>{children}</main>
      <nav className="m-tabs" aria-label="관람 메뉴">
        {TABS.map((t) => (
          <NavLink key={t.to} to={t.to} end={t.end} className="m-tab"><span>{t.icon}</span><small>{t.label}</small></NavLink>
        ))}
      </nav>
    </div>
  );
}
