// 후보 상세 (목업 detail + candidateLayout + detailCharts + fieldEvidence + shadowDetail)
import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { assessment, confirmed, issuerDocs, manualState, nf, reviewSig, verifiedIssuers, type Ctx } from "../core";
import { HumanSummary } from "./Review";
import { DetailMonthly, SafeLink, Tile } from "../parts";

const DECISION = "저장된 판정과 분석자 확정";
const AgentTitle = () => <span className="agent-name"><span className="agent-mini atlas-mini" role="img" aria-label="아틀라스" />{DECISION}</span>;
import { ISSUER_KEY, REVIEW_KEY, S, openChat, saveLS, setS, useS } from "../store";
import { usePageHead } from "../Shell";
import type { Card, CaseEvidence } from "../../lib/types";
import { saveDecision } from "../../lib/data";

const SECURITY = "AI 에이전트 보안";

export function AtlasLinks({ i, omitDetail = false, children }: { i: number; omitDetail?: boolean; children?: React.ReactNode }) {
  return (
    <div className="atlas-links">
      {!omitDetail && <Link to={`/detail/${i}`}>후보 상세</Link>}
      <Link to={`/candidates/${i}`}>탐지 근거</Link><Link to={`/network/${i}`}>PST 네트워크</Link><button type="button" className="sel" onClick={() => openChat(i)}>이 후보에 물어보기</button>
      {children}
    </div>
  );
}

export const Proof = ({ c }: { c: Card }) => <>{(c.stage_evidence || []).map((e, k) => (
  <li key={k}><b>{e.action}</b> · {e.stage}<p>{e.claim}</p><SafeLink url={e.url} label={e.publisher + " · " + e.date} />
    {e.added ? <small> · 분석자 확인{e.checked_by ? ` (${String(e.checked_by)})` : ""}</small> : null}</li>
))}</>;

const BY_SOURCE: Record<string, string> = {
  "그린수소": "인물 발언", "AI 에이전트 보안": "채용공고", "피지컬 AI": "공식기관",
  "AI 데이터센터 전력–원전": "기업 공식 발표", "디지털 트윈": "인물 발언",
  "뉴로모픽·인메모리 컴퓨팅": "개발자·기술 커뮤니티", "코딩 에이전트": "개발자·기술 커뮤니티",
};
const QUESTIONS: Record<string, string> = {
  "그린수소": "수전해 시설의 실제 가동량과 수소 공급 실적은 어느 정도인가?",
  "AI 에이전트 보안": "도입 기관이 공개한 접근 통제 사례와 운영 결과가 있는가?",
  "피지컬 AI": "어떤 장치가 어느 현장에서 시험됐고 결과는 어땠는가?",
  "AI 데이터센터 전력–원전": "계약한 전력이 특정 데이터센터에 실제로 공급되기 시작했는가?",
  "디지털 트윈": "운영 기관이 어떤 업무에 적용했고 성과를 어떻게 측정했는가?",
  "뉴로모픽·인메모리 컴퓨팅": "소자 시험 결과가 실제 시스템에서도 재현됐는가?",
};

function FieldEvidence({ c, note }: { c: Card; note: string }) {
  const stages = c.stage_evidence || [];
  const sources = Object.entries(c.sources).filter(([k, s]) => c.halves[k] && (s as any).examples?.length) as [string, any][]; // eslint-disable-line
  const picked = sources.find(([k]) => k === BY_SOURCE[c.concept]) || [...sources].sort((a, b) => b[1].n - a[1].n)[0];
  const [source, x] = picked, half = c.halves[source], example = x.examples[0];
  return (
    <section className="panel obs-tile" style={{ ["--reading-order" as string]: 3 } as React.CSSProperties}><h2>이 후보를 뒷받침하는 현장 근거</h2>
      <p>{note}</p>
      <h3>어떤 기록에서 확인됐나요?</h3><p>{source}에서 전반 6개월 {nf(half[0])}건, 후반 6개월 {nf(half[1])}건이 관측됐습니다.</p>
      {stages.length ? <ul>{stages.slice(0, 2).map((e, k) => <li key={k}><b>{e.publisher}</b> · {e.claim}</li>)}</ul> : <p>관측 사례 · {example.title?.trim() || example.actor}</p>}
      {!stages.length && <p>이 카드에는 실증·운영 단계를 확인한 별도 기록이 없습니다.</p>}
      <p className="next-note"><b>{c.next_evidence_needed ? "다음 확인 사항" : "후속 조사 질문 · 제안"}</b><br />{c.next_evidence_needed || QUESTIONS[c.concept]}</p>
    </section>
  );
}

/** 우리 추가: 원본 작업물(08_사례_기술발견)의 사례 근거와 검수표 에이전트 판정 */
const VERDICTS: [string, string][] = [["O", "사례와 맞는 근거"], ["△", "애매·원문 확인 필요"], ["X", "제외 (혼입·주제 무관)"]];
function CaseEvidencePanel({ cs }: { cs: CaseEvidence }) {
  return (
    <Tile title={`원본 사례 근거 · ${cs.case}`} className="case-evidence">
      <p>{cs.title} — 관련 문서 {nf(cs.docs_core)}건, 그중 핵심 표현 {nf(cs.docs_focus)}건. 원본 작업물(08_사례_기술발견)에서 옮겼습니다.</p>
      <div className="ob-scroll"><table className="t"><thead><tr><th>시점</th><th>출처</th><th>내용</th></tr></thead>
        <tbody>{cs.flow.map((f, k) => <tr key={k}><td>{f.when}</td><td>{f.source}</td><td>{f.content}</td></tr>)}</tbody></table></div>
      {cs.roles_change && <p><b>기술 역할 변화</b>　{cs.roles_change}</p>}
      {cs.interpretation && <p><b>해석</b>　{cs.interpretation}</p>}
      {cs.limits && <p className="next-note"><b>한계</b><br />{cs.limits}</p>}
      {VERDICTS.map(([v, label]) => {
        const list = cs.evidence.filter((e) => (e.verdict ?? "△") === v);
        if (!list.length) return null;
        return (
          <details key={v} className="case-docs">
            <summary><b className={"verdict v-" + (v === "O" ? "o" : v === "X" ? "x" : "m")}>{v}</b> {label} {list.length}건</summary>
            <ul>{list.map((e) => (
              <li key={e.url + e.date}><small>{e.date} · {e.source}</small> <SafeLink url={e.url} label={e.title || e.actor} /> <small>{e.actor}</small>
                {e.suspect && <b className="verdict v-x"> 혼입 의심</b>}
                {e.reason && <p className="verdict-why">판정 이유 · {e.reason}{e.human ? ` · 검수자 확정 ${e.human}` : ""}{e.memo ? ` · ${e.memo}` : ""}</p>}
                {e.snippet && <blockquote>{e.snippet.length > 220 ? e.snippet.slice(0, 220) + "…" : e.snippet}</blockquote>}</li>
            ))}</ul>
          </details>
        );
      })}
      <small>O·△·X는 근거가 이 사례와 맞는지에 대한 에이전트 판정입니다(검수표 1_사례근거). 검수표 규칙상 사람이 동의하면 검수자 칸을 비워 둡니다. 단계(언급·전망·실증) 판정은 아닙니다. 구조화는 로컬 LLM 결과이며 사람이 검수하지 않았습니다.</small>
    </Tile>
  );
}

function Shadow({ ctx }: { ctx: Ctx }) {
  usePageHead("섀도 AI", "왜 후보가 됐고, 근거는 어디까지 쌓였는가?");
  const pending = <p>후보별 관측 자료 미수록</p>;
  return (
    <>
      <Link to="/catalog">← 기술 후보 목록</Link>
      <div className="chip-line"><b>B · {ctx.A.pathLabels.B}</b></div>
      <div className="gates">{[...ctx.A.criteria, "공개 기준"].map((t) => <Tile key={t} title={t}><p>미평가</p></Tile>)}</div>
      <div className="shadow-detail-board"><Tile title="월별 관측량 변화">{pending}</Tile><Tile title="출처별 관측 · 최근 12개월">{pending}</Tile>
        <Tile title="출처 이동 타임라인">{pending}</Tile>
        <Tile title="PPSTE 맥락"><p>‘AI 에이전트 보안’ 카드(knowledge_cards_1y.json)에 shadow AI가 후속 표현으로 수록돼 있습니다. 제안서는 섀도 AI를 B 경로의 추가 예시로 제시합니다.</p></Tile>
        <Tile title="후속 표현의 출처"><p>KISTI 예측 현장추적표(D_KISTI예측_현장추적.csv)의 ‘적대적 공격을 방어하는 인공지능 보안기술’ 행에 shadow AI가 45건, 특이도 59.2배로 기록돼 있습니다. 이 값은 해당 예측의 후속 표현 집계입니다.</p><p className="next-note"><b>후속 조사 질문 · 제안</b><br />사용 기관이 직접 공개한 비승인 AI 사용 탐지·대응 기록이 있는가?</p></Tile>
        <Tile title={<AgentTitle />}><p>에이전트 판단 · 후속 표현 확인</p><p>분석자 상태 · 확정 대상 외 (추가 분석 사례)</p></Tile>
        <Tile title="단계 근거와 원문">{pending}</Tile><Tile title="출처 이동과 관측량">{pending}</Tile></div>
    </>
  );
}

/** 목업 issuerPanel: 분석자가 원문을 직접 확인한 기관만 공개 기준 1번에 센다 */
function IssuerPanel({ c }: { c: Card }) {
  const docs = issuerDocs(c), saved = S.verifiedLinks[c.concept] || [];
  const [sel, setSel] = useState<string[]>(saved);
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState("");
  const summary = useRef<HTMLElement>(null);
  useEffect(() => { if (msg.startsWith("이 기기에")) summary.current?.focus(); }, [msg]);
  const n = verifiedIssuers(c, sel).length;
  const status = msg || "서로 다른 기관명 " + n + "곳 · " + (n >= 3 ? "독립된 원문인지 확인 후 저장하세요." : "3곳 이상 확인해야 기준을 충족합니다.") + (n < sel.length ? " 같은 기관은 한 번만 집계합니다." : "");
  const toggle = (url: string, on: boolean) => { setMsg(""); setSel((x) => on ? [...x, url] : x.filter((u) => u !== url)); };
  const save = () => {
    const next = { ...S.verifiedLinks, [c.concept]: docs.filter((d) => sel.includes(d.url)).map((d) => d.url) };
    if (!saveLS(ISSUER_KEY, next)) { setMsg("브라우저 저장 설정을 확인하세요."); return; }
    setS({ verifiedLinks: next });
    setOpen(true); setMsg("이 기기에 저장했습니다. 확인 기관 " + verifiedIssuers(c, next[c.concept]).length + "곳");
  };
  return (
    <details className="issuer-review" open={open} onToggle={(e) => setOpen((e.target as HTMLDetailsElement).open)}>
      <summary ref={summary}>독립 주체 검토 · 확인 기관 {verifiedIssuers(c).length}곳</summary>
      <p>기업·기관 발표와 단계 근거 중 직접 확인한 원문을 선택하세요. 같은 발표를 인용한 자료와 같은 기관의 다른 표기는 한 번만 선택합니다. SNS 계정 수는 제외합니다.</p>
      {docs.length ? docs.map((d) => (
        <div key={d.url} className="issuer-row"><label><input type="checkbox" checked={sel.includes(d.url)} onChange={(e) => toggle(d.url, e.target.checked)} /> {d.name}</label> <SafeLink url={d.original} label={d.date || "원문"} /><small>{d.title || ""}</small></div>
      )) : <p>검토할 기관 원문이 없습니다.</p>}
      <p role="status">{status}</p><button className="sel" type="button" onClick={save}>확인 기록 저장</button>
    </details>
  );
}

function CandidateDetail({ ctx }: { ctx: Ctx }) {
  const s = useS(), A = ctx.A;
  const i = s.concept, b = ctx.briefs[i], c = b.card, a = assessment(A, b), snap = A.snapshots[c.concept];
  const security = c.concept === SECURITY, canConfirm = a.checks.every(Boolean) && !manualState(i).blocked, done = confirmed(ctx, i);
  usePageHead(c.concept, "왜 후보가 됐고, 근거는 어디까지 쌓였는가?");
  const [note, setNote] = useState("");
  const docSources = Object.entries(c.sources).filter(([, x]) => (x as any).actors != null) as [string, any][]; // eslint-disable-line
  const channelRows = [...docSources].sort((x, y) => (x[1].first || "9999").localeCompare(y[1].first || "9999"));
  const channels = docSources.filter(([, x]) => x.n > 0).sort((x, y) => y[1].n - x[1].n);
  const events: [string, string, string][] = security ? A.securityEvents
    : channels.filter(([, x]) => x.first).map(([name, x]) => [x.first, name, "출처별 최초 관측 · " + name] as [string, string, string]).sort((x, y) => String(x[0]).localeCompare(String(y[0])));
  const hints = security ? ["독립 도입 기관 사례 추가 확인 필요", "기존 평가에서 2종 이상", "샌드박스 해법 · 2026.03"]
    : [snap ? "기존 심사 기록" : `확인 기관 ${verifiedIssuers(c).length}곳 · 계정 수 제외`, `원장 출처 ${c.source_types_present}종`, a.stage];
  const approve = () => {
    if (!canConfirm) return;
    const next = { ...s.approved, [c.concept]: done ? false : reviewSig(ctx, i) };
    if (saveLS(REVIEW_KEY, next)) setS({ approved: next }); else setNote("브라우저에서 저장을 허용해야 확정을 기록할 수 있습니다.");
    saveDecision({ target: `card:${c.concept}`, kind: "publish", verdict: done ? "확정 취소" : "확정" });
  };
  const ppste: [string, string | undefined][] = [["목적", c.pst?.PURPOSE?.[0]], ["문제", c.pst?.PROBLEM?.[0]], ["해결·기술", [c.pst?.SOLUTION?.[0], c.concept].filter(Boolean).join(" · ")], ["기술 역할 변화", a.stage]];
  const cs = ctx.cases?.[c.concept];
  const order = (n: number) => ({ ["--reading-order" as string]: n }) as React.CSSProperties;
  const openRecords = () => { const d = document.getElementById("candidate-records") as HTMLDetailsElement | null; if (!d) return; d.open = true; d.querySelector("summary")?.focus(); d.scrollIntoView({ block: "start" }); };

  return (
    <>
      <Link to="/catalog">← 기술 후보 목록</Link>
      <div className="detail-heading"><h2>{c.concept}</h2><p>{a.stage} · {snap ? "기존 평가" : "저장 자료 기반 평가"}</p></div>
      <div className="chip-line">
        <span className="sr-only">탐지 경로</span>
        {a.paths.map((p) => <b key={p}>{p} · {A.pathLabels[p]}</b>)}
        <AtlasLinks i={i} omitDetail><button className="sel" id="open-primary" onClick={openRecords}>근거 원문 보기 ↓</button></AtlasLinks>
      </div>
      <div className="gates" id="public-criteria" tabIndex={-1}>
        {A.criteria.map((x, k) => <section key={x} className="panel"><b>{x}</b><p>{a.checks[k] ? "● 충족" : "○ 추가 확인"}</p><small>{hints[k]}</small></section>)}
        <section className="panel"><b>공개 기준</b><p>{a.checks.filter(Boolean).length} / {A.criteria.length} 충족</p></section>
      </div>
      {!snap && <IssuerPanel key={c.concept} c={c} />}
      <div className="candidate-detail-board">
        <div className="detail-stack">
          <section className="panel obs-tile" style={order(0)}><h2>월별 관측량 변화</h2><DetailMonthly key={c.concept} A={A} name={c.concept} /></section>
          <section className="panel obs-tile" style={order(2)}><h2>출처 이동 타임라인</h2>
            {security && <p>제안서 그림 4의 주요 사건</p>}
            <div className="timeline">{events.map(([d, n, t], k) => (
              <details key={k}><summary><b>{d}</b><br />{n}{security && <small>{A.securityEvents[k][2]}</small>}</summary><p>{t}</p></details>
            ))}</div></section>
          <section className="panel obs-tile" style={order(5)}><h2><AgentTitle /></h2>
            <p><b>저장된 판정</b> · {a.rec}</p><HumanSummary ctx={ctx} i={i} />
            <div className="detail-decision-actions">
              {!canConfirm && <button type="button" className="sel" id="show-public-criteria" onClick={() => { const el = document.getElementById("public-criteria"); el?.focus(); el?.scrollIntoView({ block: "center" }); }}>공개 기준 보기 ↑</button>}
              <button className="sel" id="atlas-approve" disabled={!canConfirm} onClick={approve}>{done && canConfirm ? "분석자 확정 취소" : "검토 완료 · 이 기기에 확정 기록"}</button>
            </div>
            <p id="save-note" role="status">{note}</p></section>
        </div>
        <div className="detail-stack">
          <section className="panel obs-tile" style={order(1)}><h2>출처별 관측 <small>최근 12개월</small></h2>
            {channels.length ? channels.map(([k, x]) => <div key={k} className="source-meter"><span>{k}</span><i><em style={{ width: `${100 * x.n / channels[0][1].n}%` }} /></i><b>{nf(x.n)}</b></div>) : <p>관측 기록 없음</p>}</section>
          {i === 12 ? (
            <section className="panel obs-tile" style={order(4)}><h2>PPSTE 맥락 · 저장 사례 A</h2><div className="context-flow">
              <div><b>목적</b><p>업무 자동화 에이전트의 안전한 운영</p></div><div><b>문제</b><p>외부 지시와 민감 정보 유출 위험</p></div>
              <div><b>해결·기술</b><p>실행 시점 보안과 샌드박스 기반 격리</p></div><div><b>기술 역할 변화</b><p>2025년 제안 6건 → 2026년 구현 16건</p></div></div></section>
          ) : (
            <section className="panel obs-tile" style={order(4)}><h2>PPSTE 맥락</h2><div className="context-flow">{ppste.map(([label, value]) => <div key={label}><b>{label}</b><p>{value || "구조화 기록 없음"}</p></div>)}</div></section>
          )}
          <FieldEvidence c={c} note={A.FIELD_NOTES[c.concept]} />
        </div>
      </div>
      <details id="candidate-records" className="panel field-sources"><summary>근거 원문·집계 기준·출처별 관측표 보기</summary>
        <p><b>집계 기준</b> · 2025.11.21~2026.11.20의 관측을 전·후반 6개월로 나눴습니다. 한 기관의 여러 기록이 포함될 수 있습니다.</p>
        <Tile title="단계 근거와 원문"><ul>
          {(c.stage_evidence || []).length ? <Proof c={c} /> : i === 12
            ? <li>저장 사례 A · 2026년 3월 커뮤니티에 샌드박스 해법이 등장했습니다. 2025년 제안 6건에서 2026년 구현 16건으로 기술 역할이 이동했습니다. <Link to="/ask/12">연결된 원문 인용 보기</Link></li>
            : <li>내장 원장에 등록된 단계 근거가 없습니다.</li>}
        </ul></Tile>
        {cs && <CaseEvidencePanel cs={cs} />}
        <Tile title="출처 이동과 관측량">
          <div className="ob-scroll"><table className="t"><thead><tr><th>최초 관측</th><th>출처</th><th>앞 6개월 → 뒤 6개월</th><th>예시 문서</th></tr></thead>
            <tbody>{channelRows.map(([name, x]) => (
              <tr key={name}><td>{x.first || "관측 없음"}</td><td>{name}</td><td>{(c.halves[name] || []).join(" → ")}</td><td>{x.examples?.[0] ? <><small>{x.examples[0].date} · {x.examples[0].actor}</small><br /><SafeLink url={x.examples[0].url} label={x.examples[0].title || name} /></> : "—"}</td></tr>
            ))}</tbody></table></div>
        </Tile>
        <p><Link to={`/review/${i}`}>이 후보의 근거 검토 기록 →</Link></p>
      </details>
    </>
  );
}

export default function Detail({ ctx }: { ctx: Ctx }) {
  const { i } = useParams();
  return i === "shadow" ? <Shadow ctx={ctx} /> : <CandidateDetail ctx={ctx} />;
}
