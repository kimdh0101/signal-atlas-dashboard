// 종합 대시보드(목업 board)와 기술 후보 목록(목업 catalog)
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { labelFor, manualState, nf, reviewRows, scanCandidate, type Ctx, type RevRow } from "../core";
import { Choices, MiniTrend, rich } from "../parts";
import PipelineLine from "../PipelineLine";
import { S, openChat, setS, useS } from "../store";

const revColor = (r: RevRow) => r.priority === "priority" ? "#3d49b6" : r.priority === "watch" ? "#C06A08" : "#797c9b";
function RevFlag({ ctx, r }: { ctx: Ctx; r: RevRow }) {
  const s = labelFor(ctx, r.b), warn = ["공개 보류", "재검토", "근거 보완"].includes(s);
  return <span className={"rvtag " + (warn ? "need" : "met")}>{warn ? "△" : "✓"} {s}</span>;
}
function revNote(ctx: Ctx, r: RevRow) {
  const m = manualState(r.i);
  if (m.blocked) return "**검토 결과** · 부분 적합 **" + m.partial + "건**, 부적합 **" + m.bad + "건**. 근거 재확인 필요";
  const missed = ctx.A.criteria.filter((_, i) => !r.a.checks[i]);
  return missed.length ? "**추가 확인** · " + missed.join(", ") : labelFor(ctx, r.b) === "분석자 확정" ? "이 브라우저에 확정 기록을 저장했음" : "**세 기준 충족** · 원문 검토 후 공개 여부 결정";
}
const useRows = (ctx: Ctx) => useMemo(() => reviewRows(ctx), [ctx]);

/** 점 위치: 같은 단계에서 20px 안에 겹치면 가로 좌표는 두고 다음 줄로 (목업 plot) */
function placeDots(rows: RevRow[], w: number) {
  const bands: number[][] = [[], [], [], [], []], lane = new Map<RevRow, number>();
  for (const r of [...rows].sort((a, b) => a.score - b.score)) {
    const px = (50 + 50 * r.score) * w / 100, ends = bands[r.level];
    let k = ends.findIndex((end) => px - end >= 20);
    if (k < 0) k = ends.length;
    ends[k] = px; lane.set(r, k);
  }
  let offset = 0;
  const layout = bands.map((ends) => { const count = Math.max(1, ends.length), height = Math.max(48, count * 20 + 8), bottom = offset; offset += height; return { bottom, height, count }; });
  const dots = rows.map((r) => { const { bottom, height, count } = layout[r.level]; return { r, x: 50 + 50 * r.score, y: bottom + height / 2 + (lane.get(r)! - (count - 1) / 2) * 20 }; });
  return { dots, layout, height: offset };
}

export default function Overview({ ctx }: { ctx: Ctx }) {
  const s = useS(), all = useRows(ctx);
  const areaRef = useRef<HTMLDivElement>(null), focusRef = useRef<HTMLElement>(null);
  const [w, setW] = useState(600);
  useLayoutEffect(() => {
    const el = areaRef.current!, measure = () => setW(el.clientWidth || 600);
    measure(); const ro = new ResizeObserver(measure); ro.observe(el); return () => ro.disconnect();
  }, []);
  const passed = all.filter((r) => r.a.paths.length), priority = all.filter((r) => r.priority === "priority");
  const method = ctx.pack.back["12"].precision["가속도×기술성 관문"];
  const rows = all.filter((r) => s.rvDomain === "전체" || r.c.domain === s.rvDomain);
  const focus = rows.find((r) => r.i === s.rvFocus) ?? rows[0];
  const pick = (i: number) => setS({ rvFocus: i });
  const step = (n: number) => pick(rows[(rows.findIndex((r) => r.i === focus.i) + n + rows.length) % rows.length].i);
  const plot = placeDots(rows, w);
  const ticks = ["논의·미확인", "계획·전망", "기술화·실증", "사업화·운영", "산업화·확산"];
  const rising = scanCandidate(ctx.A, focus.b, focus.i).rising.slice(0, 2).map(([src, [x, y]]) => src + " " + nf(x) + " → " + nf(y) + "건").join(" · ");
  const stats: [string, string | number, string, string, string][] = [
    ["전체 후보", all.length, "개", "추가 사례 1개 별도", "all"], ["탐지 경로 확인", passed.length, "개", "경로 보류 " + (all.length - passed.length) + "개", "catalog/confirmed"],
    ["우선 검토", priority.length, "개", "2개 이상 출처에서 증가", "priority"], ["과거 검증 적중률", (method["P@200"] * 100).toFixed(1), "%", "표현 급증 29 / 200 · 2024.11", "replay"]];
  return (
    <div className="rv">
      <div className="rvstats">{stats.map(([t, n, u, m, l]) => <Link key={t} to={"/" + l}><span>{t}<i>↗</i></span><strong>{n}<small>{u}</small></strong><small>{m}</small></Link>)}</div>
      <PipelineLine />
      <div className="rvgrid">
        <section className="rvbox"><div className="rvhead"><h2>관측 변화와 기술 발전 단계</h2>
          <select className="sel" id="rvfield" aria-label="분야별 비교" value={s.rvDomain} onChange={(e) => setS({ rvDomain: e.target.value })}><Choices values={["전체", ...new Set(all.map((r) => r.c.domain))]} /></select></div>
          <div className="rvlegend"><span>우선 검토</span><span>계속 관찰</span><span>경로 보류</span><small id="rvtotal">{rows.length}개 · 점 선택</small></div>
          <div id="rvplot" className="orbit" ref={areaRef}><svg viewBox="0 -10 620 450" role="img" aria-label="관측 변화와 발전 단계 동심원">
            {[0,1,2,3,4].map((k) => <g key={k}><circle cx="150" cy="215" r={40 + k * 42} className="orb-ring" /><text x="146" y={215 - (40 + k * 42) - 5} textAnchor="end" className="orb-lab">{ticks[4 - k]}</text></g>)}
            <path d="M150 215 L 520 -15 A 415 415 0 0 1 520 445 Z" className="orb-sweep" />
            {rows.map((r) => { const ang = -Math.max(-1, Math.min(1, r.score * 2.4)) * 0.95, rad = 40 + (4 - r.level) * 42 + ((r.i * 37) % 17) - 8, x = 150 + rad * Math.cos(ang), y = 215 + rad * Math.sin(ang); const sel = r.i === focus.i; return (
              <g key={r.i} className="orb-dot" data-dot={r.i} tabIndex={0} aria-pressed={sel} onClick={() => pick(r.i)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(r.i); } }} role="button" aria-label={r.c.concept + " · " + r.pre + " → " + r.post + "건"}><title>{r.c.concept + " · " + r.pre + " → " + r.post + "건 · " + (r.score > 0 ? "+" : "") + (100 * r.score).toFixed(1)}</title><circle cx={x} cy={y} r={sel ? 16 : 0} className="orb-halo" /><circle cx={x} cy={y} r={sel ? 7 : 5} fill={revColor(r)} stroke="#fff" strokeWidth="1.5" />{sel && <text x={x + 12} y={y - 12} className="orb-name">{r.c.concept}</text>}</g>); })}
          </svg></div>
          <details><summary>그래프와 우선순위 산정 기준</summary>가로축은 (후반 − 전반) ÷ (전반 + 후반) × 100임. 두 반기 합계가 0이면 중앙에 표시함. 세로축은 저장된 최고 단계이며 대표 사례 4개는 사전 판정에 맞췄음. 같은 단계에서 겹치는 점은 가로 좌표를 유지하고 위아래로 나눔. 오픈소스·앱·위키를 제외한 출처 중 전반 1건 이상, 후반 3건 이상이면서 증가한 출처가 2종 이상이고 탐지 경로가 있는 후보부터 검토함. 관측량은 수집 범위에 영향을 받음</details></section>
        <section className="rvbox rvfocus" ref={focusRef}><div className="rvhead"><h2>선택한 후보</h2><div><button id="rvprev" aria-label="이전 후보" onClick={() => step(-1)}>‹</button> <button id="rvnext" aria-label="다음 후보" onClick={() => step(1)}>›</button></div></div>
          <div id="rvinfo" aria-live="polite"><div className="rvtitle">{focus.c.concept}</div><div className="rvline"><RevFlag ctx={ctx} r={focus} /> <small>공개 기준 {focus.pass}/3 · {focus.a.stage}</small></div>
            <div className="rvpair"><div>전반 6개월<b>{nf(focus.pre)}건</b></div><span>→</span><div>후반 6개월<b>{nf(focus.post)}건</b></div><div>증가 출처<b>{focus.rise}종</b></div></div>
            <p>{rich(revNote(ctx, focus))}</p><small style={{ display: "block", marginBottom: 12 }}>{rising || "증가 조건을 충족한 출처 없음"}</small>
            {ctx.A.monthlyActual.uncertain[focus.c.concept] && <small className="rvcaution">일부 채용 자료가 불완전해 실제 건수는 더 많을 수 있음</small>}
            <div className="rvlinks"><Link className="rvprimary" to={"/detail/" + focus.i}>후보 상세 →</Link><Link to={"/candidates/" + focus.i}>탐지 근거</Link><button type="button" className="linklike" onClick={() => openChat(focus.i)}>물어보기</button></div></div></section>
      </div>
      <section className="rvbox rvlist"><div className="rvhead"><h2>분야별 검토 순서</h2><Link to="/all">전체 목록 보기 →</Link></div>
        <div className="rvcolumns"><span>기술명</span><span>증가 출처</span><span>전반 → 후반 6개월</span><span>검토 상태</span></div>
        <div id="rvshort">{rows.slice(0, 5).map((r) => <button key={r.i} data-row={r.i} aria-pressed={r.i === focus.i} onClick={() => { pick(r.i); focusRef.current?.scrollIntoView({ block: "nearest" }); }}><b>{r.c.concept}</b><span>{r.rise}종 증가</span><span>{nf(r.pre)} → {nf(r.post)}건</span><RevFlag ctx={ctx} r={r} /></button>)}</div></section>
      <div className="rvfine">반기 비교 2025.11.21 – 2026.11.20　·　월별 그래프 2025.12 – 2026.11.20　·　탐지 경로 판정 기준월 2026.10</div>
    </div>
  );
}

const VERDICT: Record<string, string> = { priority: "우선 검토", watch: "계속 관찰", pending: "경로 미확정" };
type FilterKey = "domain" | "pathFilter" | "statusFilter" | "stageFilter" | "verdictFilter" | "sortKey";

export function Catalog({ ctx }: { ctx: Ctx }) {
  const s = useS(), all = useRows(ctx), pathname = useLocation().pathname, page = pathname.split("/")[1];
  // #/priority·#/all 로 들어오면 필터를 처음 상태로 (목업 catalog 첫 줄)
  useEffect(() => {
    if (page === "catalog" && pathname === "/catalog/confirmed") setS({ domain: "전체", pathFilter: "경로 확인", statusFilter: "전체", stageFilter: "전체", sortKey: "전체", searchTerm: "", verdictFilter: "전체" });
    if (["priority", "all"].includes(page)) setS({ domain: "전체", pathFilter: "전체", statusFilter: "전체", stageFilter: "전체", sortKey: "전체", searchTerm: "", verdictFilter: page === "priority" ? "우선 검토" : "전체" });
  }, [page, pathname]);
  const filters: [FilterKey, string, string[]][] = [
    ["domain", "분야", [...new Set(all.map((r) => r.c.domain))]], ["pathFilter", "탐지 경로", ["경로 확인", "A · 가속도", "B · 희소 맥락", "C · 사건·출처 변화", "경로 보류"]],
    ["statusFilter", "공개 검토", ["공개 보류", "재검토", "근거 보완", "확정 대기", "분석자 확정"]], ["stageFilter", "발전 단계", [...new Set(all.map((r) => r.a.stage))]],
    ["verdictFilter", "검토 순서", ["우선 검토", "계속 관찰", "경로 미확정"]], ["sortKey", "추천순", ["증가 건수순", "기준 충족순", "이름순"]]];
  const val = (k: FilterKey, xs: string[]) => xs.includes(s[k]) ? s[k] : "전체";
  const [domain, path, status, stage, verdict, sort] = filters.map(([k, , xs]) => val(k, xs));
  const norm = (t: string) => t.toLowerCase().replace(/\s/g, "");
  const match = (t: string) => norm(t).includes(norm(s.searchTerm));
  const rows = all.filter((r) => match(r.c.concept) && (domain === "전체" || domain === r.c.domain)
    && (path === "전체" || (path === "경로 확인" ? r.a.paths.length > 0 : path === "경로 보류" ? !r.a.paths.length : r.a.paths.includes(path[0])))
    && (status === "전체" || status === labelFor(ctx, r.b)) && (stage === "전체" || stage === r.a.stage)
    && (verdict === "전체" || verdict === VERDICT[r.priority]));
  if (sort === "이름순") rows.sort((a, b) => a.c.concept.localeCompare(b.c.concept, "ko"));
  if (sort === "기준 충족순") rows.sort((a, b) => b.pass - a.pass);
  if (sort === "증가 건수순") rows.sort((a, b) => b.post - b.pre - (a.post - a.pre));
  const shadow = match("섀도 AI shadow AI") && ["전체", "보안"].includes(domain) && ["전체", "B · 희소 맥락"].includes(path) && [stage, status, verdict].every((x) => x === "전체");
  const csv = () => {
    const out = [["기술", "분야", "경로", "전반 6개월", "후반 6개월", "증가 출처 수", "공개 기준 충족 수", "검토 상태", "발전 단계", "저장된 판정", "비교 기간"],
      ...rows.map((r) => [r.c.concept, r.c.domain, r.a.paths.join("+"), r.pre, r.post, r.rise, r.pass, labelFor(ctx, r.b), r.a.stage, r.a.rec, "2025.11.21–2026.11.20"])]
      .map((row) => row.map((v) => '"' + String(v).replace(/"/g, '""') + '"').join(",")).join("\r\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" })); a.download = "시그널_아틀라스_후보.csv"; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  };
  return (
    <div className="rv">
      <section className="rvbox rvfilters"><input type="search" className="search" placeholder="기술 이름 검색" aria-label="기술 이름 검색" value={s.searchTerm} onChange={(e) => setS({ searchTerm: e.target.value })} />
        {filters.map(([k, label, xs], n) => <select key={k} className="sel" aria-label={label} value={[domain, path, status, stage, verdict, sort][n]} onChange={(e) => setS({ [k]: e.target.value })}><option value="전체">{label}</option><Choices values={xs} /></select>)}
        <button id="rvreset" onClick={() => setS({ searchTerm: "", domain: "전체", pathFilter: "전체", statusFilter: "전체", stageFilter: "전체", verdictFilter: "전체", sortKey: "전체" })}>초기화</button></section>
      <div className="rvhead"><h2 id="rvcount" aria-live="polite">{"후보 " + rows.length + "개" + (shadow ? " · 추가 사례 1개" : "")}</h2><button id="rvcsv" disabled={!rows.length} onClick={csv}>CSV 저장 ↓</button></div>
      <details><summary>범례와 정렬 기준</summary>● 관측　○ 0건　× 자료 없음　△ 최소 확인 건수. 추천순은 경로 확인 여부, 증가 출처 수, 반기 증가 건수 순임. 반기 비교에서는 오픈소스·앱·위키를 제외함. 월별 추이는 위키를 제외한 전체 출처임. 기존 평가와 계산된 검토 순서는 다를 수 있음. 추가 사례는 CSV에서 제외함</details>
      <div id="rvcards">{rows.length || shadow ? <>
        {rows.map((r) => <article key={r.i} className="rvbox"><div className="rvhead"><small>{r.c.domain} · {r.a.paths.join(" + ") || "경로 보류"}</small><RevFlag ctx={ctx} r={r} /></div>
          <h2>{r.priority === "priority" && <span className="priority-flag">우선 검토</span>}<Link to={"/detail/" + r.i}>{r.c.concept}</Link></h2><div>{r.a.stage} · 공개 기준 {r.pass}/3</div><MiniTrend A={ctx.A} name={r.c.concept} /><p>{rich(revNote(ctx, r))}</p>
          <div className="rvlinks"><Link to={"/detail/" + r.i}>상세 보기 →</Link><Link to={"/candidates/" + r.i}>탐지 근거</Link></div></article>)}
        {shadow && <article className="rvbox"><small>추가 사례 · B</small><h2>섀도 AI</h2><p>AI 에이전트 보안의 후속 표현임. 개별 월별 수치와 공개 판정은 없음</p><Link to="/detail/shadow">상세 보기 →</Link></article>}
      </> : <p>검색 조건 변경 또는 초기화</p>}</div>
    </div>
  );
}
