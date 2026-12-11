import { useEffect, useState, type ReactNode } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { ALL_ITEMS, NAV } from "./nav";
import type { AtlasData } from "../lib/types";
import { supabase } from "../lib/supabase";
import LoginBox from "./LoginBox";

export default function Layout({ data, children }: { data: AtlasData | null; children: ReactNode }) {
  const loc = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const item = ALL_ITEMS.find((i) => loc.pathname === i.path || loc.pathname.startsWith(i.path + "/")) ?? ALL_ITEMS[0];
  const isDetail = loc.pathname.startsWith("/overview/");
  useEffect(() => { window.scrollTo(0, 0); }, [loc.pathname]);

  return (
    <div className={"shell" + (collapsed ? " collapsed" : "")}>
      <aside className="side">
        <div className="brand"><span className="logo">◆</span><div className="lbl"><b>시그널 아틀라스</b><small>Signal Atlas Agent</small></div></div>
        {NAV.map((g) => (
          <div className="nav-group" key={g.group}>
            <span className="lbl group-title">{g.group}</span>
            {g.items.map((i) => (
              <NavLink key={i.path} to={i.path} className="nav-item" title={i.label}>
                <span className="ni">{i.icon}</span><span className="lbl">{i.label}</span>
                {i.path === "/review" && data && <span className="cnt">{data.pack.reviews.length}</span>}
              </NavLink>
            ))}
          </div>
        ))}
        <div className="side-foot lbl">
          <div className="side-meta">
            <span>관측 기간</span><b>2021.11 – 2026.11</b>
            <span>업데이트</span><b>{__BUILD_DATE__}</b>
            <span>자료 출처</span><b>{data ? (data.source === "supabase" ? "Supabase" : "정적 파일") : "…"}</b>
          </div>
          {supabase ? <LoginBox /> : <p className="mock-note">Supabase 미연결: 분석자 결정은 이 브라우저에만 저장됩니다.</p>}
        </div>
      </aside>
      <div className="main">
        <header className="top">
          <button className="icon-btn" onClick={() => setCollapsed(!collapsed)} aria-label="메뉴 접기·펼치기">☰</button>
          <nav className="crumb">시그널 아틀라스 › {item.group} › <b>{isDetail ? "후보 상세" : item.label}</b></nav>
          <span className="sp" />
          <NavLink to="/m" className="btn sm" title="QR로 접속한 관람객이 보는 휴대폰 화면">📱 관람 모드</NavLink>
        </header>
        <div className="page-head">
          <h1>{isDetail ? "후보 상세" : item.label}</h1>
          <p>{isDetail ? "탐지 경로, 공개 기준, 출처별 관측, PPSTE 맥락을 한 화면에서 본다." : item.q}</p>
        </div>
        <main className="view" key={loc.pathname}>{children}</main>
      </div>
    </div>
  );
}
