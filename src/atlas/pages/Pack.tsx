// 분석 묶음 화면 (목업 renderPack: observations · fieldPack · reviewPack · replayPack · methodPack)
import { Fragment, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { nf, type Any, type Ctx } from "../core";
import { Choices, SafeLink, Tile } from "../parts";
import { S, setS, useS } from "../store";
import { Proof } from "./Detail";

const MX_LABELS = ["기업\n발표", "인물\n발언", "SNS", "공식\n기관", "기술\n커뮤니티", "YouTube", "Hugging\nFace", "GitHub", "위키\n일별(참고)", "앱\n출시", "채용\n공고"];
const MX_GRADES = ["0", "1–9", "10–49", "50–199", "200+"];
const mxScale = (v?: number, k = "") => v == null ? "none" : Math.min(v >= 200 ? 4 : v >= 50 ? 3 : v >= 10 ? 2 : v > 0 ? 1 : 0, k === "위키 조회수" ? 2 : 4);
const mxName = (k: string) => k === "위키 조회수" ? "위키 일별 기록" : k;
const norm = (t: string) => t.toLowerCase().replace(/\s+/g, "");
const Br = ({ t }: { t: string }) => <>{t.split("\n").map((x, i) => <Fragment key={i}>{i ? <br /> : null}{x}</Fragment>)}</>;

/** 목업 observations(): 기술 × 출처 관측 건수 매트릭스 */
export function MapView({ ctx }: { ctx: Ctx }) {
  const s = useS(), pack = ctx.pack as Any, names = Object.keys(pack.coverage), key = s.source, dir = s.mapDir || -1, group = s.mapDomain || "";
  const amount = (x: Any, k: string): number | undefined => x.sources[k]?.n;
  const domains = [...new Set<string>(pack.cards.map((x: Any) => x.domain))];
  const cards: Any[] = pack.cards.filter((x: Any) => (!group || x.domain === group) && norm(x.concept).includes(norm(s.mapQuery)));
  if (key) cards.sort((a, b) => { const l = amount(a, key), r = amount(b, key); return l == null || r == null ? Number(l == null) - Number(r == null) : dir * (l - r); });
  if (cards.length && !cards.includes(pack.cards[s.concept])) S.concept = pack.cards.indexOf(cards[0]);
  const sel = cards.length ? S.concept : -1, x = sel >= 0 ? pack.cards[sel] : null;
  const keys = [...names].sort((a, b) => pack.coverage[b].n - pack.coverage[a].n);
  const scroll = useRef<HTMLDivElement>(null), modal = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => { if (scroll.current) scroll.current.scrollTop = 0; }, [key, dir, group, s.mapQuery]);
  useEffect(() => { if (open && modal.current && !modal.current.open) { modal.current.showModal(); modal.current.scrollTop = 0; } }, [open]);
  const sortBy = (k: string) => setS({ mapDir: k === key ? -dir : -1, source: k });
  const Docs = ({ c, k }: { c: Any; k: string }) => { const v = c.sources[k], ex: Any[] = v?.examples || []; return <>
    <p>{[...new Set([v?.first, v?.last].filter(Boolean))].join(" – ")}</p>
    {ex.length ? ex.map((t, j) => <article key={j}><small>{[t.date, t.actor].filter(Boolean).join(" · ")}</small><div><SafeLink url={t.url} label={t.title || t.actor || "원문 열기"} /></div></article>) : <p>저장된 원문 예시가 없음</p>}</>; };
  return (
    <div className="mx"><section className="mxpanel">
      <header><div><h2>출처별 탐색</h2><b id="mxcount">{cards.length} / {pack.cards.length}개 기술</b></div><small>최근 12개월 관측 <strong>{nf(pack.observations)}건</strong> · 전체 원장 {nf(pack.full)}건</small></header>
      <div className="mxfilters"><input type="search" id="ob-search" placeholder="기술명 검색" aria-label="기술명 검색" value={s.mapQuery} onChange={(e) => setS({ mapQuery: e.target.value })} />
        <select id="mxfield" aria-label="기술 분야" value={group} onChange={(e) => setS({ mapDomain: e.target.value })}><option value="">전체 분야</option><Choices values={domains} /></select>
        <select id="ob-source" aria-label="정렬할 출처" value={key} onChange={(e) => {
          const k = e.target.value; sortBy(k);
          if (k) requestAnimationFrame(() => { const el = scroll.current, th = el?.querySelectorAll("thead th")[names.indexOf(k) + 1] as HTMLElement | undefined; if (el && th) el.scrollLeft = Math.max(0, th.offsetLeft - el.clientWidth / 2); });
        }}><option value="">기본 순서</option>{names.map((k) => <option key={k} value={k}>{mxName(k)}</option>)}</select>
        <button id="mxdir" disabled={!key} onClick={() => sortBy(key)}>{dir < 0 ? "↓ 많은 순" : "↑ 적은 순"}</button>
        <button id="mxreset" onClick={() => { setS({ mapDomain: "", mapQuery: "", source: "", mapDir: -1 }); if (scroll.current) scroll.current.scrollLeft = 0; }}>초기화</button></div>
      <div className="mxlegend"><span>관측 건수</span>{MX_GRADES.map((g, i) => <span key={g} data-level={i}>{g}</span>)}<span>— 집계 없음</span></div>
      <div className="mxscroll" tabIndex={0} role="region" aria-label="기술별 출처 관측 건수" ref={scroll}><table><colgroup><col className="mxfirst" />{names.map((k) => <col key={k} />)}</colgroup>
        <thead><tr><th scope="col">기술명</th>{names.map((k, i) => { const on = k === key; return <th key={k} scope="col" aria-sort={on ? (dir < 0 ? "descending" : "ascending") : "none"}>
          <button data-col={i} data-sort={on ? (dir < 0 ? "↓" : "↑") : ""} title={mxName(k) + " 기준 정렬"} aria-label={mxName(k) + " 기준 정렬"} onClick={() => sortBy(k)}><Br t={MX_LABELS[i] ?? k} /></button></th>; })}</tr></thead>
        <tbody>{cards.length ? cards.map((c) => { const i = pack.cards.indexOf(c); return (
          <tr key={i} data-i={i} className={sel === i ? "mxon" : ""} onClick={() => setS({ concept: i })}><th scope="row"><button title={c.concept + " · " + c.domain}>{c.concept}</button></th>
            {names.map((k) => { const v = amount(c, k), val = v == null ? "—" : nf(v), tip = c.concept + " · " + mxName(k) + " · " + (v == null ? "집계 없음" : val + (k === "위키 조회수" ? "일 조회 기록(참고, 다른 열과 같은 척도 아님)" : "건 · 이 출처 전체의 " + (100 * v / pack.coverage[k].n).toFixed(1) + "%"));
              return <td key={k} className={k === key ? "mxsort" : ""}>{v! > 0 ? <button data-level={mxScale(v, k)} title={tip} aria-label={tip + " 원문 확인"} onClick={() => setOpen(k)}>{val}</button> : <span data-level={mxScale(v, k)} title={tip}>{val}</span>}</td>; })}</tr>); })
          : <tr><td colSpan={12} className="mxempty">조건에 맞는 기술이 없음. 검색어·분야 변경 필요</td></tr>}</tbody></table></div>
      <div className="mxfoot"><span id="mxchosen">{x && <Link to={"/detail/" + sel}>{x.concept} 상세 보기 →</Link>}</span></div></section>
      <div className="map-summaries">{x && <>
        <Tile title={x.concept}><div className="mxoverview" tabIndex={0} role="region" aria-label="후보와 단계 근거"><p>{x.domain} · {x.origin}</p><h3>다음에 확인할 근거</h3><p>{x.next_evidence_needed || "등록된 조사 요청 없음"}</p>
          <h3>단계 근거</h3><ul>{x.stage_evidence?.length ? <Proof c={x} /> : <li>등록된 단계 근거가 없음</li>}</ul></div>
          <section className="mxrefs"><h3>출처별 관측과 원문</h3><div className="mxrefscroll" tabIndex={0} role="region" aria-label="출처별 관측과 원문 목록">
            {keys.filter((k) => amount(x, k)! > 0).sort((a, b) => amount(x, b)! - amount(x, a)!).map((k) => <div key={k} className="mxgroup"><div className="mxgrouphead"><b>{mxName(k)}</b><small>관측 {nf(amount(x, k)!)}건 · 원문 예시 {x.sources[k].examples?.length || 0}건</small></div><Docs c={x} k={k} /></div>)}
            {!keys.some((k) => amount(x, k)! > 0) && <p>등록된 출처가 없음</p>}</div></section></Tile>
        <Tile title="출처별 수집 기록">{keys.map((k) => <div key={k} className="mxbar"><span>{mxName(k)}</span><i><em style={{ width: `${100 * pack.coverage[k].n / pack.coverage[keys[0]].n}%` }} /></i><b>{nf(pack.coverage[k].n)}</b></div>)}</Tile></>}</div>
      <dialog className="mxmodal" ref={modal} onClose={() => setOpen(null)} onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}><div className="mxinside">{open && x && <>
        <header><h2>{x.concept}</h2><button aria-label="닫기" onClick={() => modal.current?.close()}>×</button></header><h3>{mxName(open)} · {nf(amount(x, open)!)}건</h3><Docs c={x} k={open} />
        <Link to={"/detail/" + sel} onClick={() => modal.current?.close()}>후보 상세 보기 →</Link></>}</div></dialog>
    </div>
  );
}

/** 목업 validation() + methodPack(): 기준월별 상위 50/200/1,000개 적중률, 적중·미적중 예시, 데이터 및 분석 방법 */
export function Replay({ ctx }: { ctx: Ctx }) {
  const s = useS(), pack = ctx.pack as Any, back = pack.back, v = back[s.cut], a = pack.qa.A, { sub } = useParams();
  const m = v.precision["가속도×기술성 관문"], hits = Math.round(m["P@200"] * 200);
  const info = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (sub !== "method" || !info.current) return;
    info.current.open = true;
    const el = info.current; requestAnimationFrame(() => el.isConnected && el.scrollIntoView({ block: "start" }));
  }, [sub]);
  return (
    <div className="rv"><section className="rvbox">
      <div className="rvhead"><h2>기업 발표에서 이후 급증한 표현</h2><select id="ob-cut" className="sel" aria-label="검증 기준월" value={s.cut} onChange={(e) => setS({ cut: e.target.value, page: 0 })}>
        {Object.entries(back).map(([k, t]: Any) => <option key={k} value={k}>{t.cutoff.slice(0, 7)} 기준</option>)}</select></div>
      <p><b className="em">40개 기업</b> · <b className="em">60개월</b> · 20분기　|　기준 시점 이전 후보 <b className="em">{nf(v["candidates_pre_df>=3"])}개</b> 중 이후 <b className="em">{nf(v.took_off_terms)}개</b> 급증 (전체 후보의 <b className="em">{(v.base_rate * 100).toFixed(2)}%</b>)</p>
      <div className="verify-stats">
        <div><span>상위 200개 적중률</span><strong>{(m["P@200"] * 100).toFixed(1)}%</strong></div>
        <div><span>적중 / 미적중</span><strong>{hits}개 / {200 - hits}개</strong></div>
        <div><span>전체 후보 급증률 대비</span><strong>{m["lift@200"]}배</strong></div></div>
      <p>가속도 × 기술성 필터로 선별한 표현 중 이후 기업 발표에서 언급이 급증한 비율임. 기술의 상용화 성공률과는 다름</p>
      <div className="ob-scroll"><table className="t"><thead><tr><th>선별 방식</th><th>상위 50개</th><th>상위 200개</th><th>상위 1,000개</th><th>전체 대비 (상위 200개)</th></tr></thead>
        <tbody>{Object.entries(v.precision).map(([k, x]: Any) => <tr key={k}><td>{k.replace("기술성 관문", "기술성 필터")}</td>
          {[50, 200, 1000].map((n) => <td key={n}><b>{(100 * x["P@" + n]).toFixed(1)}%</b><div className="rvbar" style={{ width: `${100 * x["P@" + n] / .25}%` }} /></td>)}<td>{x["lift@200"]}배</td></tr>)}</tbody></table></div>
      <small>표 안의 비율은 상위 N개 중 적중한 비율임. 막대의 오른쪽 끝은 25%임</small></section>
      <div className="rvgrid">{["top_hits_gated", "top_misses_gated"].map((k, i) => <section key={k} className="rvbox"><h2>{i ? "미적중" : "적중"} 표현 예시</h2>{(v[k] || []).slice(0, 5).map((x: string) => <p key={x}>{x}</p>)}</section>)}</div>
      <p>홍보 문구도 <b className="em">급증할 수 있음</b>. 기술 용어로서의 적합성과 실제 도입 여부는 <b className="em">별도로 확인해야 함</b></p>
      <details className="rvbox verify-method" id="verify-method" ref={info}><summary>데이터 및 분석 방법</summary><dl className="task-kv">
        <dt>분석 방식</dt><dd>저장된 관측 자료로 검토 순서를 계산함. PST 요약은 편집한 설명이며, 물어보기는 질문 키워드와 저장된 답변을 사용함</dd>
        <dt>수집·정제</dt><dd>기초 문서 {nf(pack.clean.documents)}건 · 정제 전 {nf(pack.corpus.chunks)}개 청크 → 정제 후 {nf(pack.clean.chunks)}개 청크</dd>
        <dt>비교 기간</dt><dd>전 출처 비교는 2025.11.21–2026.11.20. 기업의 장기 증감은 60개월 자료로 별도 계산했음</dd>
        <dt>임베딩</dt><dd>문서 군집 {pack.primary.primary} · 짧은 용어 {pack.primary.term_model}. 모델 선택은 잠정 결과임</dd>
        <dt>약신호</dt><dd>기업 문서 8건 이상 표현 {nf(pack.kw["terms_with_corp_df>=8"])}개 중 필터 적용 후 약신호형 {nf(pack.kw.weak_signal_type_after_filters)}개</dd>
        <dt>PPSTE</dt><dd>{pack.qa.chunks}개 청크 표본 · 추출 항목 {a.items}개 · A단계 인용문 정확 일치율 {(100 * a.quote_exact_match_rate).toFixed(2)}% · 엄격 스키마 통과율 {(100 * a.strict_schema_valid_rate).toFixed(2)}%</dd>
        <dt>PST 네트워크</dt><dd>{pack.net.nodes}개 노드 · 유형 관계 {pack.net.typed_relation_edges}개 · 공동 출현 {pack.net.cocontext_pairs}쌍</dd>
        <dt>출처 한계</dt><dd>GitHub·Hugging Face 등은 대표 질의와 수집 상한의 영향을 받음. 위키 일별 관측 건수는 페이지 조회 수와 단위가 다름</dd></dl></details>
    </div>
  );
}
