// 목업의 앱 뼈대 (배경, 사이드바, 상단 바, 제목 영역) — body.html 구조를 그대로 옮김
import { supabase } from "../lib/supabase";
import LoginBox from "./LoginBox";
import "./atlas.css";
import "./extra.css";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { setS } from "./store";
import type { Ctx } from "./core";

export const PAGES: Record<string, { title: string; q: string }> = {
  overview: { title: "후보 현황", q: "현장 자료에서 포착된 기술과 근거 수준을 살펴보세요." },
  detail: { title: "후보 상세", q: "후보가 된 이유와 다음으로 확인할 자료를 검토하세요." },
  network: { title: "PST 네트워크", q: "문제와 해결책을 잇는 원문 속 관계를 탐색하세요." },
  ask: { title: "물어보기", q: "후보별 원문에서 발전 단계와 남은 질문을 확인하세요." },
  candidates: { title: "미래 기술 탐지", q: "어떤 근거로 후보가 됐고, 비슷한 기술에서도 같은 변화가 보일까?" },
  field: { title: "예측 이후의 현장", q: "KISTI가 주목한 기술은 지금 어디까지 왔는가?" },
  map: { title: "신호 발견 지도", q: "많이 언급되는 기술 외에 무엇을 살펴봐야 하는가?" },
  review: { title: "근거 검토", q: "왜 이 기술을 주목해야 한다고 판단했는가?" },
  replay: { title: "과거 자료로 검증", q: "그때 확보된 자료만으로도 이 판단을 할 수 있었는가?" },
  tasks: { title: "탐지 절차 시연", q: "약신호를 어떤 순서로 찾고 검증하는가?" },
  method: { title: "방법론·검증 기록", q: "에이전트의 각 단계는 실험에서 얼마나 작동했는가?" },
};
export const NAV: { group: string; items: [string, string][] }[] = [
  { group: "현장 변화", items: [["overview", "후보 현황"], ["candidates", "미래 기술 탐지"], ["field", "예측 이후의 현장"], ["map", "신호 발견 지도"], ["ask", "물어보기"]] },
  { group: "근거와 검증", items: [["review", "근거 검토"]] },
  { group: "분석 방법", items: [["method", "분석 범위와 품질"], ["replay", "과거 자료로 검증"], ["tasks", "탐지 절차 시연"]] },
];

const ICON_PATHS: Record<string, ReactNode> = {
  field: <path d="M3 17 8 12l4 3 9-11M15 4h6v6" />,
  map: <><circle cx="5" cy="5" r="2" /><circle cx="19" cy="8" r="2" /><circle cx="10" cy="19" r="2" /><path d="m7 5 10 3M6 7l3 10m3 0 6-7" /></>,
  review: <path d="M8 3h8l4 4v14H4V3h4m0 0v6h8V3M8 14l3 3 5-6" />,
  replay: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l-4 3" /></>,
  tasks: <><rect x="4" y="4" width="16" height="17" rx="2" /><path d="M9 4V2h6v2M8 10h8m-8 5h8" /></>,
  method: <path d="M9 3h6m-5 0v6L4 19q-1 2 2 2h12q3 0 2-2L14 9V3M8 15h8" />,
};
const NavIcon = ({ k }: { k: string }) => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICON_PATHS[k] ?? ICON_PATHS.field}</svg>
);

/** 화면별 제목·질문을 바꿀 때 쓴다 (후보 현황·후보 상세처럼 목업이 제목을 덮어쓰는 화면) */
const HeadCtx = createContext<(t: string | null, q: string | null) => void>(() => {});
export function usePageHead(title?: string, q?: string) {
  const set = useContext(HeadCtx);
  useEffect(() => { set(title ?? null, q ?? null); return () => set(null, null); }, [title, q, set]);
}

function NetworkBackground({ buttonRef }: { buttonRef: React.RefObject<HTMLButtonElement> }) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = host.current!, button = buttonRef.current!;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    let effect: any = null, blocked = false, preferred = true, lostCanvas: HTMLCanvasElement | null = null, alive = true; // eslint-disable-line
    let NET: any = null, THREE: any = null; // eslint-disable-line
    try { preferred = localStorage.getItem("hj-network-motion") !== "off"; } catch { /* 저장 불가 */ }
    const webgl = !!(window.WebGLRenderingContext || (window as any).WebGL2RenderingContext); // eslint-disable-line
    const available = () => !!(NET && THREE && webgl);
    function syncButton() {
      const allowed = available() && !blocked && !reduce.matches, enabled = allowed && preferred;
      button.disabled = !allowed;
      button.setAttribute("aria-pressed", String(enabled));
      button.setAttribute("aria-label", enabled ? "배경 모션 끄기" : "배경 모션 켜기");
      button.title = reduce.matches ? "시스템의 모션 감소 설정에 따라 배경을 정지했습니다" : !available() || blocked ? "현재 환경에서는 정적인 네트워크 배경을 표시합니다" : enabled ? "배경 모션 끄기" : "배경 모션 켜기";
      el.dataset.motion = enabled && !document.hidden ? "on" : "off";
    }
    function stop() {
      lostCanvas?.removeEventListener("webglcontextlost", contextLost); lostCanvas = null;
      if (effect) {
        const renderer = effect.renderer, previous = effect; effect = null;
        try { previous.destroy(); } catch { cancelAnimationFrame(previous.req); }
        try { renderer?.dispose(); renderer?.forceContextLoss(); } catch { /* 무시 */ }
      }
      el.replaceChildren(); el.style.background = ""; el.dataset.ready = "false";
    }
    function contextLost(e: Event) { e.preventDefault(); blocked = true; stop(); syncButton(); }
    function start() {
      if (effect || !available() || blocked || !preferred || reduce.matches || document.hidden) return;
      const dark = document.documentElement.dataset.theme === "dark";
      try {
        const density = Math.max(1, window.devicePixelRatio || 1);
        effect = NET({ el, THREE, mouseControls: false, touchControls: false, gyroControls: false, minHeight: 180, minWidth: 180,
          color: dark ? 0x85b5e3 : 0x467fb8, backgroundColor: dark ? 0x0c0c0f : 0xeaf0f7, backgroundAlpha: 0,
          points: innerWidth < 760 ? 6 : 9, maxDistance: 24, spacing: 17, showDots: true,
          scale: Math.max(1.2, density / 1.25), scaleMobile: Math.max(1.5, density) });
        if (!effect.renderer || !effect.points?.length) throw new Error("WebGL unavailable");
        effect.points.forEach((p: any) => { p.r *= 0.7; }); // eslint-disable-line
        effect.renderer.setClearColor(dark ? 0x0c0c0f : 0xeaf0f7, 0);
        effect.renderer.render(effect.scene, effect.camera);
        // 배경은 초당 30프레임으로 제한
        const loop = effect.animationLoop; cancelAnimationFrame(effect.req);
        let last = performance.now(); const active = effect;
        active.animationLoop = () => {
          if (effect !== active) return;
          const now = performance.now();
          if (now - last >= 1000 / 30) { last = now; loop(); } else active.req = requestAnimationFrame(active.animationLoop);
        };
        active.req = requestAnimationFrame(active.animationLoop);
        lostCanvas = effect.renderer.domElement; lostCanvas!.addEventListener("webglcontextlost", contextLost);
        el.dataset.ready = "true";
      } catch { blocked = true; stop(); }
    }
    function reconcile() { if (!preferred || reduce.matches || document.hidden || blocked) stop(); else start(); syncButton(); }
    const onClick = () => { preferred = !preferred; try { localStorage.setItem("hj-network-motion", preferred ? "on" : "off"); } catch { /* 무시 */ } reconcile(); };
    button.addEventListener("click", onClick);
    reduce.addEventListener?.("change", reconcile);
    document.addEventListener("visibilitychange", reconcile);
    const themeObserver = new MutationObserver(() => { stop(); reconcile(); });
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    syncButton();
    Promise.all([import("three"), import("vanta/dist/vanta.net.min.js")]).then(([t, v]) => {
      if (!alive) return;
      THREE = t; NET = (v as any).default ?? v; // eslint-disable-line
      if (typeof NET !== "function") NET = (window as any).VANTA?.NET; // eslint-disable-line
      reconcile();
    }).catch(() => { blocked = true; syncButton(); });
    return () => { alive = false; button.removeEventListener("click", onClick); reduce.removeEventListener?.("change", reconcile); document.removeEventListener("visibilitychange", reconcile); themeObserver.disconnect(); stop(); };
  }, [buttonRef]);
  return <div id="network-bg" data-ready="false" ref={host} />;
}

export default function Shell({ ctx, children }: { ctx: Ctx | null; children: ReactNode }) {
  const loc = useLocation(), nav = useNavigate();
  const key = loc.pathname.split("/")[1] || "overview";
  const current = PAGES[key] ? key : "overview";
  const [head, setHead] = useState<{ t: string | null; q: string | null }>({ t: null, q: null });
  const [collapsed, setCollapsed] = useState(false);
  const [sideOn, setSideOn] = useState(false);
  const [dark, setDark] = useState(document.documentElement.dataset.theme === "dark");
  const motionBtn = useRef<HTMLButtonElement>(null), gs = useRef<HTMLInputElement>(null), view = useRef<HTMLElement>(null);
  const setHeadCb = useRef((t: string | null, q: string | null) => setHead({ t, q })).current;
  const pg = PAGES[current];
  const title = head.t ?? pg.title, q = head.q ?? pg.q;
  const grp = NAV.find((g) => g.items.some(([k]) => k === current))?.group || "현장 변화";

  useEffect(() => { document.title = `${pg.title} · 시그널 아틀라스`; }, [pg.title]);
  useEffect(() => { window.scrollTo(0, 0); setSideOn(false); }, [current]);
  const setTheme = (t: "light" | "dark") => {
    const root = document.documentElement; root.classList.add("theme-anim"); root.dataset.theme = t; setDark(t === "dark");
    setTimeout(() => root.classList.remove("theme-anim"), 300);
  };
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") setSideOn(false);
      if ((ev.target as HTMLElement).closest?.("input, textarea, select") || ev.ctrlKey || ev.metaKey || ev.altKey) return;
      if (ev.key === "/") { ev.preventDefault(); gs.current?.focus(); }
      if (ev.key === "d" || ev.key === "D") setTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
  const menu = () => { if (window.matchMedia("(max-width: 860px)").matches) setSideOn(!sideOn); else setCollapsed(!collapsed); };

  return (
    <HeadCtx.Provider value={setHeadCb}>
      <a className="skip-link" href="#view" onClick={(e) => { e.preventDefault(); view.current?.focus(); view.current?.scrollIntoView({ block: "start" }); }}>본문으로 바로가기</a>
      <div className="backdrop" aria-hidden="true"><i className="b1" /><i className="b2" /><i className="b3" />
        <div className="network-scene">
          <svg className="network-static" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" focusable="false">
            <g fill="none" stroke="currentColor" strokeWidth="1.25"><path d="M-40 170 80 95 175 180 85 310-40 170M80 95 230 30 175 180 310 240 230 30M85 310 55 455 175 480 175 180M55 455-15 580 160 620 175 480 290 565 160 620 230 810-20 880M175 480 290 565M1130 25 1260 120 1400 55 1480 180 1300 270 1260 120 1130 25M1300 270 1180 360 1320 440 1460 340 1300 270 1320 440 1240 580 1450 600 1320 440M1240 580 1100 725 1250 825 1450 760 1450 600 1250 825 1400 940" /></g>
            <g fill="currentColor">{[[80, 95], [175, 180], [85, 310], [230, 30], [310, 240], [55, 455], [175, 480], [160, 620], [290, 565], [230, 810], [1260, 120], [1400, 55], [1300, 270], [1180, 360], [1320, 440], [1240, 580], [1100, 725], [1250, 825], [1450, 760]].map(([x, y]) => <circle key={x + "," + y} cx={x} cy={y} r="2.2" />)}</g>
          </svg>
          <NetworkBackground buttonRef={motionBtn} />
        </div>
      </div>
      <div className={"app" + (collapsed ? " collapsed" : "")} id="app">
        <aside className={"side" + (sideOn ? " on" : "")} aria-label="주 메뉴">
          <div className="team">
            <span className="team-mark tf" aria-hidden="true">📡</span>
            <div className="lbl"><strong>시그널 아틀라스</strong><small>미래기술 약신호 분석</small></div>
          </div>
          <nav id="nav">{NAV.map((g) => (
            <div className="nav-group" key={g.group}><span className="lbl">{g.group}</span>
              {g.items.map(([k, label]) => (
                <Link key={k} className="nav-item" to={"/" + k} title={label} aria-current={k === current ? "page" : undefined}>
                  <span className="ni tf" aria-hidden="true"><NavIcon k={k} /></span><span className="lbl">{label}</span>
                  {k === "review" && ctx ? <span className="cnt">{ctx.pack.reviews.length}</span> : null}
                </Link>
              ))}
            </div>
          ))}</nav>
          <div className="user">
            <span className="avatar tf" aria-hidden="true">🧑‍💼</span>
            <div className="lbl"><b>분석자 (예시)</b><small>KISTI 미래기술 분석팀</small></div>
          </div>
          <div className="side-foot lbl">
            <div className="side-meta">
              <span>업데이트</span><b>{__BUILD_DATE__}</b>
              <span>자료 출처</span><b>{ctx ? (ctx.source === "supabase" ? "Supabase" : "정적 파일") : "…"}</b>
            </div>
            {supabase && <LoginBox />}
            <Link className="mode-link" to="/m">📱 관람 모드</Link>
          </div>
        </aside>
        <div className="main">
          <header className="top">
            <button className="icon-btn" id="menuBtn" aria-label="메뉴 접기·펼치기" onClick={menu}><svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><rect x="2.5" y="3.5" width="15" height="13" rx="2.5" /><path d="M7.5 3.5v13" /></svg></button>
            <span className="vsep" aria-hidden="true" />
            <nav className="crumb" id="crumb" aria-label="현재 위치"><span>시그널 아틀라스</span><i aria-hidden="true">/</i><span>{grp}</span><i aria-hidden="true">/</i><b aria-current="page">{pg.title}</b></nav>
            <span className="sp" />
            <label className="gsearch">
              <span className="tf" aria-hidden="true">🔍</span>
              <input id="gsearch" ref={gs} type="search" placeholder="기술 개념 검색" aria-label="기술 개념 검색"
                onKeyDown={(ev) => { if (ev.key !== "Enter") return; setS({ mapQuery: ev.currentTarget.value.trim() }); nav("/map"); ev.currentTarget.blur(); }} />
              <kbd>/</kbd>
            </label>
            <button className="icon-btn" id="networkMotionBtn" ref={motionBtn} type="button" aria-pressed="false" aria-label="배경 모션 켜기" title="배경 모션 켜기">
              <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true"><path d="m6 6 12 4-8 9L6 6" /><circle cx="6" cy="6" r="2.5" fill="var(--surface)" /><circle cx="18" cy="10" r="2.5" fill="var(--surface)" /><circle cx="10" cy="19" r="2.5" fill="var(--surface)" /><path className="motion-off" d="M3 21 21 3" /></svg>
            </button>
            <button className="icon-btn theme-btn" id="themeBtn" type="button" aria-pressed={dark} aria-label={dark ? "라이트 모드로 바꾸기" : "다크 모드로 바꾸기"} title="다크 모드 켜기·끄기 (D)" onClick={() => setTheme(dark ? "light" : "dark")}><span className="tf sun" aria-hidden="true">☀️</span><span className="tf moon" aria-hidden="true">🌙</span></button>
          </header>
          <div className="page-head">
            <div><h1 id="pageTitle">{title}</h1><p id="pageQ">{q}</p></div>
            <div className="work" id="workbar" aria-label="오늘 분석자가 할 일" />
          </div>
          <main id="view" tabIndex={-1} ref={view} data-page={current}>{children}</main>
        </div>
      </div>
      <div className={"scrim" + (sideOn ? " on" : "")} id="scrim" onClick={() => setSideOn(false)} />
      <aside className="drawer" id="drawer" role="dialog" aria-modal="true" aria-label="근거 상세" aria-hidden="true" />
      <div className="toast" id="toast" role="status" aria-live="polite" />
    </HeadCtx.Provider>
  );
}
