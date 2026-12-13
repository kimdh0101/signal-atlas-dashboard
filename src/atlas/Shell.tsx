// 목업의 앱 뼈대 (배경, 사이드바, 상단 바, 제목 영역) — body.html 구조를 그대로 옮김
import "./atlas.css";
import "./extra.css";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { priorityCount, type Ctx } from "./core";
import { useS } from "./store";

export const PAGES: Record<string, { title: string; q: string }> = {
  overview: { title: "미래기술 한눈에 보기", q: "2026년 11월 20일 기준 · 저장된 관측 자료와 기존 평가로 검토할 기술을 찾습니다." },
  catalog: { title: "기술 후보 목록", q: "분야별 변화를 비교하고 공개 전에 확인할 근거를 살펴보세요." },
  priority: { title: "기술 후보 목록", q: "우선 검토 필터로 시작합니다. 조건을 변경해 다른 후보도 확인하세요." },
  all: { title: "기술 후보 목록", q: "분야별 변화를 비교하고 공개 전에 확인할 근거를 살펴보세요." },
  detail: { title: "후보 상세", q: "후보가 된 이유와 다음으로 확인할 자료를 검토하세요." },
  network: { title: "PST 네트워크", q: "문제와 해결책을 잇는 원문 속 관계를 탐색하세요." },
  ask: { title: "물어보기", q: "답변 대상을 바꾸면 마지막 답변을 해당 관점으로 다시 볼 수 있습니다." },
  candidates: { title: "미래 기술 탐지", q: "아틀라스가 저장된 관측 자료에서 검토할 후보를 찾습니다." },
  map: { title: "출처별 관측 지도", q: "많이 언급되는 기술 외에 무엇을 살펴봐야 하는가?" },
  review: { title: "근거 검토", q: "왜 이 기술을 주목해야 한다고 판단했는가?" },
  replay: { title: "탐지 성능 검증", q: "선별한 표현이 이후 기업 발표에서 얼마나 자주 급증했나요?" },
};
export const NAV: { group: string; items: [string, string][] }[] = [
  { group: "기술 탐색", items: [["overview", "종합 대시보드"], ["catalog", "기술 후보 목록"], ["candidates", "미래기술 탐지"]] },
  { group: "현장 분석", items: [["network", "PST 네트워크"], ["map", "출처별 관측 지도"]] },
  { group: "조사와 검토", items: [["ask", "물어보기"], ["review", "근거 검토"]] },
  { group: "분석 검증", items: [["replay", "탐지 성능 검증"]] },
];

const ICON_PATHS: Record<string, ReactNode> = {
  overview: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>,
  candidates: <><circle cx="12" cy="12" r="9" /><path d="M16.6 10a5 5 0 1 1-6.6-2.6M12 12l6.3-6.3" /><circle cx="12" cy="12" r="1" fill="currentColor" /></>,
  ask: <><path d="M7 4h10a4 4 0 0 1 4 4v6a4 4 0 0 1-4 4H10l-6 3v-4.4A4 4 0 0 1 3 14V8a4 4 0 0 1 4-4Z" /><path d="M8 11h.1m3.9 0h.1m3.9 0h.1" strokeWidth="2.4" /></>,
  field: <path d="M3 17 8 12l4 3 9-11M15 4h6v6" />,
  map: <><circle cx="5" cy="5" r="2" /><circle cx="19" cy="8" r="2" /><circle cx="10" cy="19" r="2" /><path d="m7 5 10 3M6 7l3 10m3 0 6-7" /></>,
  review: <path d="M8 3h8l4 4v14H4V3h4m0 0v6h8V3M8 14l3 3 5-6" />,
  replay: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l-4 3" /></>,
  tasks: <><rect x="4" y="4" width="16" height="17" rx="2" /><path d="M9 4V2h6v2M8 10h8m-8 5h8" /></>,
  method: <path d="M9 3h6m-5 0v6L4 19q-1 2 2 2h12q3 0 2-2L14 9V3M8 15h8" />,
};
const NavIcon = ({ k }: { k: string }) => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICON_PATHS[k] ?? ICON_PATHS[({ network: "map", catalog: "review" } as Record<string, string>)[k]] ?? ICON_PATHS.field}</svg>
);

/** 열리면 바로 모달로 띄우는 dialog (목업의 showModal) */
function Modal({ onClose, children, ...rest }: { onClose: () => void; children: ReactNode } & React.HTMLAttributes<HTMLDialogElement>) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current!; d.showModal(); return () => { if (d.open) d.close(); }; }, []);
  return <dialog ref={ref} {...rest} onClose={onClose} onKeyDown={(e) => e.stopPropagation()}>{children}</dialog>;
}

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
    let effect: any = null, blocked = false, preferred = false, lostCanvas: HTMLCanvasElement | null = null, alive = true; // eslint-disable-line
    let NET: any = null, THREE: any = null; // eslint-disable-line
    try { preferred = localStorage.getItem("hj-network-motion") === "on"; } catch { /* 저장 불가 */ }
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
  const loc = useLocation();
  useS(); // 근거 검토 판정이 바뀌면 메뉴의 우선 검토 숫자도 다시 계산
  const key = loc.pathname.split("/")[1] || "overview";
  const current = PAGES[key] ? key : "overview";
  const [head, setHead] = useState<{ t: string | null; q: string | null }>({ t: null, q: null });
  const [collapsed, setCollapsed] = useState(false);
  const [sideOn, setSideOn] = useState(false);
  const motionBtn = useRef<HTMLButtonElement>(null), view = useRef<HTMLElement>(null);
  const setHeadCb = useRef((t: string | null, q: string | null) => setHead({ t, q })).current;
  const pg = PAGES[current];
  const title = head.t ?? pg.title;
  const navKey = ["priority", "all", "detail"].includes(current) ? "catalog" : current;
  const grp = NAV.find((g) => g.items.some(([k]) => k === navKey))?.group || "기술 탐색";
  const [guide, setGuide] = useState(false);

  useEffect(() => { document.title = `${pg.title} · 시그널 아틀라스`; }, [pg.title]);
  useEffect(() => { window.scrollTo(0, 0); setSideOn(false); }, [current]);
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") setSideOn(false);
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
                <Link key={k} className="nav-item" to={"/" + k} title={label} aria-current={k === navKey ? "page" : undefined}>
                  <span className="ni tf" aria-hidden="true"><NavIcon k={k} /></span><span className="lbl">{label}</span>
                  {k === "review" && ctx && priorityCount(ctx) ? <span className="cnt">{priorityCount(ctx)}</span> : null}
                </Link>
              ))}
            </div>
          ))}</nav>
          <div className="guide-launch"><button type="button" className="nav-item" id="open-guide" aria-label="사용법" title="사용법" aria-haspopup="dialog" onClick={() => setGuide(true)}>
            <span className="ni" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><circle cx="12" cy="12" r="9" /><path d="M9 9a3 3 0 1 1 4.6 2.5Q12 12.4 12 14m0 3v.1" /></svg></span><span className="lbl">사용법</span>
          </button></div>
          <div className="side-foot lbl">
            <div className="side-meta">
              <span>업데이트</span><b>{__BUILD_DATE__}</b>
              <span>자료 출처</span><b>{ctx ? (ctx.source === "supabase" ? "Supabase" : "정적 파일") : "…"}</b>
            </div>
            <Link className="mode-link" to="/m">📱 관람 모드</Link>
          </div>
        </aside>
        <div className="main">
          <header className="top">
            <button className="icon-btn" id="menuBtn" aria-label="메뉴 접기·펼치기" onClick={menu}><svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><rect x="2.5" y="3.5" width="15" height="13" rx="2.5" /><path d="M7.5 3.5v13" /></svg></button>
            <span className="vsep" aria-hidden="true" />
            <nav className="crumb" id="crumb" aria-label="현재 위치"><span>시그널 아틀라스</span><i aria-hidden="true">/</i><span>{grp}</span><i aria-hidden="true">/</i><b aria-current="page">{pg.title}</b></nav>
            <span className="sp" />
            <button className="icon-btn" id="networkMotionBtn" ref={motionBtn} type="button" aria-pressed="false" aria-label="배경 모션 켜기" title="배경 모션 켜기">
              <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true"><path d="m6 6 12 4-8 9L6 6" /><circle cx="6" cy="6" r="2.5" fill="var(--surface)" /><circle cx="18" cy="10" r="2.5" fill="var(--surface)" /><circle cx="10" cy="19" r="2.5" fill="var(--surface)" /><path className="motion-off" d="M3 21 21 3" /></svg>
            </button>
          </header>
          <div className="page-head">
            <div><h1 id="pageTitle">{title}</h1></div>
          </div>
          <main id="view" tabIndex={-1} ref={view} data-page={current}>{children}</main>
        </div>
      </div>
      <div className={"scrim" + (sideOn ? " on" : "")} id="scrim" onClick={() => setSideOn(false)} />
      <aside className="drawer" id="drawer" role="dialog" aria-modal="true" aria-label="근거 상세" aria-hidden="true" />
      <div className="toast" id="toast" role="status" aria-live="polite" />
      {guide && <Modal id="atlas-guide" aria-labelledby="guide-title" onClose={() => { setGuide(false); try { localStorage.setItem("signal-atlas-guide-seen-v1", "1"); } catch { /* 무시 */ } }}>
        <form method="dialog">
          <header><h2 id="guide-title">시그널 아틀라스 사용법</h2><button className="guide-close" aria-label="사용법 닫기">×</button></header>
          <ol className="guide-body">
            <li><span className="guide-symbol" aria-hidden="true"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65">{ICON_PATHS.overview}</svg></span>
              <div><b>후보 현황</b><p>종합 화면의 점을 선택해 기술별 변화를 비교하세요. 기술 후보 목록에서는 검색한 결과를 CSV로 저장할 수 있어요.</p></div></li>
            <li><span className="agent-mini atlas-mini" aria-hidden="true" /><div><b>미래 기술 탐지</b><p>‘탐지 시작’을 누르면 아틀라스가 저장된 자료를 비교해 먼저 검토할 후보를 추천해요.</p></div></li>
            <li><span className="agent-mini glosa-mini" aria-hidden="true" /><div><b>물어보기</b><p>후보와 답변 대상을 선택하고 선정 이유나 근거를 질문하세요.</p></div></li>
          </ol>
          <footer><small>왼쪽 메뉴 하단의 ‘사용법’에서 다시 볼 수 있어요.</small><button className="btn primary" autoFocus>시작하기</button></footer>
        </form>
      </Modal>}
    </HeadCtx.Provider>
  );
}
