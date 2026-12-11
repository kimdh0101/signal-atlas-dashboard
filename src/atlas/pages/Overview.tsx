// 후보 현황 (목업 overview)
import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { assessment, type Brief, type Ctx } from "../core";
import { Choices, HistoryMarkup, MiniTrend, MonthDetails } from "../parts";
import { setS, useS } from "../store";
import { usePageHead } from "../Shell";

export function labelFor(ctx: Ctx, b: Brief, approved: Record<string, boolean>) {
  if (!assessment(ctx.A, b).checks.every(Boolean)) return "근거 보완";
  return approved[b.card.concept] ? "분석자 확정" : "확정 대기";
}
const PRIORITY = ["AI 에이전트 보안", "양자컴퓨팅", "피지컬 AI", "AI 데이터센터 전력–원전", "코딩 에이전트"];

function Reason({ ctx, i }: { ctx: Ctx; i: number | null | undefined }) {
  if (i === undefined) return <>조건에 맞는 후보가 없습니다.</>;
  if (i === null) return <><h3>섀도 AI</h3><p>제안서에서 B(새로운·희소 맥락) 예시로 제시했습니다. ‘AI 에이전트 보안’ 원장 카드에 후속 표현으로 수록됐으며, KISTI 예측 현장추적표에는 shadow AI가 45건, 특이도 59.2배로 기록돼 있습니다.</p></>;
  const b = ctx.briefs[i], a = assessment(ctx.A, b), audit = ctx.A.routeReview[b.card.concept];
  return (
    <article><h3>{b.card.concept}</h3><p><b>{a.rec}</b> · {a.paths.length ? a.paths.join(" · ") : "경로 미확정"}</p>
      {audit?.history ? <HistoryMarkup h={audit.history} compact /> : <><p>{a.why}</p>{audit && <p>최근 3개월 최초 관측 주체 {audit.new.length}곳 · 월별 언급률과 출처는 탐지 근거에서 확인할 수 있습니다.</p>}</>}
      <Link to={`/candidates/${i}`}>탐지 근거 보기 →</Link></article>
  );
}

function CandidateCard({ ctx, b, i, selected, onPick, onMobile }: { ctx: Ctx; b: Brief; i: number; selected: boolean; onPick: () => void; onMobile: () => void }) {
  const [src, setSrc] = useState(-1);
  const c = b.card, a = assessment(ctx.A, b), last = useRef("");
  return (
    <div className={"linked-candidate" + (selected ? " reason-selected" : "")} onFocus={onPick}
      onPointerMove={(e) => { const p = e.clientX + "," + e.clientY; if (p !== last.current) { last.current = p; onPick(); } }}>
      <Link className="atlas-row candidate-card" to={`/detail/${i}`}>
        <div className="card-title"><strong>{c.concept}</strong><b>{a.paths.join(" · ") || "—"}</b></div>
        <small>{c.domain} · {ctx.A.snapshots[c.concept] ? "그림 4 판정" : "내장 원장"}</small>
        <div className="gate-line"><b>공개 기준 {a.checks.filter(Boolean).length}/3</b><span>{a.checks.map((x) => x ? "●" : "○").join(" ")}</span></div>
        <small>{a.checks.map((v, k) => (v ? "✓ " : "△ ") + ["주체", "출처", "실증"][k]).join("　")}</small>
        <p>발전 단계 · {a.stage}</p><b>{a.rec}</b><small>{a.why}</small>
        <MiniTrend A={ctx.A} name={c.concept} src={src} />
        <footer><span>상세 보기</span></footer>
      </Link>
      <Link to={`/candidates/${i}`} aria-label={c.concept + " 탐지 근거 보기"}>탐지 근거 보기 →</Link>
      <MonthDetails A={ctx.A} name={c.concept} src={src} setSrc={setSrc} />
      <button type="button" className="mobile-reason" onClick={onMobile}>판정 이유 보기</button>
    </div>
  );
}

export default function Overview({ ctx }: { ctx: Ctx }) {
  usePageHead("이번 달 미래기술 후보", "최근의 변화에서 여러 출처로 근거가 쌓이는 기술을 살펴보세요.");
  const s = useS(), A = ctx.A;
  const sidebar = useRef<HTMLElement>(null);
  const [active, setActive] = useState<number | null | "first">("first");
  const rank = (b: Brief) => PRIORITY.includes(b.card.concept) ? PRIORITY.indexOf(b.card.concept) : PRIORITY.length;
  const ordered = [...ctx.briefs].sort((x, y) => rank(x) - rank(y));
  const uniq = (xs: string[]) => [...new Set(xs)];
  const filters: [keyof typeof s, string, string, string[]][] = [
    ["domain", "domain", "기술 분야", ["전체", ...uniq(ctx.pack.cards.map((c) => c.domain))]],
    ["statusFilter", "status", "공개 검토", ["전체", "근거 보완", "확정 대기", "분석자 확정"]],
    ["stageFilter", "stage", "발전 단계", ["전체", ...uniq(ctx.briefs.map((b) => assessment(A, b).stage))]],
    ["verdictFilter", "verdict", "에이전트 판정", ["전체", ...uniq(ctx.briefs.map((b) => assessment(A, b).rec))]],
  ];
  const rows = ordered.filter((b) => {
    const a = assessment(A, b);
    return b.card.concept.toLowerCase().includes(s.searchTerm.trim().toLowerCase()) && (s.domain === "전체" || s.domain === b.card.domain)
      && (s.statusFilter === "전체" || s.statusFilter === labelFor(ctx, b, s.approved)) && (s.pathFilter === "전체" || a.paths.includes(s.pathFilter))
      && (s.stageFilter === "전체" || s.stageFilter === a.stage) && (s.verdictFilter === "전체" || s.verdictFilter === a.rec);
  });
  const full = rows.length === ctx.briefs.length;
  const shown = active === "first" ? (rows.length ? ctx.briefs.indexOf(rows[0]) : undefined) : active;
  const cards = rows.map((b) => {
    const i = ctx.briefs.indexOf(b);
    return <CandidateCard key={b.card.concept} ctx={ctx} b={b} i={i} selected={shown === i} onPick={() => setActive(i)}
      onMobile={() => { setActive(i); sidebar.current?.scrollIntoView({ block: "start" }); }} />;
  });
  if (full && cards.length > 5) cards.splice(5, 0, (
    <div key="shadow" className={"linked-candidate extra-shadow" + (shown === null ? " reason-selected" : "")} style={{ alignSelf: "start" }}
      onPointerMove={() => setActive(null)} onFocus={() => setActive(null)}>
      <Link className="atlas-row candidate-card" to="/detail/shadow"><div className="card-title"><strong>섀도 AI</strong><b>B</b></div>
        <small>보안 · 제안서 추가 예시</small><div className="gate-line">공개 기준　—</div><p>발전 단계 · 미평가</p><b>후속 표현 확인</b>
        <small>KISTI 예측 현장추적에서 45건 · 특이도 59.2배. 후보별 월간 관측값은 미수록입니다.</small><footer><span>상세 보기</span></footer></Link>
    </div>
  ));
  const setF = (patch: Parameters<typeof setS>[0]) => { setS(patch); setActive("first"); };

  return (
    <>
      <section className="research-strip"><b>🤖　AI 조사 · 사람의 최종 판단</b><p>원장 후보 34개 중 15개에 탐지 경로가 배정됐고 19개는 경로 판정 보류입니다. 섀도 AI는 제안서의 추가 예시로 함께 표시합니다.</p></section>
      <div className="panel obs-tile catalog-filter">
        <div className="route-tabs" aria-label="탐지 경로">{["전체", "A", "B", "C"].map((p) => (
          <button key={p} data-p={p} aria-pressed={p === s.pathFilter} onClick={() => setF({ pathFilter: p })}>{p === "전체" ? "전체" : p + " · " + A.pathLabels[p]}</button>
        ))}</div>
        <div className="atlas-filters">
          <label>기술 이름<input type="search" className="search" id="atlas-search" value={s.searchTerm} placeholder="기술·개념 검색" onChange={(e) => setF({ searchTerm: e.target.value })} /></label>
          {filters.map(([key, id, label, values]) => (
            <label key={id}>{label}<select id={"atlas-" + id} className="sel" value={s[key] as string} onChange={(e) => setF({ [key]: e.target.value })}><Choices values={values} /></select></label>
          ))}
        </div>
      </div>
      <p className="monthly-key">최근 12개월 · 2025.12.01~2026.11.20　● 관측　○ 0건　× 수집 자료 없음　△ 확인된 하한</p>
      <details className="monthly-method"><summary>월별 집계 기준</summary><p>통합 원장에서 해당 기술의 국·영문 검색식에 맞는 관측 기록을 달력월별로 셌습니다. 한 기록에서 같은 기술이 여러 번 나와도 1건입니다. 위키 조회수는 단위가 달라 제외했고 11월은 20일까지의 부분 집계입니다. 출처에 그 달의 기록이 하나라도 있으면 해당 기술의 일치 기록이 없는 경우 0건입니다. 출처의 기록 자체가 없으면 ×로 표시하고 선을 끊습니다. 전체는 수집된 출처의 합이며, 출처별 수집 여부는 카드 아래에서 확인할 수 있습니다. AI 에이전트와 코딩 에이전트는 일부 채용공고의 본문이 600자까지만 보존됐습니다. 날짜가 확인된 예시 원문을 포함하고, 추가 건수를 월에 배분할 수 없는 구간은 △와 ‘건 이상’으로 표시합니다. 그래프의 높이 척도는 카드별 최댓값에 맞췄습니다.</p></details>
      <div className="catalog">
        <section><h2 id="atlas-count" aria-live="polite">{"원장 후보 " + rows.length + "개" + (full ? " · 추가 예시 1개" : "")}</h2>
          <div id="atlas-list" className="card-grid">{cards.length ? cards : <p>조건에 맞는 후보가 없습니다.</p>}</div></section>
        <aside className="panel obs-tile reasons" ref={sidebar}><h2>에이전트 판정 이유</h2><div id="reason-content" aria-live="polite"><Reason ctx={ctx} i={shown} /></div></aside>
      </div>
    </>
  );
}
