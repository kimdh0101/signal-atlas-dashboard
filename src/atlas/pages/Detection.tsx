// 미래 기술 탐지 (목업 renderDetection + mountRuleDesk + routeAudit)
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import { assessment, historyLabel, nf, reviewRows, scanCandidate, type Any, type Brief, type Ctx } from "../core";
import { HistoryMarkup, SafeLink, Tile } from "../parts";
import { setS, useS } from "../store";
import { callServer, ranLabel } from "../../lib/server";
import { Selector } from "./Ask";
import { Proof } from "./Detail";
import Comparison from "./Comparison";

type Ref4 = [string, string, string, string]; // 날짜, 주체, 링크, 발췌
interface Check { key: string; recorded: boolean; description: string; refs: Ref4[]; label?: string }

const Docs = ({ refs }: { refs: Ref4[] }) => <>{refs.map(([date, actor, url, excerpt], k) => <li key={k}><SafeLink url={url} label={[date, actor].join(" · ")} /> — {excerpt}</li>)}</>;

function RouteAudit({ ctx, name }: { ctx: Ctx; name: string }) {
  const audit = ctx.A.routeReview[name]; if (!audit) return null;
  const ordered = [...audit.panels].sort((a: Any, b: Any) => (b.ratio ?? -1) - (a.ratio ?? -1));
  const best = ordered[0], pct = (n: number | null) => n == null ? "산출 불가" : n.toFixed(3) + "%";
  const sources = ordered.filter((p: Any) => p.ratio >= 2), top = sources.length ? sources : [best];
  return (
    <Tile title="A·B·C 원문 대조">
      <p><b>{audit.paths.length ? "관측 자료로 확인한 경로 · " + audit.paths.join(" · ") : "경로 판정 보류"}</b> · 기준월 2026년 10월</p>
      <section data-rule-section="A"><h3>A · 언급률 가속도</h3>
        <p>{sources.length ? "2배 이상인 출처 · " + sources.map((p: Any) => p.source + " " + p.ratio.toFixed(2) + "배").join(", ") : best.ratio == null ? "비교 가능한 출처에서 이전 6개월의 양수 기준선을 확보하지 못했음" : "계산 가능한 출처 중 최대 " + best.ratio.toFixed(2) + "배로 2배 기준에 미달함"} 월별 자료가 없거나 이전 언급률이 0이면 배수를 산출하지 않음</p>
        <ul><Docs refs={top.flatMap((p: Any) => p.examples)} /></ul>
        <details><summary>{ordered.length}개 출처의 월별 분자·분모와 산식</summary><p>원래 출처별로 URL 중복을 제거한 뒤 공식기관 자료를 합산하고 해시태그를 뺀 수집 텍스트를 검색했음. 월별 언급률은 기술을 언급한 문서 수 ÷ 전체 문서 수임. 8~10월 평균을 2~7월 평균으로 나눔. 소수 문서의 증가도 포함되므로 건수 병행 확인 필요</p>
          <div className="ob-scroll"><table className="t"><thead><tr><th>출처</th><th>2~7월 언급/전체 (월순)</th><th>8~10월 언급/전체 (월순)</th><th>월평균 언급률</th><th>배수</th></tr></thead>
            <tbody>{ordered.map((p: Any) => <tr key={p.source}><th>{p.source}</th><td>{p.monthly.slice(0, 6).map((x: Any[]) => x.slice(1).join("/")).join(" · ")}</td><td>{p.monthly.slice(6).map((x: Any[]) => x.slice(1).join("/")).join(" · ")}</td>
              <td>{pct(p.pre)} → {pct(p.post)}</td><td>{p.ratio == null ? "산출 불가" : p.ratio.toFixed(2)}</td></tr>)}</tbody></table></div></details>
      </section>
      <section data-rule-section="B"><h3>B · 새로운 문제와 해결책의 결합</h3>
        {audit.history ? <HistoryMarkup h={audit.history} /> : <>
          <p>기술 표현이 일치한 PPSTE 원문 조각 {audit.chunks}개 중 최근 3개월에 명시적 문제·해결 관계가 함께 기록된 조각은 {audit.pairs}개임. {audit.pairs ? "관련 조각은 있지만 같은 의미의 조합이 과거에 없었음을 판별할 전체 기간의 관계 색인이 부족함" : "최근 원문에서 해당 기술의 문제와 해결책이 처음 짝지어졌음을 확인할 관계 근거가 부족함"}</p>
          <ul><Docs refs={audit.pairRefs} /></ul></>}
      </section>
      <section data-rule-section="C"><h3>C · 새로 관측된 기업·기관</h3>
        <p>공식 발표에서 이 기술을 언급한 주체 {audit.actors}곳 중 2026년 8~10월에 처음 관측된 주체는 <b>{audit.new.length}곳</b>임. {audit.new.length >= 2 ? "신규 2곳 기준을 충족함" : "신규 2곳 기준에 미달함"} 신규 여부는 2021년 11월부터의 기업·공식기관 발표 원장 안에서 비교했음</p>
        <ul><Docs refs={audit.new} /></ul></section>
      <details><summary>대조 자료와 검색 표현</summary><p>통합 관측 원장 observations_unified.jsonl.gz 및 PPSTE 구조화 원본. URL이 있는 수집 문서에서 정규식으로 기술 표현을 확인하고, 기관명은 대소문자·공백·구두점을 정규화했음. 다른 표기나 수집 범위 밖 문서는 누락될 수 있음</p>
        <code style={{ overflowWrap: "anywhere" }}>{audit.pattern}</code></details>
    </Tile>
  );
}

/** 목업 evidenceFor(): 규칙별 설명, 원문 목록, 목록 제목 */
function evidenceFor(ctx: Ctx, b: Brief, paths: string[], key: string): [string, Ref4[], string?] {
  const c = b.card, A = ctx.A, audit = A.routeReview[c.concept];
  const best = audit?.panels.filter((p: Any) => p.ratio !== null).sort((l: Any, r: Any) => r.ratio - l.ratio)[0], history = audit?.history;
  if (audit) {
    if (key === "A") return [best ? `${best.source}의 월평균 언급률이 이전 6개월 ${best.pre.toFixed(3)}%에서 최근 3개월 ${best.post.toFixed(3)}%로 변했음. ${best.ratio.toFixed(2)}배로 기준(2배)에 ${best.ratio >= 2 ? "도달했음" : "미달함"}.` : "이전 6개월의 양수 기준선과 최근 3개월 자료를 함께 확보한 출처가 없어 배수를 계산할 수 없음", best?.examples || [], "언급률 집계에 포함된 원문 예시"];
    if (key === "B") return history ? [historyLabel(history) + " · " + [history.problem, history.solution].filter(Boolean).join(" → ") + " " + history.note, [history.ref, history.contrast].filter(Boolean).map((r: Any) => [r.date, r.actor, r.url, r.text]), "결합 시점을 대조한 원문"]
      : [`최근 문제·해결 관계가 기록된 조각은 ${audit.pairs}개임. ${audit.pairs ? "같은 결합의 선행 기록을 배제할 자료가 부족함" : "최근에 처음 등장한 결합을 확인할 수 없음"}`, audit.pairRefs, "문제와 해결책을 대조한 원문"];
    return [`공식 발표에서 최근 3개월에 처음 관측된 기업·기관은 ${audit.new.length}곳임. 신규 주체 2곳 기준을 ${audit.new.length >= 2 ? "충족함" : "충족하지 못함"}.`, audit.new, "새로 관측된 주체의 첫 발표"];
  }
  if (A.snapshots[c.concept] && paths.includes(key)) {
    if (c.concept === "AI 에이전트 보안") {
      if (key === "B") return ["제안서에 기록된 B 경로임. 협업 중인 에이전트를 격리하는 문제와 호스팅 샌드박스라는 해결책이 같은 원문에 등장함. 이 문서만으로 최초 시점까지 확정할 수는 없음", [["2026-06-16", "PyTorch 한국 사용자 모임", "https://discuss.pytorch.kr/t/10705/1", "Daytona 같은 호스팅 샌드박스 제공자 위에서 실행해, 격리된 환경에서 안전하게 협업할 수 있음"]], "문제와 해결책이 함께 등장한 대목"];
      return ["제안서 그림 4의 분기별 기업 문서가 5건에서 63건으로 증가했음. 그림에 기록된 A 판정이며, 개별 문서와 월별 언급률의 대응표는 수록되지 않았음", []];
    }
    if (key === "B") return ["데이터센터의 전력 수요와 원전을 함께 언급한 문서 16건을 바탕으로 제안서가 B로 판정했음. 아래 두 기록은 계획 발언에서 협약으로 이어진 사례임", [["2024-09-09", "래리 엘리슨", "https://www.theregister.com/2024/09/11/oracle_1gw_datacenter_smr_plan", "오라클 실적 발표에서 언급한 데이터센터 전력 공급 계획"], ["2024-10-16", "Amazon", "https://www.aboutamazon.com/news/sustainability/amazon-nuclear-small-modular-reactor-net-carbon-zero", "원전 프로젝트 협약 발표"]], "제안서 사례에 연결된 원문"];
    return ["제안서 그림 4에 C 경로로 기록됐음. 이 판정에 사용한 주체별 최초 관측일과 대응 원문 목록은 수록되지 않았음", []];
  }
  const reason: string | undefined = A.snapshots[c.concept] ? undefined : b.entry?.paths?.[key];
  if (reason) return [reason, b.entry.obs.filter((o: Any) => reason.includes(o.src)).flatMap((o: Any) => (o.examples || []).slice(0, 1).map((r: Any) => [r.date, o.src, r.url, r.title])), "해당 출처의 관측 원문 예시"];
  return [({ A: "이 후보의 이전 6개월과 최근 3개월을 비교한 출처별 언급률이 없음", B: "문제와 해결책이 처음 함께 등장한 시점을 확인할 원문 대조 기록이 없음", C: "출처 변화의 시점이나 신규 주체를 확인할 대조 기록이 없음" } as Record<string, string>)[key], []];
}

const FocusBody = ({ ctx, ch }: { ctx: Ctx; ch: Check }) => <>
  <strong>{ch.key} · {ctx.A.pathLabels[ch.key]} <small>{ch.recorded ? "확인 경로" : "근거 부족"}</small></strong><p>{ch.description}</p>
  {ch.refs.length ? <><b>{ch.label}</b><ul>{ch.refs.map(([date, actor, url, excerpt], k) => <li key={k}><SafeLink url={url} label={[date, actor].filter(Boolean).join(" · ") || "원문 보기"} /><span>{excerpt || ""}</span></li>)}</ul></>
    : <small>이 점검에 연결된 개별 원문이 없음</small>}
</>;

function CompareTable({ ctx, b }: { ctx: Ctx; b: Brief }) {
  const c = b.card, a = assessment(ctx.A, b), other = ctx.briefs.filter((x) => x !== b);
  const paired = ctx.A.peerOptions[c.concept]?.[0];
  const initial = other.find((x) => x.card.concept === paired) || other.find((x) => x.card.domain === c.domain) || other[0];
  const [sel, setSel] = useState(ctx.briefs.indexOf(initial));
  const peer = ctx.briefs[sel], right = assessment(ctx.A, peer);
  const cs = c.sources as Any, ps = peer.card.sources as Any;
  const top = [...new Set([...Object.keys(cs), ...Object.keys(ps)])].filter((n) => n !== "위키 조회수")
    .sort((x, y) => ((cs[y]?.n || 0) + (ps[y]?.n || 0)) - ((cs[x]?.n || 0) + (ps[x]?.n || 0))).slice(0, 3);
  const metrics = [["확인된 탐지 경로", a.paths.join(" · ") || "판정 보류", right.paths.join(" · ") || "판정 보류"], ["발전 단계", a.stage, right.stage],
    ...top.map((src) => [src, ...[c, peer.card].map((card) => Array.isArray(card.halves[src]) ? (card.halves[src] as number[]).map((n) => nf(n)).join(" → ") + "건" : "자료 없음")])];
  return (
    <div className="desk-compare">
      <label>나란히 비교할 기술 <select className="sel" value={sel} onChange={(e) => setSel(Number(e.target.value))}>{other.map((x) => { const i = ctx.briefs.indexOf(x); return <option key={i} value={i}>{x.card.concept}</option>; })}</select></label>
      <div className="ob-scroll"><table className="t"><caption>두 기술의 출처별 관측량 · 합산 상위 3종, 앞 6개월 → 뒤 6개월</caption>
        <thead><tr><th>비교 항목</th><th>{c.concept}</th><th>{peer.card.concept}</th></tr></thead>
        <tbody>{metrics.map(([label, l, r]) => <tr key={label}><th scope="row">{label}</th><td>{l}</td><td>{r}</td></tr>)}</tbody></table></div>
    </div>
  );
}

function RuleDesk({ ctx, b, rows, mirror }: { ctx: Ctx; b: Brief; rows: number; mirror: (ch: Check | null) => void }) {
  const c = b.card, A = ctx.A, a = assessment(A, b), audit = A.routeReview[c.concept];
  const best = audit?.panels.filter((p: Any) => p.ratio !== null).sort((l: Any, r: Any) => r.ratio - l.ratio)[0], history = audit?.history;
  const checks: Check[] = ["A", "B", "C"].map((key) => { const [description, refs, label] = evidenceFor(ctx, b, a.paths, key); return { key, recorded: a.paths.includes(key), description, refs, label }; });
  const [step, setStep] = useState(-1), [playing, setPlaying] = useState(false), [compareOpen, setCompareOpen] = useState(false);
  const current = checks[step] || null, finished = step === 3;
  const next = () => { const n = Math.min(3, step + 1); setStep(n); if (n === 3) setPlaying(false); };
  useEffect(() => { if (!playing) return; const t = setTimeout(next, 6500); return () => clearTimeout(t); }); // eslint-disable-line react-hooks/exhaustive-deps
  const target = () => document.querySelector<HTMLElement>(`[data-rule-section="${current?.key}"]`) || document.querySelector<HTMLElement>(".rule-mirror");
  useLayoutEffect(() => mirror(current), [step]); // eslint-disable-line react-hooks/exhaustive-deps
  const jump = (id: string) => { const t = document.getElementById(id)!; t.tabIndex = -1; t.focus({ preventScroll: true }); t.scrollIntoView({ block: "center" }); };
  const match = (ctx.flow.cases as Any[]).findIndex((x) => x.term === c.concept);
  return (
    <section id="robot-desk" className={"panel" + (playing ? " working" : "")}>
      <div className="desk-intro"><div className="desk-avatar"><span className="agent-name"><span className="agent-mini atlas-mini" role="img" aria-label="아틀라스" /></span></div>
        <div><small>아틀라스 · 규칙 비교</small><h2>{c.concept} · 탐지 근거 점검</h2>
          <p className="desk-speech" role="status">{finished ? (a.paths.length ? "점검 완료 · 확인 경로 " + a.paths.join(" · ") : "점검 완료 · 경로 판정 보류") + " · " + a.stage
            : current ? current.key + " · " + A.pathLabels[current.key] + " 규칙 점검" : "선택한 기술의 A·B·C 규칙과 원문 근거를 순서대로 확인함"}</p></div>
        <div className="desk-controls">
          <button type="button" data-play onClick={() => { if (playing) { setPlaying(false); return; } const n = Math.min(3, (finished ? -1 : step) + 1); setStep(n); setPlaying(n !== 3); }}>
            {playing ? "일시정지" : finished ? "다시 점검" : step < 0 ? "근거 점검 시작" : "이어서 점검"}</button></div></div>
      <div className="desk-rules">{checks.map((r, i) => <button key={r.key} type="button" data-check={i} className={step === i ? "active" : undefined} aria-pressed={step === i} onClick={() => { setPlaying(false); setStep(i); }}>
        <strong>{r.key}　{A.pathLabels[r.key]}</strong><small>{r.recorded ? "탐지 경로 확인" : audit ? "충족 근거 부족" : "추가 근거 필요"}</small></button>)}</div>
      <section className="rule-focus" aria-label="현재 규칙의 판정 근거" hidden={!current}>{current && <><FocusBody ctx={ctx} ch={current} />
        <button type="button" onClick={() => { setPlaying(false); const t = target(); if (t) { t.tabIndex = -1; t.focus({ preventScroll: true }); t.scrollIntoView({ block: "start" }); } }}>강조된 근거 카드 보기 ↓</button></>}</section>
      <section className="rule-summary" aria-label="규칙별 점검 결과" hidden={!finished}><h3>규칙별 점검 결과</h3><div className="rule-results">{checks.map(({ key, recorded, description, refs, label }) => {
        const missed = audit && (key === "A" && best || key === "C" || key === "B" && history?.first && history.first < "2026-08-01");
        const links = refs.map(([date, actor, url, excerpt], k) => <li key={k}><SafeLink url={url} label={[[actor, date].filter(Boolean).join(" · "), excerpt].filter(Boolean).join(" — ") || "원문 보기"} /></li>);
        const primary = key === "A" ? 1 : 2;
        return <article key={key}><header><h4>{key} · {A.pathLabels[key]}</h4><b className={recorded ? "confirmed" : ""}>{recorded ? "경로 확인" : missed ? "기준 미달" : "판정 보류"}</b></header><p>{description}</p>
          <footer>{links.length ? <><strong>{label}</strong><ul>{links.slice(0, primary)}</ul>{links.length > primary && <details><summary>원문 {links.length - primary}건 더 보기</summary><ul>{links.slice(primary)}</ul></details>}</> : "연결된 개별 원문 없음"}</footer></article>;
      })}</div></section>
      <div className="desk-shortcuts"><button data-evidence onClick={() => jump("det-concept")}>탐지 판정 보기</button><button data-evidence onClick={() => jump("det-stage")}>발전 단계 근거 {c.stage_evidence.length}건</button><button data-evidence onClick={() => jump("det-sources")}>관측 출처 {rows}종</button></div>
      <CompareTable ctx={ctx} b={b} />
      <details id="rule-comparison" onToggle={(e) => setCompareOpen(e.currentTarget.open)}><summary>7개 표현의 비교 실험 열기</summary>
        <p>{b.entry ? "선택 기술과 일치하는 비교 사례로 시작함" : "이 기술의 짝지은 비교 사례는 없음. 아래에서 별도 실험의 7개 표현을 비교할 수 있음"}</p>
        <div className="rule-host">{compareOpen && <Comparison ctx={ctx} start={match >= 0 ? match : 0} />}</div></details>
    </section>
  );
}

// 목업 atlasDiscovery: 번호 없는 #/candidates 첫 화면. 상태는 목업처럼 화면을 떠나도 유지한다.
type Scan = ReturnType<typeof scanCandidate>;
const atlasScan = { step: 0, playing: false, filter: "priority", results: [] as Scan[], loading: false, ran: "", day: -1 };
const STAGES = ["원장 확인", "탐지 경로 대조", "출처별 증감 비교", "검토 후보 제안"];
const GROUP: Record<string, string> = { priority: "우선 검토", watch: "계속 관찰", pending: "경로 보류", all: "전체" };

// 목업 morning: 매일 08:00 KST(전날 23:00 UTC)에 저장 자료를 다시 훑었다고 표시하는 모의 수집
const DAY_MS = 86400000, MANUAL_KEY = "atlas.completedCollection.v2";
const morningDay = () => Math.floor((Date.now() + 3600000) / DAY_MS);
const ymd = (iso: string) => iso.slice(0, 10).replace(/-/g, ".");
const morningStamp = (d: number) => ymd(new Date(d * DAY_MS).toISOString()) + " 08:00";
let manualAt = 0;
try { manualAt = Number(localStorage.getItem(MANUAL_KEY)) || 0; } catch { /* 저장 불가 */ }
function collectionStamp(day: number) {
  const scheduled = day * DAY_MS - 3600000;
  const ms = manualAt >= scheduled && manualAt <= Date.now() && manualAt < scheduled + DAY_MS ? manualAt : scheduled;
  const local = new Date(ms + 9 * 3600000).toISOString();
  return ymd(local) + " " + local.slice(11, 19) + " KST";
}
function markCollected() { manualAt = Date.now(); try { localStorage.setItem(MANUAL_KEY, String(manualAt)); } catch { /* 저장 불가 */ } }

/** 목업 startMorning: 날짜가 바뀌면 결과를 다시 채운다. 화면을 떠나면 타이머와 이벤트를 정리 */
function useMorning(finish: () => void) {
  const [day, setDay] = useState(morningDay);
  useEffect(() => {
    let timer = 0, cur = morningDay();
    const check = () => {
      clearTimeout(timer);
      const next = morningDay();
      if (cur !== next) { cur = next; atlasScan.day = next; setDay(next); finish(); }
      timer = window.setTimeout(check, Math.max(1, (cur + 1) * DAY_MS - 3600000 - Date.now()));
    };
    if (atlasScan.day !== cur) finish();
    atlasScan.day = cur;
    document.addEventListener("visibilitychange", check); window.addEventListener("focus", check);
    check();
    return () => { clearTimeout(timer); document.removeEventListener("visibilitychange", check); window.removeEventListener("focus", check); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return day;
}

const LIB_SOURCES: [string, string][] = [["기업 자료", "기업 공식 발표"], ["공식기관", "공식기관"], ["SNS", "SNS"], ["커뮤니티", "개발자·기술 커뮤니티"], ["인물 발언", "인물 발언"], ["YouTube", "영상(YouTube)"],
  ["GitHub", "오픈소스(GitHub)"], ["Hugging Face", "오픈소스(Hugging Face)"], ["채용공고", "채용공고"], ["앱 출시", "앱 출시"], ["위키 조회수", "위키 조회수"]];
type LibRow = { title: string; actor?: string; date: string; url?: string; days?: number; ids: number[] };

/** 목업 atlasLibrary: 출처별 수록 자료. '오늘의 주요 자료'는 날짜에 따라 3건씩 돌아간다 */
function Library({ ctx, day }: { ctx: Ctx; day: number }) {
  const cards = ctx.pack.cards;
  const groups = useMemo(() => LIB_SOURCES.map(([label, key]) => {
    const docs = new Map<string | number, LibRow>(), wiki = key === "위키 조회수";
    cards.forEach((c, i) => {
      const src = (c.sources as Any)[key];
      if (!src?.n) return;
      if (wiki) { docs.set(i, { title: c.concept, actor: nf(src.pageviews) + "회", date: src.first, days: src.n, ids: [i] }); return; }
      for (const d of src.examples || []) {
        const id = d.url || JSON.stringify(d);
        if (!docs.has(id)) docs.set(id, { ...d, title: String(d.title || "").trim(), ids: [] });
        const row = docs.get(id)!;
        if (!row.ids.includes(i)) row.ids.push(i);
      }
    });
    return { label, key, wiki, rows: [...docs.values()].sort((a, b) => String(b.date).localeCompare(String(a.date))) };
  }), [cards]);
  const [active, setActive] = useState(0), [daily, setDaily] = useState(true), [q, setQ] = useState(""), [pick, setPick] = useState(0);
  const input = useRef<HTMLInputElement>(null), listRef = useRef<HTMLDivElement>(null);
  const { key, wiki, rows } = groups[active], term = q.trim().toLowerCase();
  const startAt = rows.length ? day % rows.length : 0;
  const pool = daily ? rows.slice(startAt).concat(rows.slice(0, startAt)).slice(0, 3).sort((a, b) => String(b.date).localeCompare(String(a.date))) : rows;
  const matches = pool.filter((r) => [r.actor, r.title, r.date, ...r.ids.map((i) => cards[i].concept)].join(" ").toLowerCase().includes(term));
  useEffect(() => { setPick(0); if (listRef.current) listRef.current.scrollTop = 0; }, [active, daily, term, day]);
  const r = matches[pick] || matches[0];
  return <>
    <div className="lib-head"><h2>출처별 자료</h2><input ref={input} type="search" placeholder="제목·발행처·기술 검색" aria-label="선택한 출처에서 검색" value={q} onChange={(e) => setQ(e.target.value)} /></div>
    <div className="lib-tabs" role="group" aria-label="자료 출처">{groups.map((g, i) => <button key={g.key} data-src={i} aria-pressed={i === active} onClick={() => { setActive(i); setQ(""); }}>{g.label} <span>{g.rows.length}{g.wiki ? "개 기술" : ""}</span></button>)}</div>
    <div className="lib-switch"><div role="group" aria-label="자료 범위"><button data-mode="day" aria-pressed={daily} onClick={() => setDaily(true)}>오늘의 주요 자료</button><button data-mode="all" aria-pressed={!daily} onClick={() => setDaily(false)}>전체 수록 자료</button></div>
      <div className="lib-info" role="status">{key} · {term ? "검색 결과 " : daily ? "오늘의 주요 자료 " : "저장 자료 "}{matches.length}{wiki ? "개 기술" : "건"} · 전체 관측 {nf(ctx.pack.coverage[key]?.n || 0)}건</div></div>
    <div className="lib-body"><div className="lib-list" aria-label="자료 목록" ref={listRef}>
      {matches.length ? matches.map((x, i) => <button key={i} data-row={i} aria-pressed={x === r} onClick={() => setPick(i)}><small>{x.actor || key} · {wiki ? x.days + "일" : x.date}</small><strong>{x.title}</strong></button>)
        : <><p>일치하는 자료가 없음</p>{daily && <button data-expand onClick={() => { setDaily(false); input.current?.focus(); }}>전체 수록 자료에서 검색</button>}<button data-clear onClick={() => { setQ(""); input.current?.focus(); }}>검색 초기화</button></>}</div>
      <article className="lib-read" hidden={!r}>{r && <>
        <small>{wiki ? "위키 조회수" : r.actor || key}　·　{wiki ? "관측 시작 " : ""}{r.date}</small>
        <h3>{wiki ? r.title + " · " + r.actor : key + " 발췌"}</h3>
        <p>{wiki ? "관측 기간 " + r.days + "일 동안의 누적 조회수임" : r.title}</p>
        {/^https?:\/\//i.test(r.url || "") && <div className="lib-original"><SafeLink url={r.url!} label="원문 보기" /></div>}
        <div className="lib-links"><small>관련 기술의 탐지 근거</small>{r.ids.map((id) => <Link key={id} to={`/candidates/${id}`}>{cards[id].concept} →</Link>)}</div></>}</article></div>
  </>;
}

function Discovery({ ctx }: { ctx: Ctx }) {
  const A = ctx.A as Any, scan = atlasScan;
  const [, tick] = useState(0), paint = () => tick((n) => n + 1);
  const resultHead = useRef<HTMLHeadingElement>(null);
  const localScan = () => reviewRows(ctx).map((v) => scanCandidate(ctx.A, v.b, v.i));
  const day = useMorning(() => { scan.playing = false; scan.results = localScan(); scan.step = 4; scan.filter = "priority"; paint(); });
  const advance = async () => {
    if (scan.loading) return;
    if (scan.step === 0) {
      scan.loading = true; paint();
      const r = await callServer<{ results: Omit<Scan, "card">[] }>("detect", {});
      scan.results = r ? r.results.map((x) => ({ ...x, card: ctx.pack.cards[x.index] })) : localScan();
      scan.ran = ranLabel(r?.ms); scan.loading = false;
    }
    scan.step++;
    if (scan.step === 4) { scan.playing = false; markCollected(); }
    setS({}); // 응답을 기다리는 동안 화면을 옮겼다가 돌아와도 다시 그려지게
  };
  useEffect(() => { if (!scan.playing) return; const t = setTimeout(advance, 1600); return () => clearTimeout(t); });
  useEffect(() => () => { scan.playing = false; }, []);
  const complete = scan.step === 4, list = scan.results;
  const count = (key: string) => list.filter((x) => key === "all" || x.status === key).length;
  const messages = [
    `저장된 기술 후보 ${ctx.briefs.length}개`,
    `관측 기록 ${nf(ctx.pack.observations)}건 · 기술 후보 ${list.length}개`,
    `탐지 경로 확인 ${list.length - count("pending")}개 · 경로 보류 ${count("pending")}개`,
    `출처 2종 이상에서 증가 기준을 충족한 후보 ${list.filter((x) => x.rising.length >= 2).length}개`,
    `기술 후보 ${list.length}개 중 ${count("priority")}개 우선 검토`,
  ];
  const cards = list.filter((x) => scan.filter === "all" || x.status === scan.filter);
  return <>
    <section className={"panel obs-tile atlas-discovery" + (scan.playing ? " working" : "")}>
      <div className="dz-hero">
        <div className="dz-avatar"><div className="agent-name"><span className="agent-mini atlas-mini" role="img" aria-label="아틀라스" /></div><small>ATLAS · {scan.playing ? "탐지 중" : "대기"}</small></div>
        <div className="dz-main">
          <div className="dz-top"><div><small>아틀라스의 미래 기술 탐지 · 저장된 1년치 관측 자료 비교{scan.ran ? ` · ${scan.ran}` : ""}</small>
            <p role="status" className="atlas-status">{messages[scan.step]}{complete && <button type="button" className="result-jump" onClick={() => { const h = resultHead.current; h?.focus({ preventScroll: true }); h?.scrollIntoView({ block: "start" }); }}>결과 보기 ↓</button>}</p></div>
            <button className="btn" data-scan onClick={() => { if (scan.playing) { scan.playing = false; paint(); return; } if (complete) { scan.step = 0; scan.filter = "priority"; } scan.playing = true; advance(); }}>
              {scan.playing ? "일시정지" : !complete && scan.step ? "이어서 탐지" : complete ? "다시 탐지" : "탐지"}</button></div>
          <div className="atlas-phases"><i className="dz-line" aria-hidden="true"><i style={{ width: `${Math.min(3, Math.max(0, scan.playing ? scan.step : scan.step - 1)) / 3 * 100}%` }} /></i>
            {STAGES.map((name, i) => <div key={i} className={(i < scan.step ? "scanned" : "") + (scan.playing && i === scan.step ? " now" : "")}><b>{i < scan.step ? "✓" : i + 1}</b><span>{name}</span></div>)}</div>
          <div className="morning" role="status"><div><b>✓ 모의 수집 완료</b><strong>{collectionStamp(day)}</strong><span>다음 수집　{morningStamp(day + 1)} KST</span></div>
            <small>매일 한국 시간 오전 8시에 저장 자료에서 오늘의 주요 자료를 고름. 탐지는 저장된 1년치 관측 자료를 사용함</small></div>
          <details><summary>후보를 고르는 기준</summary><p>이 화면에서는 저장된 후보 {ctx.briefs.length}개의 전·후반 6개월 관측량을 다시 비교함. 실시간 수집은 하지 않음. A(가속도)·B(새로운 맥락)·C(사건·출처 변화)는 기존 심사에 기록된 경로임</p>
            <p>전반 1건 이상, 후반 3건 이상이면서 건수가 늘어난 출처를 셈. 기존 경로가 있고 이런 출처가 2종 이상이면 우선 검토, 1종 이하면 계속 관찰함. 경로가 없는 후보는 경로 보류로 표시함</p>
            <p>수집 범위가 제한된 오픈소스·앱과 단위가 다른 위키 조회수는 증가 판정에서 제외했음. 관측 건수는 언급 기록이며, 실제 도입과 공개 여부는 별도 심사가 필요함</p></details>
        </div>
      </div>
    </section>
    <section className="panel obs-tile atlas-library"><Library ctx={ctx} day={day} /></section>
    <section className="atlas-results">{complete && <>
      <h2 tabIndex={-1} ref={resultHead}>탐지 결과</h2>
      <div className="route-tabs">{Object.entries(GROUP).map(([key, label]) => <button key={key} data-group={key} aria-pressed={scan.filter === key} onClick={() => { scan.filter = key; paint(); }}>{label} {count(key)}</button>)}</div>
      <div className="atlas-proposals">{cards.length ? cards.map((x) => { const [source, [before, after]] = x.rising[0] || ["", [0, 0]]; return (
        <article key={x.index} className="panel obs-tile" data-status={x.status}><small><em className="dz-chip">{GROUP[x.status]}</em>{x.paths.length ? x.paths.map((k) => k + " " + A.pathLabels[k]).join(" / ") : "경로 미확정"}</small><h3>{x.card.concept}</h3>
          <p>{source ? <><b>{source} · {nf(after - before)}건 증가</b><br />전반 {nf(before)}건 → 후반 {nf(after)}건<i className="dz-bar" aria-hidden="true"><i style={{ width: `${Math.max(6, 100 * before / Math.max(after, 1))}%` }} /></i></> : "증가 기준을 충족한 출처가 없음"}</p>
          {x.rising.length > 0 && <details><summary>증가 기준 충족 출처 {x.rising.length}종 · 전반 → 후반</summary>{x.rising.map(([src, pair]) => <p key={src}>{src} · {nf(pair[0])} → {nf(pair[1])}건</p>)}</details>}
          <p>{A.FIELD_NOTES[x.card.concept]}</p><footer><Link to={`/candidates/${x.index}`}>탐지 근거 점검</Link><Link to={`/detail/${x.index}`}>후보 상세 →</Link></footer></article>
      ); }) : <p>해당하는 후보가 없음</p>}</div></>}</section>
  </>;
}

export default function Detection({ ctx }: { ctx: Ctx }) {
  const hasIndex = useParams().i !== undefined;
  const s = useS(), index = s.concept, b = ctx.briefs[index], c = b.card, A = ctx.A, a = assessment(A, b);
  const [focus, setFocus] = useState<Check | null>(null);
  const rows = Object.entries(c.sources as Any).filter(([, src]: Any) => src.actors != null && src.n > 0).sort((l: Any, r: Any) => r[1].n - l[1].n) as [string, Any][];
  const cited = rows.flatMap(([name, src]) => (src.examples || []).map((doc: Any) => ({ name, doc })));
  const audited = Boolean(A.routeReview[c.concept]);
  // 목업 renderFocus(): 미러가 그려진 뒤, 해당 규칙의 원문 대조 칸과 같은 링크를 강조
  useLayoutEffect(() => {
    const view = document.getElementById("robot-desk")?.parentElement;
    if (!view) return;
    view.querySelectorAll(".rule-tracked,.rule-linked").forEach((el) => el.classList.remove("rule-tracked", "rule-linked"));
    if (!focus) return;
    (view.querySelector(`[data-rule-section="${focus.key}"]`) || view.querySelector(".rule-mirror"))?.classList.add("rule-tracked");
    const urls = new Set(focus.refs.map((r) => r[2]));
    view.querySelectorAll<HTMLAnchorElement>(".obs-tile a[href]").forEach((link) => {
      if (urls.has(link.href) || urls.has(link.getAttribute("href")!)) { link.classList.add("rule-linked"); link.closest("li,tr")?.classList.add("rule-linked"); }
    });
  }, [focus]);
  let mirror: ReactNode = null;
  if (!audited) mirror = <section className="rule-mirror" hidden={!focus}>{focus && <FocusBody ctx={ctx} ch={focus} />}</section>;
  if (!hasIndex) return <Discovery ctx={ctx} />;
  return <>
    <Link to="/candidates">← 아틀라스 탐지 결과</Link>
    <Tile title="탐지 기술 선택"><div className="detect-picker"><Selector ctx={ctx} /><Link to={`/detail/${index}`}>이 기술의 후보 상세 ↗</Link><Link to="/catalog">기술 후보 목록</Link></div>
      <p>후보 현황과 같은 {ctx.briefs.length}개 기술을 탐색함</p></Tile>
    <RuleDesk key={c.concept} ctx={ctx} b={b} rows={rows.length} mirror={setFocus} />
    <div className="desk-evidence">
      <Tile title={c.concept} id="det-concept"><small>{c.domain} · {A.snapshots[c.concept] ? "기존 평가" : "내장 관측 원장"}</small><h3>탐지 경로</h3>
        <p>{a.paths.length ? a.paths.map((p) => p + " · " + A.pathLabels[p]).join(" / ") : "판정 보류 · 아래에서 기준별 근거 확인"}</p><p>판정 · {a.rec}</p><p>{a.why}</p>
        {b.entry && !A.snapshots[c.concept] && Object.values(b.entry.paths as Record<string, string>).map((reason, k) => <p key={k}>{reason}</p>)}
        {mirror}<p>추가 확인 · {c.next_evidence_needed || A.snapshots[c.concept]?.why || "독립적인 단계 근거 확보"}</p></Tile>
      <Tile title="발전 단계 근거" id="det-stage"><p>{a.stage}</p><ul>{c.stage_evidence?.length ? <Proof c={c} /> : <li>내장 원장에 개별 단계 근거가 없음</li>}</ul></Tile>
    </div>
    <Tile title="출처별 관측 근거" id="det-sources">
      <div className="ob-scroll"><table className="t"><thead><tr><th>출처</th><th>관측 건수</th><th>최초 관측</th><th>예시 원문</th></tr></thead>
        <tbody>{rows.length ? rows.map(([name, src]) => { const ex = src.examples?.[0]; return <tr key={name}><td>{name}</td><td>{nf(src.n)}</td><td>{src.first || "기록 없음"}</td><td>{ex ? <SafeLink url={ex.url} label={ex.title || ex.actor} /> : "원문 미수록"}</td></tr>; })
          : <tr><td colSpan={4}>관측 기록 없음</td></tr>}</tbody></table></div>
      <details><summary>출처별 예시 문서 전체 ({cited.length}건)</summary><ul>{cited.map(({ name, doc }, k) => <li key={k}>{name} · {doc.date || "날짜 미기재"} · <SafeLink url={doc.url} label={doc.title || doc.actor || "원문"} /></li>)}</ul></details>
    </Tile>
    <RouteAudit ctx={ctx} name={c.concept} />
  </>;
}
