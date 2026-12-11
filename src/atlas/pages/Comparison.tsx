// 7개 표현의 규칙 비교 실험 (목업 renderCandidates와 그 보조 함수, paintSignal)
import { createElement, Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import type { Any, AtlasExtra, Ctx } from "../core";
import { AgentRobot, FlowContent, FlowLink } from "../flow";

const MONTHS = ["2025-11", "2025-12", "2026-01", "2026-02", "2026-03", "2026-04", "2026-05", "2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11"];
const COLORS = ["#007768", "#a24e20", "#665496", "#456924", "#315ea4", "#ac3971", "#297e99", "#977212", "#754abe", "#596475", "#9b4740"];
const ALL = "전체 공통 출처 합계";

const monthGap = (a?: string, b?: string) => (!a || !b ? null : (Number(b.slice(0, 4)) * 12 + Number(b.slice(5))) - (Number(a.slice(0, 4)) * 12 + Number(a.slice(5))));

function Marked({ q, term }: { q: string; term: string }) {
  const at = q.toLowerCase().indexOf(term.toLowerCase());
  return at < 0 ? <>{q}</> : <>{q.slice(0, at)}<mark>{q.slice(at, at + term.length)}</mark>{q.slice(at + term.length)}</>;
}

// 분기 그래프가 화면에 들어오면 한 번 그려지게 (목업 quarter-trend 요소)
if (!customElements.get("quarter-trend")) customElements.define("quarter-trend", class extends HTMLElement {
  observer?: IntersectionObserver;
  connectedCallback() {
    this.observer = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { this.classList.add("in-view"); this.observer?.disconnect(); } }, { threshold: 0.25 });
    this.observer.observe(this);
  }
  disconnectedCallback() { this.observer?.disconnect(); }
});

interface Monthly { run: number; compare: boolean; setCompare: (v: boolean) => void; pref: string; setPref: (v: string) => void; playing: boolean; setPlaying: (v: boolean) => void }

function MonthlyChart({ A, term, peer, m }: { A: AtlasExtra; term: string; peer: string; m: Monthly }) {
  const single = A.monthlyCounts[term], other = A.monthlyCounts[peer];
  const common = Object.keys(single).filter((k) => k in other), choices = [...common, ALL];
  const src = choices.includes(m.pref) ? m.pref : common[0];
  const seriesAt = (rec: Any) => src !== ALL ? rec[src] : rec[common[0]].map((_: Any, i: number) => common.every((k) => rec[k][i] != null) ? common.reduce((n, k) => n + rec[k][i], 0) : null);
  const data: Record<string, (number | null)[]> = m.compare ? { [term]: seriesAt(single), [peer]: seriesAt(other) } : single;
  const values = Object.values(data).flat().filter((n): n is number => n != null), step = Math.max(1, Math.ceil(Math.max(...values) / 4));
  const x = (i: number) => 42 + 48 * i, y = (n: number) => 182 - 150 * n / (step * 4);
  const series = Object.entries(data);
  const marked = src === ALL || !m.compare ? A.evidenceSources[term]?.[0] : src;
  const notes = (m.compare ? [term, peer] : [term]).map((n, j) => {
    const d = A.sourceEvidence[n]?.months?.[marked], i = MONTHS.indexOf(d);
    if (i < 0) return null;
    const label = n + " · " + marked + " 누적 3건 · " + d;
    return <g key={n} tabIndex={0} data-tip={label} aria-label={label}><path d={`M${x(i)} 25v156`} stroke="var(--sub)" strokeDasharray="3 4" /><text x={x(i)} y={15 + 10 * j} textAnchor="middle">{j ? "비교" : "후보"} ③</text></g>;
  });
  const has = (k: string) => m.compare ? src === k : Boolean(data[k]);
  return (
    <section className="mention-bars monthly"><h3>{term}{m.compare ? " · " + peer : ""} 월별 언급 추이</h3>
      <div className="month-controls">
        <label>그래프 보기 <select className="sel" id="month-mode" value={m.compare ? "pair" : "single"} onChange={(e) => m.setCompare(e.target.value === "pair")}>
          <option value="pair">후보와 비교 대상</option><option value="single">후보의 출처별 추이</option></select></label>
        {m.compare && <label>공통 출처 <select className="sel" id="month-source" value={src} onChange={(e) => m.setPref(e.target.value)}>{choices.map((k) => <option key={k}>{k}</option>)}</select></label>}
      </div>
      <p>2025.11.21–2026.11.20 · 달력 월별 확인 건수. 양 끝의 11월은 일부 기간입니다.</p>
      <div className="monthly-legend">{series.map(([k], j) => <span key={k}><i style={{ background: COLORS[j] }} />{k}</span>)}</div>
      <div className="monthly-scroll"><svg viewBox="0 0 650 220" role="img" aria-label="월별 확인 건수. 아래 표에서 정확한 값 확인"><text x="15" y="18">건수</text>
        {Array.from({ length: 5 }, (_, i) => <g key={"g" + i}><path d={`M42 ${y(i * step)}h576`} stroke="currentColor" opacity=".15" /><text x="34" y={y(i * step) + 4} textAnchor="end">{i * step}</text></g>)}
        {MONTHS.map((mo, i) => <text key={mo} x={x(i)} y="205" textAnchor="middle">{mo.endsWith("-01") || !i ? mo.slice(2).replace("-", ".") : +mo.slice(-2) + "월"}</text>)}
        {notes}
        <g key={m.run} className={"month-series" + (m.playing ? " month-playing" : "")} onAnimationEnd={() => m.setPlaying(false)}>{series.map(([name, counts], j) => {
          let on = false, path = "";
          const points = counts.map((n, i) => {
            if (n === null) { on = false; return null; }
            path += (on ? "L" : "M") + x(i) + " " + y(n); on = true;
            const tip = MONTHS[i] + " · " + name + " " + n + "건";
            return <circle key={i} tabIndex={0} data-tip={tip} aria-label={tip} cx={x(i)} cy={y(n)} r="3.3"><title>{tip}</title></circle>;
          });
          return <g key={name} stroke={COLORS[j]} fill={COLORS[j]}><path d={path} strokeWidth="2.5" fill="none" />{points}</g>;
        })}</g></svg></div>
      <button type="button" className="btn sm" id="month-play" onClick={() => m.setPlaying(!m.playing)}>{m.playing ? "전체 바로 보기" : "흐름 다시 보기"}</button>
      <p>{has("채용공고") ? "채용공고는 날짜가 확인된 사례만 표시합니다. " : ""}{has("오픈소스(Hugging Face)") ? "Hugging Face 관측 건수에는 수집 상한이 적용됩니다. " : ""}
        {src === ALL && m.compare ? "공통 " + common.length + "개 출처가 모두 집계된 달만 합산합니다. " : ""}{notes.some(Boolean) ? "③은 " + marked + "에서 세 번째 관측이 기록된 달입니다. " : ""}빈 구간은 집계 미확인입니다.</p>
      <details><summary>월별 수치와 집계 기준 보기</summary>
        <p>통합 관측의 본문과 연결 가능한 원문에서 다음 표현을 검색했습니다. {term} ({A.monthlyPatterns[term]}){m.compare ? " / " + peer + " (" + A.monthlyPatterns[peer] + ")" : ""}. {m.compare ? src + " 자료에서 각 표현을 동일한 월 구간으로 집계했습니다." : Object.keys(data).length === 1 ? "기업 공식 발표 문서를 대상으로 집계했습니다." : "후보 카드에 수록된 출처를 대상으로 날짜가 있는 원문 예시도 포함했습니다."} 같은 출처·날짜·링크는 한 번만 셌습니다. 기존 카드의 반기 집계와 포함 범위가 다릅니다. 0은 이 방식으로 확인된 기록이 0건, —는 확인되지 않은 기간입니다.</p>
        <div className="monthly-scroll"><table><thead><tr><th scope="col">월</th>{series.map(([k]) => <th key={k} scope="col">{k}</th>)}</tr></thead>
          <tbody>{MONTHS.map((mo, i) => <tr key={mo}><th scope="row">{mo}</th>{series.map(([k, v]) => <td key={k}>{v[i] ?? "—"}</td>)}</tr>)}</tbody></table></div>
      </details>
    </section>
  );
}

function ObservationMatrix({ A, term, peer }: { A: AtlasExtra; term: string; peer: string }) {
  const records = [A.halfYearCounts[term], A.halfYearCounts[peer]];
  const sources = [...new Set([...A.evidenceSources[term], ...records.flatMap(Object.keys)])] as string[];
  const peak = Math.max(1, ...records.flatMap((r) => Object.values(r).flat() as number[]));
  const cells = (v?: number[]) => !v ? <><td aria-label="집계 없음">—</td><td aria-label="집계 없음">—</td></>
    : <>{v.map((n, i) => <td key={i}><span className="mx-value"><i aria-hidden="true" style={{ width: 100 * n / peak + "%" }} /><b>{n}</b></span></td>)}</>;
  return (
    <section className="half-matrix"><h4>출처별 관측 건수</h4><p>2025.11.21–2026.11.20 · 막대 길이는 관측 건수에 비례합니다. 0은 관측 0건, —는 집계 없음입니다.</p>
      <div className="mx-scroll"><table aria-label="후보와 비교 대상의 앞뒤 6개월 출처별 관측 건수"><thead>
        <tr><th rowSpan={2} scope="col">출처</th>{[term, peer].map((n, i) => <th key={n} colSpan={2} scope="colgroup"><small>{i ? "비교 대상" : "후보"}</small>{n}</th>)}</tr>
        <tr>{["앞 6개월", "뒤 6개월", "앞 6개월", "뒤 6개월"].map((t, i) => <th key={i} scope="col">{t}</th>)}</tr></thead>
        <tbody>{sources.map((k) => <tr key={k}><th scope="row">{k}</th>{cells(records[0][k])}{cells(records[1][k])}</tr>)}</tbody></table></div>
    </section>
  );
}

const GROUPS: [string, string[]][] = [["개발·오픈소스", ["개발자·기술 커뮤니티", "오픈소스(GitHub)", "오픈소스(Hugging Face)"]], ["산업·채용", ["기업 공식 발표", "채용공고", "앱 출시"]], ["확산·담론", ["SNS", "인물 발언", "영상(YouTube)"]], ["기관·정책", ["KISTI 발표", "국내외 기관 발표"]]];

function ChannelCharts({ A, term, peer }: { A: AtlasExtra; term: string; peer: string }) {
  const names = [term, peer], r = names.map((n) => A.sourceEvidence[n]), counts = names.map((n) => A.halfYearCounts[n]);
  const keys = [...new Set(counts.flatMap(Object.keys))].sort((a, b) => (r[0].months[a] || "9999").localeCompare(r[0].months[b] || "9999") || a.localeCompare(b));
  const x = (m?: string) => m ? 180 + monthGap("2025-11", m)! * 29 : 595;
  const delta = (v?: number[]) => v ? v[1] - v[0] : null;
  const peak = Math.max(1, ...counts.flatMap((o) => Object.values(o).map((v) => Math.abs(delta(v as number[])!))));
  const Wing = ({ v }: { v?: number[] }) => { const d = delta(v); return (
    <div className="wing"><span>{d === null ? "집계 없음" : (v![0] === 0 && d > 0 ? "신규 · " : "") + (d > 0 ? "+" : "") + d + "건"}</span>
      <i style={{ width: Math.abs(d || 0) * 100 / peak + "%", background: `var(--${d! < 0 ? "sub" : "g0"})` }} /></div>); };
  return (
    <section className="g-section">
      <h4>전체 출처의 세 번째 관측 월</h4><p>● {term}　◆ {peer} · 오른쪽 회색 표식의 집계 상태는 행을 선택하면 확인할 수 있습니다.</p>
      <div className="g-scroll"><svg className="g-timeline" viewBox={`0 0 760 ${64 + 32 * keys.length}`} aria-label="출처별 누적 3건 도달 월과 시차">
        {["25.11", "26.01", "03", "05", "07", "09", "11"].map((t, i) => <text key={i} x={180 + 58 * i} y="18" textAnchor="middle">{t}</text>)}
        <text x="595" y="18" textAnchor="middle">미도달·미집계</text>
        {keys.map((k, i) => {
          const y = 47 + i * 32, dates = r.map((v) => v.months[k]), gap = monthGap(dates[0], dates[1]);
          const tip = names.map((n, j) => n + " · " + (dates[j] || (k in counts[j] ? "3건 미도달" : "집계 없음"))).join(" / ");
          return <g key={k} className="src-row" tabIndex={0} data-tip={tip} aria-label={k + " " + tip}><text x="0" y={y + 4}>{k}</text><path d={`M180 ${y}h348`} className="g-grid" />
            {gap !== null && <path d={`M${x(dates[0])} ${y - 4}L${x(dates[1])} ${y + 4}`} className="g-link" />}
            <circle cx={x(dates[0])} cy={y - 4} r="4" className={dates[0] ? "g-one" : "g-na"} /><path d={`M${x(dates[1])} ${y - 1}l5 5 -5 5 -5 -5Z`} className={dates[1] ? "g-two" : "g-na"} />
            <text x="643" y={y + 4}>{gap === null ? "—" : gap === 0 ? "같은 달" : (gap > 0 ? "후보" : "비교군") + " " + Math.abs(gap) + "개월 선행"}</text></g>;
        })}</svg></div>
      <h4>출처 구성비</h4><p>관측 기록 기준입니다. 일별 위키 조회수는 집계 단위가 달라 제외했습니다.</p>
      <div className="g-mix">{names.map((n, j) => {
        const vals = GROUPS.map(([, ks]) => ks.reduce((s, k) => s + (r[j].counts[k] || 0), 0)), total = vals.reduce((a, b) => a + b, 0);
        return <article key={n}><b>{n}</b> · 총 {total}건<div className="g-stack">{vals.map((v, i) => v ? <span key={i} style={{ width: 100 * v / total + "%", background: `var(--g${i})` }} tabIndex={0} data-tip={GROUPS[i][0] + " " + v + "건"} /> : null)}</div>
          <small>{vals.map((v, i) => GROUPS[i][0] + " " + (100 * v / total).toFixed(1) + "%").join(" · ")}</small></article>;
      })}</div>
      <h4>앞 6개월 대비 뒤 6개월 증감</h4>
      <div className="g-wings"><b>{term}</b><b>출처</b><b>{peer}</b>{keys.map((k) => <Fragment key={k}><Wing v={counts[0][k]} /><span>{k}</span><Wing v={counts[1][k]} /></Fragment>)}</div>
    </section>
  );
}

function ContextGate({ A, ctx, n }: { A: AtlasExtra; ctx: Ctx; n: string }) {
  const r = A.sourceEvidence[n], m = A.peerRecords[n].m;
  const sample = (ctx.flow.cases as Any[]).find((c) => c.term === n)?.samples?.find((e: Any) => e.quote?.toLowerCase().includes(n.toLowerCase())) || A.guideContexts[n];
  return <>
    <ol className="gate-steps"><li>저빈도·증가형 · 기업 문서 {r.docs}건</li><li>최근 4분기 집중도 · {r.recent}/{r.docs}건 ({m["최근 4분기 비중"]})</li><li><strong>{m["기술 표현 검수"]}</strong> · {m["검수 기록"]}</li></ol>
    {sample && <><blockquote><Marked q={sample.quote} term={n} /></blockquote><FlowLink url={sample.url} label={[sample.actor, sample.date].filter(Boolean).join(" · ") || "원문"} /></>}
  </>;
}

function SlopeChart({ A, names, log, setLog }: { A: AtlasExtra; names: string[]; log: boolean; setLog: (v: boolean) => void }) {
  const pairs = names.map((n) => [A.sourceEvidence[n].pre_rate, A.sourceEvidence[n].post_rate]);
  const vals = pairs.map(([a, b]) => log ? [0, Math.log2(b / a)] : [a * 100, b * 100]);
  const hi = Math.max(...vals.flat(), 0.001), lo = Math.min(0, ...vals.flat()), y = (v: number) => 105 - 78 * (v - lo) / (hi - lo);
  return (
    <section className="g-section"><h4>탐지 기준 전후의 기업 문서 비중</h4>
      <label>눈금 <select className="sel" id="slope-mode" value={log ? "log" : "linear"} onChange={(e) => setLog(e.target.value === "log")}><option value="linear">문서 비중 (%)</option><option value="log">이전 대비 배수 (로그)</option></select></label>
      <svg className="g-slope" viewBox="0 0 400 140" role="img" aria-label="두 표현의 기준 시점 전후 변화"><text x="200" y="13" textAnchor="middle">2024년 11월 기준</text><path className="g-grid" d="M200 18v92" strokeDasharray="3 3" />
        {[lo, (lo + hi) / 2, hi].map((v, i) => <g key={i}><path className="g-grid" d={`M65 ${y(v)}h275`} /><text x="57" y={y(v) + 4} textAnchor="end">{log ? (2 ** v).toFixed(1) + "배" : v.toFixed(1) + "%"}</text></g>)}
        {vals.map(([a, b], j) => <g key={j} className={"slope-" + j}><path d={`M75 ${y(a)}L325 ${y(b)}`} /><circle cx="75" cy={y(a)} r="4" /><circle cx="325" cy={y(b)} r="4" /></g>)}
        <text x="75" y="130" textAnchor="middle">탐지 이전</text><text x="325" y="130" textAnchor="middle">이후 확인</text></svg>
      {names.map((n, j) => <p key={n}><i className="slope-key" style={{ background: `var(--g${j})` }} /><b>{n}</b>　{log ? "1 → " + (pairs[j][1] / pairs[j][0]).toFixed(1) + "배" : pairs[j].map((v) => (v * 100).toFixed(2) + "%").join(" → ")} · 기준 이전 발행 주체 {A.peerRecords[n].m["기준 이전 발행 주체"]}</p>)}
    </section>
  );
}

function CandidateEvidence({ A, ctx, c, term, peer, path, m, log, setLog }: { A: AtlasExtra; ctx: Ctx; c: Any; term: string; peer: string; path: string; m: Monthly; log: boolean; setLog: (v: boolean) => void }) {
  const names = [term, peer], se = A.sourceEvidence;
  const Panel = ({ name, i, children }: { name: string; i: number; children: ReactNode }) => <article className="proof-panel"><small>{i ? "비교 대상" : "탐지 후보"}</small><h4>{name}</h4>{children}</article>;
  let title: string, subtitle: string, file: string, display: ReactNode, conclusion = "";
  if (path === "C") {
    const sources: string[] = A.evidenceSources[term];
    const month = (d: string) => Number(d.slice(0, 4)) * 12 + Number(d.slice(5));
    const months = names.flatMap((n) => sources.map((k) => se[n].months[k])).filter(Boolean).sort();
    const first = month(months[0]), last = month(months[months.length - 1]);
    title = "어느 출처에서 관측이 먼저 쌓였나요?"; subtitle = "각 핀은 수집 자료에서 세 번째 관측이 기록된 달입니다. 두 기술을 같은 기간과 눈금으로 비교합니다."; file = "knowledge_cards_1y.json";
    const offset = (mo: number) => last === first ? 121 : 242 * (mo - first) / (last - first);
    display = names.map((name, i) => {
      const dates = sources.map((k) => se[name].months[k]), gap = monthGap(dates[0], dates[1]);
      const leader = gap === null ? "두 출처의 도달 월이 모두 필요합니다" : gap === 0 ? "두 출처가 같은 달에 도달" : sources[gap > 0 ? 0 : 1] + " 선행";
      return (
        <article key={name} className="proof-panel reach-card"><header><div><small>{i ? "비교 대상" : "탐지 후보"}</small><h4>{name}</h4></div>
          <div className="reach-result"><strong>{gap === null ? "시차 미확인" : gap === 0 ? "같은 달" : <>{Math.abs(gap)}<small>개월</small></>}</strong><span>{leader}</span></div></header>
          <div className="time-scene reach-scene"><svg viewBox="0 0 365 174" role="img" aria-label={name + " · " + leader}>
            <path className="reach-edge" d="M34 145h261l41 -65v5l-41 65H34Z" /><path className="reach-floor" d="M34 145h261l41 -65H75Z" />
            {Array.from({ length: last - first + 1 }, (_, k) => <path key={k} d={`M${44 + offset(first + k)} 144l40 -64`} className="reach-gridline" />)}
            {dates.map((d, j) => {
              const x0 = j ? 53 : 75, y = j ? 130 : 95, x = d ? x0 + offset(month(d)) : 0;
              return <g key={j}><path className={"reach-rail r" + j} d={`M${x0} ${y}h242`} />
                {d && <g className={"time-pin r" + j}><ellipse className="reach-shadow" cx={x} cy={y} rx="7" ry="2.7" /><path className="reach-stem" d={`M${x} ${y}v-29`} /><circle cx={x} cy={y - 29} r="4.5" />
                  <rect className="date-tag" x={x - 29} y={y - 55} width="58" height="19" rx="5" /><text x={x} y={y - 41} textAnchor="middle">{d}</text></g>}</g>;
            })}
            <g className="reach-axis"><text x="43" y="165">{months[0]}</text><text x="286" y="165" textAnchor="end">{months[months.length - 1]}</text></g></svg>
            <ul>{sources.map((k, j) => <li key={k}><i className={"r" + j} /><span>{k}</span><b>{dates[j] || "3건 미도달"}</b></li>)}</ul></div>
        </article>
      );
    });
  } else if (path === "B") {
    title = "드물게 나온 표현이 최근에 몰렸나요?"; subtitle = "네모 한 칸은 이 표현이 등장한 기업 문서 한 건입니다. 색을 채운 칸은 최근 4분기에 나온 문서입니다."; file = "emergence_weak_signal_type_terms.csv · 검수표_에이전트판정_사람확인용.xlsx";
    display = names.map((n, i) => { const r = se[n]; return (
      <Panel key={n} name={n} i={i}><strong>최근 {r.recent}건 <small>/ 전체 {r.docs}건</small></strong>
        <div className="proof-units" aria-hidden="true">{Array.from({ length: r.docs }, (_, k) => <i key={k} className={k < r.recent ? undefined : "older"} />)}</div>
        <span>기술 표현 검수 · {A.peerRecords[n].m["기술 표현 검수"]}</span><ContextGate A={A} ctx={ctx} n={n} /></Panel>); });
    conclusion = term + " · 기술 표현 검수 " + A.peerRecords[term].m["기술 표현 검수"] + ". " + A.peerRecords[term].m["검수 기록"] + " (" + c.rec + ")";
  } else {
    title = "탐지 당시 얼마나 자주 등장했나요?"; subtitle = "2024년 11월을 기준으로 기업 발표 중 해당 표현이 등장한 문서 비중을 비교했습니다. 이후 비중은 사후 확인값입니다."; file = "backtest_candidates_cut12.csv";
    const max = Math.ceil(Math.max(...names.flatMap((n) => [se[n].pre_rate, se[n].post_rate])) * 100);
    display = names.map((n, i) => { const r = se[n]; return (
      <Panel key={n} name={n} i={i}>{([["탐지 이전", r.pre_rate], ["이후 확인", r.post_rate]] as [string, number][]).map(([label, v]) =>
        <div key={label} className="proof-lane"><span>{label}</span><b>{(v * 100).toFixed(2)}%</b><div className="proof-bar"><i style={{ width: v * 10000 / max + "%" }} /></div></div>)}
        <small>공통 눈금 0–{max}% · 탐지 이전 {r.pre_df}건</small></Panel>); });
    const k = se[term];
    conclusion = term + " · 탐지 이전 기업 문서 " + k.pre_df + "건, 가속도 " + k.accel.toFixed(2) + "점. 이후 확인된 문서 비중은 " + (k.post_rate * 100).toFixed(2) + "%였습니다.";
  }
  return <>
    <MonthlyChart A={A} term={term} peer={peer} m={m} />
    <section className="proof"><h3>{title}</h3><p>{subtitle}</p><div className="proof-grid">{display}</div>
      {conclusion && <p className="proof-note">{conclusion}</p>}
      {path === "C" ? <><ChannelCharts A={A} term={term} peer={peer} /><ObservationMatrix A={A} term={term} peer={peer} /></> : path === "A" ? <SlopeChart A={A} names={names} log={log} setLog={setLog} /> : null}
      <small>자료 · {file}</small></section>
  </>;
}

function peerInsight(A: AtlasExtra, term: string, peer: string, a: Any, b: Any, path: string) {
  let reason: string = A.matchReasons[term]?.[peer], metric: string, left: string, right: string, reading: string, marked: string[];
  let plotTitle: string, scale: string, body: ReactNode;
  const pairs: [string, Any][] = [[term, a], [peer, b]];
  if (path === "C") {
    const sources: string[] = A.evidenceSources[term], [first, second] = sources;
    metric = "누적 3건 도달 순서 · " + sources.join(" / ");
    const gap = (r: Any) => monthGap(r.reach[first], r.reach[second]);
    const describe = (n: number | null) => n === null ? "시차 산출 불가" : n === 0 ? "같은 달 도달" : sources[n > 0 ? 0 : 1] + " " + Math.abs(n) + "개월 선행";
    left = describe(gap(a)); right = describe(gap(b));
    reading = gap(b) === null ? "비교 대상은 두 출처 모두에서 누적 3건이 확인되지 않아 시차를 직접 비교하기 어렵습니다." : left === right ? "두 기술의 도달 순서와 시차가 같습니다." : Math.sign(gap(a)!) === Math.sign(gap(b)!) ? "두 기술의 관측 순서는 같고 시차의 크기가 다릅니다." : "두 기술의 출처별 도달 순서가 다릅니다.";
    reason = "같은 분야의 두 기술을 동일 기간에 관측한 자료에서 " + first + "와 " + second + "의 도달 월을 비교합니다.";
    marked = sources.map((k) => "누적 3건 · " + k);
    plotTitle = "핵심 출처의 누적 3건 도달 월"; scale = "2025-11 — 2026-11";
    body = pairs.map(([name, r]) => <div key={name} className="sig-series"><b>{name}</b>{sources.map((k, i) => {
      const d = r.reach[k], pos = d ? 100 * monthGap("2025-11", d)! / 12 : 0;
      return <Fragment key={k}><div className="sig-dates">{k} · {d || "3건 미도달"}</div><div className="sig-axis">{d ? (i ? <u style={{ left: pos + "%" }} /> : <em style={{ left: pos + "%" }} />) : null}</div></Fragment>;
    })}</div>);
  } else {
    if (path === "A") {
      metric = "탐지 시점 이전 가속도 점수"; marked = ["가속도 점수"]; left = a.m[marked[0]]; right = b.m[marked[0]];
      reading = Number(left) > Number(right) ? "후보의 가속도가 더 높습니다. 기존 AI 표현보다 언급이 빠르게 늘었다는 점이 가속도 경로의 판단을 뒷받침합니다." : "비교 표현의 가속도가 더 높습니다. 후보는 자체 가속도·기술성 기준을 통과했으며, 비교군보다 강한 신호라는 근거는 없습니다.";
    } else {
      reason = "두 표현 모두 기업 문서 " + a.m["기업 문서"] + "에서 관측돼, 빈도를 맞춘 상태에서 최근 집중도와 기술 표현 검수 결과를 대조할 수 있습니다.";
      metric = "원문 검수 · 기술을 특정할 수 있는가"; marked = ["최근 4분기 비중", "기술 표현 검수"]; left = a.m["기술 표현 검수"]; right = b.m["기술 표현 검수"];
      reading = "최근 4분기 비중은 각각 " + a.m[marked[0]] + "와 " + b.m[marked[0]] + "입니다. " + (left === "제외" ? "후보 표현은 원문에서 홍보·경영 일반 표현으로 분류돼 보류합니다." : "후보 표현은 원문에서 기술로 인정됐습니다. 현장 사용 여부는 추가 근거가 필요합니다.");
    }
    const accel = path === "A", key = accel ? "가속도 점수" : "최근 4분기 비중";
    const max = accel ? Math.ceil(Math.max(...pairs.map(([, r]) => Number(r.m[key])))) : 100;
    plotTitle = accel ? "탐지 전 언급 가속도" : "최근 4분기 기업 문서 비중"; scale = "0 — " + max + (accel ? "점" : "%");
    body = pairs.map(([name, r]) => <div key={name} className="sig-series"><div className="sig-value"><b>{name}</b><strong>{r.m[key]}</strong></div>
      <div className="sig-track" aria-hidden="true"><i style={{ width: 100 * parseFloat(r.m[key]) / max + "%" }} /></div></div>);
  }
  const Value = ({ label, v }: { label: string; v: string }) => <div><small>{label}</small><strong>{v}</strong></div>;
  const html = (
    <section className="peer-insight">
      <figure className="sig-plot"><figcaption>{plotTitle}</figcaption>{body}<div className="sig-scale">공통 눈금 · {scale}</div></figure>
      <div className="sig-reading"><h3>{metric}</h3><div className="peer-pair"><Value label={term} v={left} /><Value label={peer} v={right} /></div><p>{reading}</p>
        <h4>비교군 선정 이유</h4><p>{reason}</p></div>
    </section>
  );
  return { marked, html };
}

function QuarterFigure({ A, term, cut }: { A: AtlasExtra; term: string; cut: boolean }) {
  const Q = A.quarterCorpus, hits: number[] = Q.counts[term], rates = hits.map((n, i) => 100 * n / Q.den[i]);
  const first = hits.findIndex((n) => n > 0);
  if (first < 0) return <figure className="q-figure"><figcaption>기업 발표의 분기별 언급 비중 (%)</figcaption><p>조사 기간에 언급된 기업 발표가 없습니다.</p></figure>;
  const last = hits.length - 1, shown = rates.map((v, i) => ({ v, i })).slice(first);
  const max = Math.max(0.1, Math.ceil(Math.max(...rates) * 10) / 10);
  const x = (i: number) => last === first ? 196 : 38 + 316 * (i - first) / (last - first), y = (v: number) => 124 - 86 * v / max;
  const date = (n: number) => Math.floor(n / 12) + "." + String(n % 12 + 1).padStart(2, "0");
  const period = (i: number) => date(2021 * 12 + 10 + 3 * i) + "–" + date(2021 * 12 + 12 + 3 * i);
  const ticks = [...new Set(Array.from({ length: 5 }, (_, n) => first + Math.round((last - first) * n / 4)))];
  const svg = (
    <svg viewBox="0 0 378 152" role="img" aria-label={term + "의 분기별 언급 비중"}>
      {[0, max / 2, max].map((v, k) => <g key={k}><path className="q-grid" d={`M38 ${y(v)}h316`} /><text x="31" y={y(v) + 4} textAnchor="end">{Number(v.toFixed(2))}</text></g>)}
      {cut && first < 11.5 && last > 11.5 && <><path className="q-cut" d={`M${x(11.5)} 29v95`} /><text x={x(11.5)} y="21" textAnchor="middle">탐지 기준 24.11</text></>}
      <g className="quarter-series"><polyline points={shown.map(({ v, i }) => x(i) + "," + y(v)).join(" ")} />
        {shown.map(({ v, i }) => <circle key={i} cx={x(i)} cy={y(v)} r="3"><title>{period(i) + " · " + hits[i] + "/" + Q.den[i] + "건 · " + v.toFixed(2) + "%"}</title></circle>)}</g>
      {ticks.map((i) => <text key={i} textAnchor="middle" x={x(i)} y="142">{date(2021 * 12 + 10 + 3 * i).slice(2)}</text>)}
    </svg>
  );
  return (
    <figure className="q-figure"><figcaption>기업 발표의 분기별 언급 비중 (%)</figcaption>{createElement("quarter-trend", null, svg)}
      <small>첫 언급 분기부터 표시 · {date(2021 * 12 + 10 + 3 * first)}–{date(2021 * 12 + 12 + 3 * last)} (가로축은 분기 시작 월)</small>
      <details><summary>{shown.length}개 분기 수치와 집계 기준</summary><p>원자료의 분할 기준(11~1월, 2~4월, 5~7월, 8~10월)을 적용했습니다. 같은 분기의 전체 기업 발표 중 제목 또는 본문에 검색 표현이 나온 문서의 비율입니다. 문서당 한 번만 셉니다.</p>
        <p>검색 표현 · {Q.labels[term]}</p>
        {cut && <p>선정 점수 13.36은 기존 정규화 키워드 집계값입니다. 이 그래프는 보관된 제목·본문을 직접 재검색해 포함 범위가 다르며, 기준 이후 점은 사후 관측입니다.</p>}
        <table><thead><tr><th>분기</th><th>언급</th><th>전체</th><th>비중</th></tr></thead>
          <tbody>{shown.map(({ v, i }) => <tr key={i}><th scope="row">{period(i)}</th><td>{hits[i]}</td><td>{Q.den[i]}</td><td>{v.toFixed(2)}%</td></tr>)}</tbody></table></details>
    </figure>
  );
}

function SelectionAxes({ A, c, path }: { A: AtlasExtra; c: Any; path: string }) {
  const term = c.term, r = A.sourceEvidence[term], m = A.peerRecords[term].m, keys: string[] = A.evidenceSources[term] || [];
  const sample = c.samples?.[0] || c.evidence?.[0] || c.obs?.find((o: Any) => o.src === keys[0])?.examples?.[0];
  const used = "선정 근거", ref = "참고 자료";
  let accel: Any[] = ["미산출", "가속도 점수 없음", "기준 시점 전후의 분기별 언급 비율을 비교한 점수가 제공되지 않았습니다."];
  let context: Any[] = [ref, sample?.claim || sample?.title || "원문 예시 미제공", "이 자료는 사용 맥락의 예시입니다. 새로운 용도인지 별도로 판정하지 않았습니다.", sample];
  let timing: Any[];
  if (path === "C") {
    const ordered = keys.slice().sort((a, b) => r.months[a].localeCompare(r.months[b])), gap = monthGap(r.months[ordered[0]], r.months[ordered[1]]);
    accel = ["참고 추이", "기업 발표 언급 추이", "이 후보는 출처 간 관측 시차로 선정됐습니다."];
    timing = [used, gap === 0 ? "같은 달 도달" : gap + "개월 시차", ordered.map((k) => k + " · " + r.months[k] + " 누적 3건 도달 (1년간 " + r.counts[k] + "건)").join(" / ")];
  } else if (path === "A") {
    accel = [used, "가속도 " + r.accel.toFixed(2), "기준 직전 두 분기의 언급 비율을 이전 기간과 비교한 점수입니다."];
    timing = [used, "2024년 11월 기준", "기준 이전 기업 공식 발표 " + r.pre_df + "건 · 발행 주체 " + m["기준 이전 발행 주체"]];
  } else {
    accel = ["참고 추이", "기업 발표 언급 추이", "이 후보의 선정 기준은 최근 집중도와 원문 검수입니다."];
    context = [c.rec === "보류" ? "검토 후 보류" : used, "원문 판정 · " + m["기술 표현 검수"], m["검수 기록"], sample];
    timing = [used, "최근 4분기 " + m["최근 4분기 비중"], "기업 발표 " + r.docs + "건 중 " + r.recent + "건이 최근 4분기에 등장 · 최초 관측 " + m["최초 관측 분기"]];
  }
  return (
    <div className="selection-axes" aria-label={term + " 후보별 근거"}>{([["가속도", accel], ["새 문맥", context], ["시간/출처", timing]] as [string, Any[]][]).map(([title, [status, metric, detail, record]]) => (
      <article key={title} className={"axis-item" + (status === used || status === "검토 후 보류" ? " axis-used" : "")}><header><h4>{title}</h4><small>{status}</small></header><b>{metric}</b>
        {title === "가속도" && <QuarterFigure A={A} term={term} cut={path === "A"} />}<p>{detail}</p>
        {record?.url && <p><FlowLink url={record.url} label={[record.publisher || record.actor, record.date, "원문"].filter(Boolean).join(" · ")} /></p>}</article>
    ))}</div>
  );
}

const ERA_READINGS = [
  ["The Memory Solutions the AI Era Demands", "SK하이닉스는 ‘AI 시대가 요구하는 메모리 솔루션’을 포럼 주제로 내걸었습니다."],
  ["Defending in the AI era demands both conventional and new approaches.", "팔로알토 네트웍스는 AI 시대의 사이버 방어에 기존 접근법과 새로운 접근법이 모두 필요하다고 설명합니다."],
];

function SelectionStory({ A, ctx, c, path }: { A: AtlasExtra; ctx: Ctx; c: Any; path: string }) {
  const term = c.term, r = A.sourceEvidence[term], pm = A.peerRecords[term].m;
  const Fact = ({ label, value }: { label: string; value: string }) => <div><small>{label}</small><b>{value}</b></div>;
  let reason: string, measure: ReactNode, limit: string, refs: Any[] = [];
  if (path === "C") {
    const keys: string[] = A.evidenceSources[term], dates = keys.map((k) => r.months[k]), gap = monthGap(dates[0], dates[1])!, lead = gap >= 0 ? 0 : 1;
    reason = gap === 0 ? "두 출처가 같은 달에 세 번째 관측에 도달했습니다." : keys[lead] + "에서 " + keys[1 - lead] + "보다 " + Math.abs(gap) + "개월 먼저 세 번째 관측이 기록돼 추적 후보에 올렸습니다.";
    measure = <><div className="basis-clock">{keys.map((k, j) => <div key={k} className="basis-lane"><b>{k}</b><span><i style={{ left: 100 * monthGap("2025-11", dates[j])! / 12 + "%" }} /></span><time>{dates[j]}</time></div>)}
      <div className="basis-lane basis-scale"><small>공통 월 눈금</small><span>2025.11<b>2026.11</b></span></div></div><p>점은 해당 출처에서 누적 3건에 도달한 달입니다. 아래는 각 출처의 기록 예시입니다.</p></>;
    refs = keys.flatMap((k) => (c.obs.find((o: Any) => o.src === k)?.examples || []).slice(0, 1).map((e: Any) => ({ ...e, channel: k })));
    limit = "확인된 것은 수집 자료에 관측이 쌓인 순서입니다. 실제 도입 시점이나 확산을 판단하려면 사용 기록이 필요합니다." + (term === "휴머노이드 로봇" ? " Hugging Face 자료는 최근 100건 수집 상한의 영향을 받습니다." : "");
  } else if (path === "A") {
    reason = "2024년 11월 기준 이전 기업 발표에서 언급이 빨라졌고 기술성 기준을 통과해 추적 후보에 올렸습니다.";
    measure = <><div className="basis-facts"><Fact label="기준 이전 기업 문서" value={r.pre_df + "건"} /><Fact label="언급 가속도" value={r.accel.toFixed(2)} /><Fact label="기준 이전 발행 주체" value={pm["기준 이전 발행 주체"]} /></div>
      <p>가속도는 기준 시점 직전 두 분기의 언급 비율을 그 이전과 비교한 값입니다.</p></>;
    refs = (c.samples || []).filter((e: Any) => e.date < "2024-11-01").slice(0, 2);
    limit = "탐지 시점에 확인된 변화는 기업 발표에서의 언급 증가입니다. 이후 문서 비중은 아래 사후 비교에서 확인할 수 있습니다.";
  } else {
    const grade = pm["기술 표현 검수"];
    reason = "기업 문서 " + r.docs + "건 중 " + r.recent + "건이 최근 4분기에 몰려 선별됐습니다. " + (grade === "제외" ? "원문 검수에서 일반 표현으로 분류돼 최종 보류했습니다." : "원문 검수에서 구체적인 기술을 가리키는 표현으로 인정됐습니다.");
    measure = <div className="basis-facts"><Fact label="전체 기업 문서" value={r.docs + "건"} /><Fact label="최근 4분기" value={r.recent + "건 · " + pm["최근 4분기 비중"]} /><Fact label="기술 표현 검수" value={grade} /></div>;
    refs = (c.samples || []).filter((e: Any) => e.quote?.toLowerCase().includes(term.toLowerCase())).slice(0, 2);
    limit = grade === "제외" ? "언급이 최근에 집중됐지만, 현재 원문은 특정 기술의 변화를 뒷받침하지 않습니다." : "기술 표현이 특정 시기에 집중된 사실은 확인됐습니다. 현장에서 반복적으로 사용됐는지는 별도 확인이 필요합니다.";
  }
  const dossier = (
    <details id="candidate-audit" className="match-guide"><summary>이 후보의 인용·사건·검토 기록 펼치기</summary>
      {c.items.length > 0 && <FlowContent ctx={ctx} c={c} i={3} />}{c.edges.length > 0 && <FlowContent ctx={ctx} c={c} i={4} />}<FlowContent ctx={ctx} c={c} i={7} /></details>
  );
  if (term === "AI era demands") return (
    <div className="basis-story">
      <section><h3>왜 후보로 잡혔나요?</h3><p className="basis-reason">전체 조사 기간에 이 표현이 나온 기업 문서 {r.docs}건 중 {r.recent}건({pm["최근 4분기 비중"]})이 최근 4분기에 집중됐습니다. 드물게 쓰이던 표현이 최근에 몰려 1차 후보로 잡혔습니다.</p></section>
      <section><h3>왜 보류됐나요?</h3><p>원문에서 같은 표현이 메모리와 사이버 보안처럼 서로 다른 주제에 쓰였습니다. ‘AI 시대에 무엇이 필요하다’는 문장만으로는 어떤 기술의 도입이나 확산을 추적해야 하는지 특정하기 어렵습니다.</p>
        <div className="basis-examples">{ERA_READINGS.map(([excerpt, reading]) => {
          const s = c.samples.find((item: Any) => item.quote.includes(excerpt));
          return s && <article key={excerpt}><small>{s.actor} · {s.date}</small><blockquote lang="en"><Marked q={excerpt} term={term} /></blockquote><p>{reading}</p><FlowLink url={s.url} label="원문 보기" /></article>;
        })}</div>
        <p><b>원문 검수 결과</b> · {pm["검수 기록"]} → 기술 후보 채택 보류</p><small>집계 자료 · {c.files}</small>{dossier}</section>
      <SelectionAxes A={A} c={c} path={path} />
    </div>
  );
  return (
    <div className="basis-story">
      <section><h3>왜 후보에 올렸나</h3><p className="basis-reason">{reason}</p></section>
      <SelectionAxes A={A} c={c} path={path} />
      <section><h3>당시 수치와 원문</h3>{measure}
        <div className="basis-examples">{refs.map((e, k) => <article key={k}><small>{[e.channel, e.actor || e.publisher, e.date].filter(Boolean).join(" · ")}</small><p><FlowLink url={e.url} label={e.title || e.claim || "원문 열기"} /></p>
          {e.quote && <blockquote><Marked q={e.quote} term={term} /></blockquote>}</article>)}</div>
        {(c.evidence || []).length > 0 && <><h4>선정 근거와 함께 확인할 사건 기록</h4><div className="basis-examples">{c.evidence.map((e: Any, k: number) =>
          <article key={k}><small>{[e.date, e.publisher, e.stage].filter(Boolean).join(" · ")}</small><p>{e.claim}</p><FlowLink url={e.url} label="사건 원문 확인" /></article>)}</div></>}
        <small>집계 자료 · {c.files}</small></section>
      <section><h3>이 근거로 어디까지 판단할 수 있나</h3><p>{limit}</p><p><b>추가 확인</b>　{c.gap}</p>{dossier}</section>
    </div>
  );
}

/** 목업 scanSignal/advanceSignal/paintSignal: 7개 표현을 0.95초 간격으로 점검 */
interface Run { step: number; index: number; active: boolean; docs: Set<string>; inputs: Any[][]; results: { found: boolean; note: string }[]; log: string[]; review: Record<number, string> }
const newRun = (): Run => ({ step: -1, index: 0, active: false, docs: new Set(), inputs: [], results: [], log: [], review: {} });

function scanSignal(A: AtlasExtra, c: Any) {
  const term = c.term, path = Object.keys(c.paths)[0], r = A.sourceEvidence[term];
  if (path === "C") {
    const [a, b] = A.evidenceSources[term], first = r.months[a], second = r.months[b], gap = monthGap(first, second), found = gap !== null && gap !== 0;
    return { found, note: a + " " + (first || "미도달") + " · " + b + " " + (second || "미도달") + (found ? " · 누적 3건 도달 시차 " + Math.abs(gap!) + "개월" : " · 출처 간 시차 미확인") };
  }
  if (path === "A") {
    const g = A.signalGate[term], found = r.pre_df >= 5 && r.accel > 1 && g;
    return { found: Boolean(found), note: "기준 이전 " + r.pre_df + "건 · 언급 가속도 " + r.accel.toFixed(2) + " · 기술성 관문 " + (g ? "통과" : "미통과") };
  }
  const grade = A.peerRecords[term].m["기술 표현 검수"];
  return { found: Boolean(A.signalQuadrant[term] && grade === "인정"), note: "저빈도·증가형 집계 " + r.docs + "건 중 최근 4분기 " + r.recent + "건 · 원문 판정 " + grade + " (" + A.peerRecords[term].m["검수 기록"] + ")" };
}

function advance(A: AtlasExtra, cases: Any[], r: Run): Run {
  const run = { ...r, log: [...r.log], results: [...r.results] };
  if (run.step < 0) { run.step = 0; run.log.push("출처 시차, 기업 발표 가속도, 희소 표현의 최근 집중도를 확인할 질의를 구성했습니다."); }
  else if (run.step === 0) {
    run.step = 1; run.docs = new Set();
    run.inputs = cases.map((c) => {
      const records = [...(c.samples || []), ...(c.obs || []).flatMap((o: Any) => o.examples || []), ...(c.evidence || []), ...(A.peerRecords[c.term].doc || [])];
      const unique = [...new Map(records.filter((x: Any) => x.url).map((x: Any) => [x.url, x])).values()];
      unique.forEach((x: Any) => run.docs.add(x.url));
      return unique;
    });
    run.log.push("후보 카드에 연결된 근거 링크를 대조했습니다. 중복 URL을 제외한 " + run.docs.size + "개입니다.");
  } else if (run.index < cases.length) {
    run.step = 2; const c = cases[run.index++], result = scanSignal(A, c);
    run.results.push(result); run.log.push(c.term + " · " + result.note);
  } else { run.step = 3; run.active = false; run.log.push("7개 표현의 규칙 점검을 마쳤습니다. 원문 근거와 추가로 필요한 자료를 검토할 수 있습니다."); }
  return run;
}

function SignalWorkbench({ A, cases, onOpen }: { A: AtlasExtra; cases: Any[]; onOpen: (i: number) => void }) {
  const [r, setR] = useState<Run>(newRun);
  useEffect(() => {
    if (!r.active) return;
    const t = setTimeout(() => setR((x) => advance(A, cases, x)), 950);
    return () => clearTimeout(t);
  }, [r, A, cases]);
  const done = r.step === 3, found = r.results.filter((x) => x.found).length;
  const phase = r.step < 0 ? "검토 준비" : done ? "분석자 검토 대기" : A.signalSteps[r.step][0];
  const reviewed = Object.values(r.review).filter((v) => v !== "미검토").length;
  const click = (action: string) => {
    if (action === "run") {
      const base = done ? newRun() : r, active = !base.active;
      setR(active ? advance(A, cases, { ...base, active }) : { ...base, active });
    } else setR(advance(A, cases, r));
  };
  const Btn = ({ action, label }: { action: string; label: string }) => <button className="btn sm" type="button" data-signal={action} onClick={() => click(action)}>{label}</button>;
  return (
    <section className={"panel agent-live signal-live " + (r.active ? "is-active" : "")}>
      <div className="agent-live-grid">
        <div className="agent-stage"><i className="agent-ring" /><i className="agent-ring second" /><AgentRobot mode={r.active ? ["collect", "collect", "extract"][Math.max(0, r.step)] : done ? "done" : "idle"} /></div>
        <div><div className="agent-state-line"><strong>약신호 후보 검토 에이전트</strong><small>내장 자료 기반 · 규칙 분석</small></div><h2>{phase}</h2>
          <p className="agent-description">규칙 비교 실험 · 별도 선정한 7개 표현</p>
          <div className="agent-query" role="status"><small>{r.step < 0 ? "검토 대상" : "최근 실행 기록"}</small>{r.log[r.log.length - 1] || "기존 후보 7개의 선정 근거와 원문 기록을 대조하고 추가 확인이 필요한 부분을 검토합니다."}</div></div>
        <aside className="agent-result"><h3>이번 실행 기록</h3><div className="agent-metrics"><div><strong>{r.index} / {cases.length}</strong><span>점검한 표현</span></div><div><strong>{found}</strong><span>추적 징후</span></div></div>
          <p className="agent-latest">대조한 근거 링크 {r.docs.size}개 · 분석자 검토 {reviewed}개</p></aside>
      </div>
      <ol className="agent-pipeline">{A.signalSteps.map(([title, detail]: string[], i: number) => <li key={i} className={r.step === i ? "active" : r.step > i ? "complete" : ""}>{title}<small>{detail}</small></li>)}</ol>
      <div className="signal-actions"><Btn action="run" label={done ? "다시 검토" : r.active ? "일시정지" : r.step < 0 ? "검토 시작" : "계속 실행"} />{!done && !r.active && <Btn action="step" label="한 단계 진행" />}</div>
      {done && <section className="signal-findings"><h3>후보별 검토 결과</h3><p>추적 징후는 후속 조사를 위한 결과입니다. 미래 도입 여부를 판단하려면 독립적인 후속 자료가 필요합니다.</p>
        {r.results.map((res, i) => { const c = cases[i]; return (
          <details key={i}><summary><strong>{c.term}</strong><span>{res.found ? "추적 징후" : "보류"}</span></summary><p>{res.note}</p><p><b>추가 확인</b>　{c.gap}</p>
            {r.inputs[i].slice(0, 2).map((x: Any, k: number) => <p key={k}><FlowLink url={x.url} label={[x.actor || x.publisher, x.date, x.title || x.claim || "원문"].filter(Boolean).join(" · ")} /></p>)}
            <label>분석자 판단 <select className="sel" data-signal-review={i} value={r.review[i] || "미검토"} onChange={(e) => setR({ ...r, review: { ...r.review, [i]: e.target.value } })}>{["미검토", "추가 조사", "보류"].map((v) => <option key={v}>{v}</option>)}</select></label>{" "}
            <button className="btn sm" type="button" onClick={() => onOpen(i)}>후보 비교 보기</button></details>); })}</section>}
      {r.log.length > 0 && <details className="signal-log"><summary>전체 실행 기록 ({r.log.length})</summary><ol>{r.log.map((l, k) => <li key={k}>{l}</li>)}</ol></details>}
    </section>
  );
}

const CRITERIA = [
  ["C", "출처 변화", "같은 분야의 기술을 골라 같은 1년 동안 후보별 핵심 출처에서 관측이 쌓인 순서를 비교합니다."],
  ["A", "가속도", "같은 기업 발표에서 기술성 기준을 통과한 인접 표현이나 널리 쓰인 표현을 골라 기준 시점 이전 가속도를 비교합니다."],
  ["B", "희소 표현", "등장한 기업 문서 수가 같은 표현을 골라 최근 집중도와 원문에서 실제 기술을 가리키는지를 비교합니다."],
];

/** [data-tip] 요소에 마우스·초점이 가면 뜨는 설명 (목업 guide-tip) */
function useTip() {
  const [tip, setTip] = useState<{ text: string; el: Element } | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const t = ref.current; if (!tip || !t) return;
    const box = tip.el.getBoundingClientRect();
    t.style.left = Math.max(5, Math.min(box.left, innerWidth - t.offsetWidth - 6)) + "px";
    t.style.top = Math.max(4, Math.min(box.bottom + 5, innerHeight - t.offsetHeight - 6)) + "px";
  }, [tip]);
  const show = (e: React.SyntheticEvent) => { const el = (e.target as Element).closest?.("[data-tip]"); setTip(el ? { text: el.getAttribute("data-tip")!, el } : null); };
  const handlers = { onPointerOver: show, onFocus: show, onPointerOut: () => setTip(null), onBlur: () => setTip(null), onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Escape") setTip(null); } };
  return { handlers, node: <div className="guide-tip" role="tooltip" ref={ref} hidden={!tip}>{tip?.text}</div> };
}

export default function Comparison({ ctx, start }: { ctx: Ctx; start: number }) {
  const A = ctx.A, cases = ctx.flow.cases as Any[];
  const [pick, setPick] = useState(start);
  const [peers, setPeers] = useState<Record<string, string>>({});
  const [compare, setCompare] = useState(true), [pref, setPref] = useState(""), [playing, setPlaying] = useState(false), [log, setLog] = useState(false);
  const { handlers, node } = useTip();
  // 목업은 펼친 상태에서 다시 그릴 때마다 월별 추이를 처음부터 재생한다
  const extra = useRef<HTMLDetailsElement>(null), [run, setRun] = useState(0);
  const replay = () => { const on = Boolean(extra.current?.open) && !matchMedia("(prefers-reduced-motion: reduce)").matches; setPlaying(on); if (on) setRun((n) => n + 1); };
  const c = cases[pick], term = c.term, options = A.peerOptions[term], peer = peers[term] || options[0];
  const a = A.peerRecords[term], b = A.peerRecords[peer], path = Object.keys(c.paths)[0], bySource = path === "C", isAccel = path === "A";
  const method = bySource ? "같은 분야에서 동일한 1년 동안 관측된 기술입니다. 출처별 앞 6개월 → 뒤 6개월의 건수를 비교합니다." : isAccel ? "같은 기업 발표 자료에서 기술성 관문을 통과한 AI 표현입니다. 2024년 11월 기준 이전 값으로 후보를 비교하고 이후 값은 사후 검증에 사용합니다." : "같은 기업 발표 자료에서 저빈도·증가형으로 선별된 표현입니다. 최근 집중도와 원문 검수 결과를 함께 비교합니다.";
  const keys = bySource ? ["개발자·기술 커뮤니티", "기업 공식 발표", "채용공고", "SNS", ...Object.keys(a.m), ...Object.keys(b.m)] : Object.keys(a.m);
  const insight = peerInsight(A, term, peer, a, b, path);
  const Row = ({ k, x, y }: { k: string; x?: string; y?: string }) => <tr className={insight.marked.includes(k) ? "peer-key" : undefined}><th scope="row">{k}</th><td>{x ?? "자료 없음"}</td><td>{y ?? "자료 없음"}</td></tr>;
  const reach = Object.entries(b.reach || {}).sort((l: Any, r: Any) => l[1].localeCompare(r[1])).map(([k, v]) => k + " " + v).join(" · ");
  const open = (i: number) => { setPick(i); document.querySelector(".peer-heading")?.scrollIntoView({ block: "start" }); };
  useEffect(replay, [pick, peer, compare, pref, log]); // eslint-disable-line react-hooks/exhaustive-deps
  const m: Monthly = { run, compare, setCompare, pref, setPref, playing, setPlaying };
  return (
    <div {...handlers}>
      <div id="signal-workbench"><SignalWorkbench A={A} cases={cases} onOpen={open} /></div>
      <div className="peer-controls"><label>탐지 후보<select id="peerCandidate" value={pick} onChange={(e) => setPick(Number(e.target.value))}>
        {cases.map((x, i) => <option key={i} value={i}>{x.term}{x.rec === "보류" ? " · 보류 표현" : ""}</option>)}</select></label></div>
      <div className="peer-heading"><div><small>{({ A: "탐지 경로 A · 가속도", B: "탐지 경로 B · 새 문맥", C: "탐지 경로 C · 시간/출처" } as Record<string, string>)[path]}</small><h2>{term}</h2></div><span className="peer-chip">{c.rec}</span></div>
      <SelectionStory key={term} A={A} ctx={ctx} c={c} path={path} />
      <details className="basis-extra" ref={extra} onToggle={replay}>
        <summary>월별 추이 · 비교 검증 · 상세 관측 자료</summary>
        <div className="peer-controls"><label>비교 대상<select id="peerSelect" value={peer} onChange={(e) => setPeers({ ...peers, [term]: e.target.value })}>{options.map((t: string) => <option key={t}>{t}</option>)}</select></label></div>
        <CandidateEvidence A={A} ctx={ctx} c={c} term={term} peer={peer} path={path} m={m} log={log} setLog={setLog} />
        {insight.html}
        <details className="match-guide"><summary>비교군은 어떻게 골랐나요?</summary><p>작업물에 수록된 기술과 표현 중에서 탐지 경로별로 비교 대상을 미리 짝지었습니다. 선택한 후보에는 강조된 기준이 적용됩니다.</p>
          <div className="match-grid">{CRITERIA.map(([id, title, detail]) => <div key={id} className={path === id ? "match-active" : ""}><h3>{title}{path === id && <> <small>현재 후보</small></>}</h3><p>{detail}</p></div>)}</div></details>
        <section className="peer-card"><h3>비교군과 나란히 보기</h3><p>{method}</p><small>{c.period}</small>
          <table><thead><tr><th>관측 지표</th><th>{term}</th><th>{peer}</th></tr></thead><tbody>
            {bySource && [0, 1].map((j) => <Row key={j} k={insight.marked[j]} x={a.reach[A.evidenceSources[term][j]]} y={b.reach[A.evidenceSources[term][j]]} />)}
            {[...new Set(keys)].filter((k) => k in a.m || k in b.m).map((k) => <Row key={k} k={k} x={a.m[k]} y={b.m[k]} />)}</tbody></table>
          {bySource && <details><summary>비교 대상의 출처별 누적 3건 도달 월</summary><p>{reach || "자료 없음"}</p></details>}
          <article><h4>비교 자료 · {peer}</h4>{b.doc.length ? b.doc.slice(0, 1).map((r: Any, k: number) => <article key={k}><small>{[r.publisher || r.actor, r.date].filter(Boolean).join(" · ")}</small><p><FlowLink url={r.url} label={r.claim || r.title || r.quote || "원문 보기"} /></p></article>)
            : <p>{isAccel ? "기업 발표 시점 분할표 · backtest_candidates_cut12.csv" : "희소 표현 집계표 · emergence_weak_signal_type_terms.csv 및 에이전트 판정 검수표"}</p>}</article>
        </section>
      </details>
      {node}
    </div>
  );
}
