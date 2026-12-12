// 분석 묶음 화면 (목업 renderPack: observations · fieldPack · reviewPack · replayPack · methodPack)
import { Fragment } from "react";
import { Link, useParams } from "react-router-dom";
import { nf, type Any, type Ctx } from "../core";
import { Choices, SafeLink, Tile, toast } from "../parts";
import { HUMAN_KEY, saveLS, setS, useS } from "../store";
import { Proof } from "./Detail";
import { saveDecision } from "../../lib/data";

export function Field({ ctx }: { ctx: Ctx }) {
  const s = useS(), pack = ctx.pack as Any, p = pack.kisti.seeds[s.seed], terms: Any[] = pack.kisti.next_terms[p.kisti_technology] || [];
  return <>
    <div className="ob-hero"><p>시그널 아틀라스 · 2026.11.26 분석 묶음</p><h2>예측 이후, 현장에 남은 기록</h2><p>기업 발표와 커뮤니티 기록에서 KISTI 예측 기술의 후속 표현을 추적합니다.</p>
      <div className="ob-kpis"><div><b>{nf(pack.full)}</b>전체 통합 관측</div><div><b>{nf(pack.observations)}</b>최근 1년 관측</div><div><b>{pack.kisti.seeds.length}</b>KISTI 추적 기술</div></div></div>
    <Tile title="KISTI 예측 추적">
      <label>발표 기술 <select className="sel" id="ob-seed" value={s.seed} onChange={(e) => setS({ seed: +e.target.value, page: 0 })}>{pack.kisti.seeds.map((v: Any, i: number) => <option key={i} value={i}>{v.kisti_technology}</option>)}</select></label>
      <h3>{p.kisti_technology}</h3><p>{p.kisti_date} · {p.kisti_report}</p>
      <p>현장 문서 <b>{nf(p.field_docs)}건</b> · 관측 주체 <b>{p.actors}곳</b> · 기업 발표 월평균 <b>{p.corp_monthly_rate_before} → {p.corp_monthly_rate_after}건</b> (발표 전후)</p>
      <div className="ob-scroll"><table className="t"><thead><tr><th>후속 표현 후보</th><th>문서</th><th>주체</th><th>예시 원문</th></tr></thead>
        <tbody>{terms.length ? terms.map((t, k) => <tr key={k}><td>{t.term}</td><td>{t.docs}</td><td>{t.actors}</td><td><SafeLink url={t.example_url} label={t.example_date || "원문"} /></td></tr>)
          : <tr><td colSpan={4}>추출된 후속 표현이 없습니다.</td></tr>}</tbody></table></div>
      <p>후속 표현은 함께 등장한 후보입니다. 기업 자료 비중이 높고, 과거 문서에 최신 문구가 섞여 최초 시점이 앞당겨질 수 있습니다.</p>
    </Tile>
    <Tile title="현장 발견 사례"><div className="ob-cases">{pack.cases.map((c: Any) => <article key={c.title}><h3>{c.title}</h3><p>핵심 표현 문서 {nf(c.docs_core)}건<br />초점 표현 문서 {nf(c.docs_focus)}건</p></article>)}</div>
      <Link to="/review">사례 근거와 에이전트 판정 보기 →</Link></Tile>
  </>;
}

export function MapView({ ctx }: { ctx: Ctx }) {
  const s = useS(), pack = ctx.pack as Any, names = Object.keys(pack.coverage), c = pack.cards[s.concept], query = s.mapQuery.trim().toLowerCase();
  const cards: Any[] = pack.cards.filter((x: Any) => x.concept.toLowerCase().includes(query)).sort((a: Any, b: Any) => s.source ? (b.sources[s.source]?.n || 0) - (a.sources[s.source]?.n || 0) : 0);
  const peak = Math.max(...Object.values(pack.coverage).map((v: Any) => v.n));
  return <>
    <section className="panel heat map-explore signal-matrix">
      <div className="panel-h"><h2>출처별 탐색</h2><span className="hint">2025.11.21–2026.11.20 · 관측 {nf(pack.observations)}건</span></div>
      <div className="toolbar"><input id="ob-search" className="search" aria-label="개념 이름 찾기" placeholder="개념 이름 찾기" value={s.mapQuery} onChange={(e) => setS({ mapQuery: e.target.value })} />
        <label>정렬 기준 <select className="sel" id="ob-source" value={s.source} onChange={(e) => setS({ source: e.target.value })}><option value="">기본 순서</option><Choices values={names} /></select></label>
        <span className="muted small">{cards.length}개 개념 · 셀은 개념별 관측 건수 · — 집계 미제공</span></div>
      <div className="heat-scroll" tabIndex={0} role="region" aria-label="개념별 출처 관측 건수"><table><thead><tr><th>기술 개념</th>{names.map((k) => <th key={k}>{k}</th>)}</tr></thead>
        <tbody>{cards.length ? cards.map((x) => { const i = pack.cards.indexOf(x); return (
          <tr key={i} data-ob-concept={i} tabIndex={0} className={x === c ? "sel" : ""} onClick={() => setS({ concept: i })} onKeyDown={(e) => { if (e.key === "Enter") setS({ concept: i }); }}>
            <td><b>{x.concept}</b><small>{x.domain}</small></td>
            {names.map((k) => <td key={k} data-label={k} className={k === s.source ? "hl" : ""}><span className="ob-num" style={{ "--t": Math.min(0.6, 0.09 * Math.log2(1 + (x.sources[k]?.n || 0))) } as React.CSSProperties}>{x.sources[k]?.n == null ? "—" : nf(x.sources[k].n)}</span></td>)}</tr>); })
          : <tr><td colSpan={13}>해당 개념이 없습니다.</td></tr>}</tbody></table></div>
    </section>
    <p className="small muted">{c.node >= 0 ? c.concept + " 노드를 선택했습니다." : "이 개념에 이름이 일치하는 기술 노드가 없어 전체 네트워크를 표시합니다."}</p>
    <iframe key={c.node} className="pst-frame" title="PST 네트워크" src={`${ctx.pstDoc}?node=${c.node}`} />
    <div className="map-summaries">
      <Tile title="출처별 관측량"><p>전체 34개 개념의 공통 수집 기간 · 코퍼스 기준</p>
        {names.map((k) => <div key={k} className="ob-bar"><span>{k}</span><i style={{ width: 100 * pack.coverage[k].n / peak + "%" }} /><b>{nf(pack.coverage[k].n)}</b></div>)}</Tile>
      <Tile title={c.concept}><p>{c.domain} · {c.origin}</p><h3>다음에 확인할 근거</h3><p>{c.next_evidence_needed || "등록된 조사 요청 없음"}</p>
        <h3>단계 근거</h3><ul>{c.stage_evidence?.length ? <Proof c={c} /> : <li>이 개념 카드에 등록된 단계 근거가 없습니다.</li>}</ul>
        <details><summary>출처별 관측과 원문</summary>{Object.entries(c.sources as Record<string, Any>).filter(([, v]) => v.n > 0).map(([k, v]) => <Fragment key={k}>
          <h3>{k} · {nf(v.n)}건</h3><p>{[v.first, v.last].filter(Boolean).join(" ~ ")}</p><ul>{(v.examples || []).map((e: Any, j: number) => <li key={j}><SafeLink url={e.url} label={e.title || e.actor || e.date} /></li>)}</ul></Fragment>)}</details></Tile>
    </div>
  </>;
}

export function Review({ ctx }: { ctx: Ctx }) {
  const s = useS(), pack = ctx.pack as Any, { i } = useParams();
  const card = i && /^\d+$/.test(i) ? pack.cards[Number(i)] : null;
  const urls = card ? new Set([...card.stage_evidence, ...Object.values(card.sources).flatMap((x: Any) => x.examples || [])].map((e: Any) => e.url).filter(Boolean)) : null;
  const rows = (pack.reviews as Any[][]).map((r, id) => ({ r, id })).filter(({ r }) => (!card || urls!.has(r[5]) || r.slice(1, 5).some((v) => String(v).toLowerCase().includes(card.concept.toLowerCase())))
    && (s.group === "전체" || r[0] === s.group) && (s.grade === "전체" || r[2] === s.grade));
  const pages = Math.max(1, Math.ceil(rows.length / 8)), page = Math.min(s.page, pages - 1);
  const decide = (id: number, v: string) => {
    const decisions = { ...s.decisions, [id]: v }; setS({ decisions });
    if (!saveLS(HUMAN_KEY, decisions)) toast("이 브라우저에서는 저장할 수 없습니다.");
    // 우리 추가: 분석자 로그인 상태면 Supabase decisions 표에도 기록
    saveDecision({ target: `review:${id}`, kind: "evidence", verdict: v }).then((where) => { if (where === "supabase") toast("DB에 기록했습니다."); });
  };
  return (
    <Tile title="근거 검토">
      {card && <p><b>{card.concept}</b> · 카드의 원문 URL이 일치하거나 검수표에 후보명이 직접 등장한 기록입니다. <Link to={`/detail/${i}`}>후보 상세</Link> · <Link to="/review">전체 검토 기록</Link></p>}
      <p>작업물 검수표의 판정이 있는 {pack.reviews.length}행 · O 적합 / △ 부분 적합 / X 부적합. 사람의 확인 결과는 이 브라우저에 저장합니다.</p>
      <div className="toolbar"><label>항목 <select id="ob-group" className="sel" value={s.group} onChange={(e) => setS({ group: e.target.value, page: 0 })}><Choices values={["전체", "사례 근거", "약신호 후보", "KISTI 후속"]} /></select></label>
        <label>에이전트 판정 <select id="ob-grade" className="sel" value={s.grade} onChange={(e) => setS({ grade: e.target.value, page: 0 })}><Choices values={["전체", "O", "△", "X"]} /></select></label><strong>{rows.length}건</strong></div>
      {!rows.length && <p>현재 조건에 연결된 검토 기록이 없습니다.</p>}
      {rows.slice(page * 8, (page + 1) * 8).map(({ r, id }) => (
        <article key={id} className="ob-record"><small>{r[0]} · 에이전트 {r[2]}</small><h3><SafeLink url={r[5]} label={r[1]} /></h3><p>{r[4]}</p><p><b>판정 근거</b>　{r[3]}</p>
          <label>검수자 판정 <select className="sel" data-human={id} value={s.decisions[id] || "미검수"} onChange={(e) => decide(id, e.target.value)}><Choices values={["미검수", "O", "△", "X"]} /></select></label></article>
      ))}
      <div className="toolbar"><button className="btn" data-shift="-1" disabled={page === 0} onClick={() => setS({ page: page - 1 })}>이전</button>{page + 1} / {pages}<button className="btn" data-shift="1" disabled={page + 1 >= pages} onClick={() => setS({ page: page + 1 })}>다음</button></div>
    </Tile>
  );
}

/** 목업 validation(): 기준월별 상위 50/200/1,000개 적중률과 적중·미적중 예시 */
export function Replay({ ctx }: { ctx: Ctx }) {
  const s = useS(), back = (ctx.pack as Any).back, v = back[s.cut];
  const m = v.precision["가속도×기술성 관문"], hits = Math.round(m["P@200"] * 200);
  return (
    <div className="rv"><section className="rvbox">
      <div className="rvhead"><h2>기업 발표에서 이후 급증한 표현</h2><select id="ob-cut" className="sel" aria-label="검증 기준월" value={s.cut} onChange={(e) => setS({ cut: e.target.value, page: 0 })}>
        {Object.entries(back).map(([k, t]: Any) => <option key={k} value={k}>{t.cutoff.slice(0, 7)} 기준</option>)}</select></div>
      <p>40개 기업 · 60개월 · 20분기　|　기준 시점 이전 후보 {nf(v["candidates_pre_df>=3"])}개 중 이후 {nf(v.took_off_terms)}개 급증 (기저율 {(v.base_rate * 100).toFixed(2)}%)</p>
      <h2>가속도 × 기술성 필터　{hits} / 200개 적중 · 기저율의 {m["lift@200"]}배</h2>
      <p>상위 200개 표현 중 {200 - hits}개는 이후 급증 기준을 충족하지 않았습니다. 이는 기술 도입이나 상용화 성공을 측정한 결과가 아닙니다.</p>
      <div className="ob-scroll"><table className="t"><thead><tr><th>선별 방식</th><th>상위 50개</th><th>상위 200개</th><th>상위 1,000개</th><th>기저율 대비 (200)</th></tr></thead>
        <tbody>{Object.entries(v.precision).map(([k, x]: Any) => <tr key={k}><td>{k.replace("기술성 관문", "기술성 필터")}</td>
          {[50, 200, 1000].map((n) => <td key={n}><b>{(100 * x["P@" + n]).toFixed(1)}%</b><div className="rvbar" style={{ width: `${100 * x["P@" + n] / .25}%` }} /></td>)}<td>{x["lift@200"]}배</td></tr>)}</tbody></table></div>
      <small>표 안의 비율은 상위 N개 중 적중한 비율입니다. 막대의 오른쪽 끝은 25%입니다.</small></section>
      <div className="rvgrid">{["top_hits_gated", "top_misses_gated"].map((k, i) => <section key={k} className="rvbox"><h2>{i ? "미적중" : "적중"} 표현 예시</h2>{(v[k] || []).slice(0, 5).map((x: string) => <p key={x}>{x}</p>)}</section>)}</div>
      <p>일반적인 홍보 문구도 적중할 수 있습니다. 기술 용어로서의 적합성, 조기 탐지 선행기간, 실제 도입 여부는 별도 검증이 필요합니다.</p></div>
  );
}

export function Method({ ctx }: { ctx: Ctx }) {
  const pack = ctx.pack as Any, a = pack.qa.A;
  return (
    <Tile title="분석 범위와 품질"><dl className="task-kv">
      <dt>수집·정제</dt><dd>기초 문서 {nf(pack.clean.documents)}건 · 정제 전 {nf(pack.corpus.chunks)}개 청크 → 정제 후 {nf(pack.clean.chunks)}개 청크</dd>
      <dt>비교 기간</dt><dd>전 출처 비교는 2025.11.21–2026.11.20. 기업의 장기 증감은 60개월 자료로 별도 계산했습니다.</dd>
      <dt>임베딩</dt><dd>문서 군집 {pack.primary.primary} · 짧은 용어 {pack.primary.term_model}. 모델 선택은 잠정 결과입니다.</dd>
      <dt>약신호</dt><dd>기업 문서 8건 이상 표현 {nf(pack.kw["terms_with_corp_df>=8"])}개 중 필터 적용 후 약신호형 {nf(pack.kw.weak_signal_type_after_filters)}개</dd>
      <dt>PPSTE</dt><dd>{pack.qa.chunks}개 청크 표본 · 추출 항목 {a.items}개 · A단계 인용문 정확 일치율 {(100 * a.quote_exact_match_rate).toFixed(2)}% · 엄격 스키마 통과율 {(100 * a.strict_schema_valid_rate).toFixed(2)}%</dd>
      <dt>PST 네트워크</dt><dd>{pack.net.nodes}개 노드 · 유형 관계 {pack.net.typed_relation_edges}개 · 공동 출현 {pack.net.cocontext_pairs}쌍</dd>
      <dt>출처 한계</dt><dd>GitHub·Hugging Face 등은 대표 질의와 수집 상한의 영향을 받습니다. 위키 일별 관측 건수는 페이지 조회 수와 단위가 다릅니다.</dd></dl>
      <p>근거 파일 · knowledge_cards_1y.json, D_KISTI예측_현장추적.json, backtest_emergence.json, ppste_qa_summary.json, network_metrics.json, 에이전트판정 검수표</p></Tile>
  );
}
