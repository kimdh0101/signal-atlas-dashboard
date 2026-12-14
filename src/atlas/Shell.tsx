// 목업의 앱 뼈대 (배경, 사이드바, 상단 바, 제목 영역) — body.html 구조를 그대로 옮김
import ChatDock from "./ChatDock";
import "./atlas.css";
import "./extra.css";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { priorityCount, type Ctx } from "./core";
import { useS } from "./store";

export const PAGES: Record<string, { title: string; q: string }> = {
  overview: { title: "미래기술 한눈에 보기", q: "2026년 11월 20일 기준 · 저장된 관측 자료와 기존 평가로 검토할 기술을 찾음" },
  catalog: { title: "기술 후보 목록", q: "분야별 변화 비교 · 공개 전 확인할 근거 검토" },
  priority: { title: "기술 후보 목록", q: "우선 검토 필터로 시작 · 조건 변경으로 다른 후보도 확인 가능" },
  all: { title: "기술 후보 목록", q: "분야별 변화 비교 · 공개 전 확인할 근거 검토" },
  detail: { title: "후보 상세", q: "후보가 된 이유와 다음 확인 자료 검토" },
  network: { title: "PST 네트워크", q: "문제와 해결책을 잇는 원문 속 관계 탐색" },
  ask: { title: "물어보기", q: "답변 대상을 바꾸면 마지막 답변을 해당 관점으로 다시 볼 수 있음" },
  candidates: { title: "미래 기술 탐지", q: "아틀라스가 저장된 관측 자료에서 검토할 후보를 찾음" },
  map: { title: "출처별 관측 지도", q: "많이 언급되는 기술 외에 무엇을 살펴봐야 하는가?" },
  review: { title: "근거 검토", q: "왜 이 기술을 주목해야 한다고 판단했는가?" },
  replay: { title: "탐지 성능 검증", q: "선별한 표현의 이후 기업 발표 급증 빈도" },
};
export const NAV: { group: string; items: [string, string][] }[] = [
  { group: "기술 탐색", items: [["overview", "종합 대시보드"], ["candidates", "미래기술 탐지"], ["catalog", "기술 후보 목록"]] },
  { group: "현장 분석", items: [["network", "PST 네트워크"], ["map", "출처별 관측 지도"]] },
  { group: "조사와 검토", items: [["review", "근거 검토"]] },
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

export default function Shell({ ctx, children }: { ctx: Ctx | null; children: ReactNode }) {
  const loc = useLocation();
  useS(); // 근거 검토 판정이 바뀌면 메뉴의 우선 검토 숫자도 다시 계산
  const key = loc.pathname.split("/")[1] || "overview";
  const current = PAGES[key] ? key : "overview";
  const [head, setHead] = useState<{ t: string | null; q: string | null }>({ t: null, q: null });
  const [collapsed, setCollapsed] = useState(false);
  const [sideOn, setSideOn] = useState(false);
  const view = useRef<HTMLElement>(null);
  const setHeadCb = useRef((t: string | null, q: string | null) => setHead({ t, q })).current;
  const pg = PAGES[current];
  const title = head.t ?? pg.title;
  const navKey = ["priority", "all", "detail"].includes(current) ? "catalog" : current;
  const grp = NAV.find((g) => g.items.some(([k]) => k === current))?.group || "현장 변화"; // 목업과 같게: 메뉴에 없는 화면(상세·우선 검토·전체)은 "현장 변화"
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
      </div>
      <div className={"app" + (collapsed ? " collapsed" : "")} id="app">
        <aside className={"side" + (sideOn ? " on" : "")} aria-label="주 메뉴">
          <div className="team">
            <span className="team-mark" aria-hidden="true"><img src="/logo-mark.png" alt="" width="30" height="30" /></span>
            <div className="lbl"><strong><img className="team-word" src="/logo-signal-atlas-bold.png" alt="시그널 아틀라스" width="172" height="17" /></strong><small>미래기술 약신호 분석</small></div>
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
        </aside>
        <div className="main">
          <header className="top">
            <button className="icon-btn" id="menuBtn" aria-label="메뉴 접기·펼치기" onClick={menu}><svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><rect x="2.5" y="3.5" width="15" height="13" rx="2.5" /><path d="M7.5 3.5v13" /></svg></button>
            <span className="vsep" aria-hidden="true" />
            <nav className="crumb" id="crumb" aria-label="현재 위치"><span>시그널 아틀라스</span><i aria-hidden="true">/</i><span>{grp}</span><i aria-hidden="true">/</i><b aria-current="page">{pg.title}</b></nav>
            <span className="sp" />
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
      {ctx && <ChatDock ctx={ctx} />}
      {guide && <Modal id="atlas-guide" aria-labelledby="guide-title" onClose={() => { setGuide(false); try { localStorage.setItem("signal-atlas-guide-seen-v1", "1"); } catch { /* 무시 */ } }}>
        <form method="dialog">
          <header><img className="guide-logo" src="/logo-signal-atlas-bold.png" alt="" width="172" height="17" /><h2 id="guide-title">사용법</h2><button className="guide-close" aria-label="사용법 닫기">×</button></header>
          <ol className="guide-body">
            <li><span className="guide-symbol" aria-hidden="true"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65">{ICON_PATHS.overview}</svg></span>
              <div><b>후보 현황</b><p>종합 화면의 <b className="em">점 선택</b>으로 기술별 변화 비교. 기술 후보 목록에서 검색 결과를 <b className="em">CSV로 저장</b> 가능</p></div></li>
            <li><span className="agent-mini atlas-mini" aria-hidden="true" /><div><b>미래 기술 탐지</b><p><b className="em">‘탐지 시작’</b> 선택 시 아틀라스가 저장된 자료를 비교해 먼저 검토할 후보를 추천</p></div></li>
            <li><span className="agent-mini glosa-mini" aria-hidden="true" /><div><b>물어보기</b><p>오른쪽 아래 <b className="em">말풍선 버튼</b>으로 글로사 열기. 후보와 답변 대상을 선택해 선정 이유·근거 질문</p></div></li>
          </ol>
          <footer><small>왼쪽 메뉴 하단 ‘사용법’에서 다시 확인 가능</small><button className="btn primary" autoFocus>시작하기</button></footer>
        </form>
      </Modal>}
    </HeadCtx.Provider>
  );
}
