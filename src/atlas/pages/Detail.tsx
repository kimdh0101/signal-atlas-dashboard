// 후보 상세 (목업 detail + candidateLayout + detailCharts + fieldEvidence + shadowDetail)
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { assessment, nf, type Ctx } from "../core";
import { DetailMonthly, SafeLink, Tile } from "../parts";
import { REVIEW_KEY, saveLS, setS, useS } from "../store";
import { usePageHead } from "../Shell";
import { labelFor } from "./Overview";
import type { Card, CaseEvidence } from "../../lib/types";
import { saveDecision } from "../../lib/data";

const SECURITY = "AI 에이전트 보안";

export function AtlasLinks({ i, omitDetail = false, children }: { i: number; omitDetail?: boolean; children?: React.ReactNode }) {
  return (
    <div className="atlas-links">
      {!omitDetail && <Link to={`/detail/${i}`}>후보 상세</Link>}
      <Link to={`/candidates/${i}`}>탐지 근거</Link><Link to={`/network/${i}`}>PST 네트워크</Link><Link to={`/ask/${i}`}>이 후보에 물어보기</Link>
      {children}
    </div>
  );
}

export const Proof = ({ c }: { c: Card }) => <>{(c.stage_evidence || []).map((e, k) => (
  <li key={k}><b>{e.action}</b> · {e.stage}<p>{e.claim}</p><SafeLink url={e.url} label={e.publisher + " · " + e.date} />
    {e.added ? <small> · 분석자 확인{e.checked_by ? ` (${String(e.checked_by)})` : ""}</small> : null}</li>
))}</>;

const BY_SOURCE: Record<string, string> = {
  "그린수소": "인물 발언", "AI 에이전트 보안": "채용공고", "피지컬 AI": "KISTI 발표",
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

function FieldEvidence({ c, i }: { c: Card; i: number }) {
  const sources = Object.entries(c.sources).filter(([k, s]) => c.halves[k] && (s as any).examples?.length) as [string, any][]; // eslint-disable-line
  const picked = sources.find(([k]) => k === BY_SOURCE[c.concept]) || [...sources].sort((a, b) => b[1].n - a[1].n)[0];
  const e = (c.stage_evidence || [])[0];
  return (
    <Tile title="이 후보를 뒷받침하는 현장 근거">
      {picked && (() => { const [source, s] = picked, ex = s.examples[0], half = c.halves[source]; return <>
        <p><b>{source}</b> · 전반 6개월 {nf(half[0])}건 → 후반 6개월 {nf(half[1])}건</p>
        <p>원장에 연결된 예시 · {ex.date} · <SafeLink url={ex.url} label={ex.title || ex.actor} /></p></>; })()}
      {e ? <><p><b>{e.action}</b> · {e.claim}</p><p><SafeLink url={e.url} label={e.publisher + " · " + e.date} /></p></>
        : <p>원장 카드에 등록된 단계 근거가 없습니다. 실증·운영 단계는 추가 확인이 필요합니다.</p>}
      <p className="next-note"><b>{c.next_evidence_needed ? "다음 확인 사항" : "후속 조사 질문 · 제안"}</b><br />{c.next_evidence_needed || QUESTIONS[c.concept]}</p>
      <Link to={`/review/${i}`}>이 후보의 근거 검토 기록 →</Link>
    </Tile>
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
      <Link to="/overview">← 후보 현황</Link>
      <div className="chip-line"><b>B · {ctx.A.pathLabels.B}</b><b>판정 · 후속 표현 확인</b></div>
      <div className="gates">{[...ctx.A.criteria, "공개 기준"].map((t) => <Tile key={t} title={t}><p>미평가</p></Tile>)}</div>
      <div className="analysis-grid"><Tile title="월별 관측량 변화">{pending}</Tile><Tile title="출처별 관측 · 최근 12개월">{pending}</Tile></div>
      <Tile title="출처 이동 타임라인">{pending}</Tile>
      <div className="analysis-grid bottom-analysis">
        <Tile title="PPSTE 맥락"><p>‘AI 에이전트 보안’ 카드(knowledge_cards_1y.json)에 shadow AI가 후속 표현으로 수록돼 있습니다. 제안서는 섀도 AI를 B 경로의 추가 예시로 제시합니다.</p></Tile>
        <Tile title="후속 표현의 출처"><p>KISTI 예측 현장추적표(D_KISTI예측_현장추적.csv)의 ‘적대적 공격을 방어하는 인공지능 보안기술’ 행에 shadow AI가 45건, 특이도 59.2배로 기록돼 있습니다. 이 값은 해당 예측의 후속 표현 집계입니다.</p><p className="next-note"><b>후속 조사 질문 · 제안</b><br />사용 기관이 직접 공개한 비승인 AI 사용 탐지·대응 기록이 있는가?</p></Tile>
      </div>
      <Tile title="에이전트 판단과 분석자 확정"><p>제안서 추가 예시로, 독립된 관측 자료를 수집한 뒤 공개 기준을 평가할 수 있습니다.</p></Tile>
      <Tile title="단계 근거와 원문">{pending}</Tile><Tile title="출처 이동과 관측량">{pending}</Tile>
    </>
  );
}

function CandidateDetail({ ctx }: { ctx: Ctx }) {
  const s = useS(), A = ctx.A;
  const i = s.concept, b = ctx.briefs[i], c = b.card, a = assessment(A, b), snap = A.snapshots[c.concept];
  const security = c.concept === SECURITY, canConfirm = a.checks.every(Boolean);
  usePageHead(c.concept, "왜 후보가 됐고, 근거는 어디까지 쌓였는가?");
  const [note, setNote] = useState("");
  const docSources = Object.entries(c.sources).filter(([, x]) => (x as any).actors != null) as [string, any][]; // eslint-disable-line
  const channelRows = [...docSources].sort((x, y) => (x[1].first || "9999").localeCompare(y[1].first || "9999"));
  const channels = docSources.filter(([, x]) => x.n > 0).sort((x, y) => y[1].n - x[1].n);
  const events: [string, string, string][] = security ? A.securityEvents
    : channels.filter(([, x]) => x.first).map(([name, x]) => [x.first, name, "출처별 최초 관측 · " + name] as [string, string, string]).sort((x, y) => String(x[0]).localeCompare(String(y[0])));
  const hints = security ? ["언급 주체 12곳 · 독립 도입 기관 1곳", "기업·SNS·개발자 등 7종", "샌드박스 해법 · 2026.03", "세 기준 중 두 항목 충족 · 공개 보류"]
    : [`관측 주체 하한 ${b.actors}곳`, `원장 출처 ${c.source_types_present}종`, a.stage, a.rec];
  const meters: [string, number][] = security ? [["SNS", 134], ["기업 발표", 96], ["개발자", 58], ["오픈소스", 21], ["채용공고", 17], ["인물 발언", 9], ["기관 발표", 7]]
    : channels.map(([n, x]) => [n, x.n]);
  const approve = () => {
    if (!canConfirm) return;
    const next = { ...s.approved, [c.concept]: !s.approved[c.concept] };
    if (saveLS(REVIEW_KEY, next)) setS({ approved: next }); else setNote("브라우저에서 저장을 허용해야 확정을 기록할 수 있습니다.");
    saveDecision({ target: `card:${c.concept}`, kind: "publish", verdict: next[c.concept] ? "확정" : "확정 취소" });
  };
  const ppste: [string, string | undefined][] = i === 12 ? [] : [["목적", c.pst?.PURPOSE?.[0]], ["문제", c.pst?.PROBLEM?.[0]], ["해결·기술", [c.pst?.SOLUTION?.[0], c.concept].filter(Boolean).join(" · ")], ["기술 역할 변화", a.stage]];
  const cs = ctx.cases?.[c.concept];

  return (
    <>
      <Link to="/overview">← 후보 현황</Link>
      <div className="detail-heading"><h2>{c.concept}</h2><p>{a.stage} · {snap ? "제안서 그림 4 판정" : "내장 원장 판정"}</p></div>
      <div className="chip-line">
        <span className="sr-only">탐지 경로</span>
        {a.paths.map((p) => <b key={p}>{p} · {A.pathLabels[p]}</b>)}<b>판정 · {a.rec}</b>
        <AtlasLinks i={i} omitDetail>
          <button className="sel" id="open-primary" onClick={() => { const el = document.getElementById("stage-evidence"); if (!el) return; el.tabIndex = -1; el.focus(); el.scrollIntoView({ block: "start" }); }}>근거 원문 보기 ↓</button>
        </AtlasLinks>
      </div>
      <div className="gates">
        {A.criteria.map((x, k) => <section key={x} className="panel"><b>{x}</b><p>{a.checks[k] ? "● 충족" : "○ 추가 확인"}</p><small>{hints[k]}</small></section>)}
        <section className="panel"><b>공개 기준 {a.checks.filter(Boolean).length}/3</b><p>{labelFor(ctx, b, s.approved)}</p><small>{hints[3]}</small></section>
      </div>
      <div className="analysis-grid">
        <section className="panel obs-tile"><h2>월별 관측량 변화</h2><DetailMonthly key={c.concept} A={A} name={c.concept} /></section>
        <section className="panel obs-tile"><h2>출처별 관측 <small>최근 12개월</small></h2>
          {meters.length ? meters.map(([k, n]) => <div key={k} className="source-meter"><span>{k}</span><i><em style={{ width: `${100 * n / meters[0][1]}%` }} /></i><b>{nf(n)}</b></div>) : <p>관측 기록 없음</p>}
          {security && <small>제안서 그림 4의 출처별 관측 건수</small>}
        </section>
      </div>
      <Tile title="출처 이동 타임라인">
        <p>{security ? "제안서 그림 4의 주요 사건" : "내장 원장의 출처별 최초 관측"} · 시점을 선택하면 근거를 펼칩니다.</p>
        <div className="timeline">{events.map(([d, n, t], k) => (
          <details key={k}><summary><b>{d}</b><br />{n}{security && <small>{A.securityEvents[k][2]}</small>}</summary><p>{t}</p></details>
        ))}</div>
      </Tile>
      <div className="analysis-grid bottom-analysis">
        {i === 12 ? (
          <Tile title="PPSTE 맥락 · 제안서 사례 A"><div className="context-flow">
            <div><b>목적</b><p>업무 자동화 에이전트의 안전한 운영</p></div><div><b>문제</b><p>외부 지시와 민감 정보 유출 위험</p></div>
            <div><b>해결·기술</b><p>실행 시점 보안과 샌드박스 기반 격리</p></div><div><b>기술 역할 변화</b><p>2025년 제안 6건 → 2026년 구현 16건</p></div></div></Tile>
        ) : (
          <Tile title="PPSTE 맥락"><div className="context-flow">{ppste.map(([label, value]) => <div key={label}><b>{label}</b><p>{value || "구조화 기록 없음"}</p></div>)}</div></Tile>
        )}
        <FieldEvidence c={c} i={i} />
      </div>
      <Tile title="에이전트 판단과 분석자 확정">
        <p>{a.why}</p>
        <p>{snap ? "그림 4의 독립성·출처·실증 심사 결과입니다. 아래 원장의 단일 출처 주체 수는 참고용 집계입니다." : "독립 주체는 단일 출처에서 관측된 주체 수의 최댓값을 하한으로 계산합니다."} 최근 원장 기준 주체 하한 {b.actors}곳 · 출처 {c.source_types_present}종.</p>
        <button className="sel" id="atlas-approve" disabled={!canConfirm} onClick={approve}>{s.approved[c.concept] && canConfirm ? "분석자 확정 취소" : "검토 완료 · 이 기기에 확정 기록"}</button>
        <p id="save-note" role="status">{note}</p>
      </Tile>
      <Tile title="단계 근거와 원문" id="stage-evidence"><ul>
          {(c.stage_evidence || []).length ? <Proof c={c} /> : i === 12
            ? <li>제안서 사례 A · 2026년 3월 커뮤니티에 샌드박스 해법이 등장했습니다. 2025년 제안 6건에서 2026년 구현 16건으로 기술 역할이 이동했습니다. <Link to="/ask/12">연결된 원문 인용 보기</Link></li>
            : <li>내장 원장에 등록된 단계 근거가 없습니다.</li>}
        </ul></Tile>
      {cs && <CaseEvidencePanel cs={cs} />}
      <Tile title="출처 이동과 관측량">
        <div className="ob-scroll"><table className="t"><thead><tr><th>최초 관측</th><th>출처</th><th>앞 6개월 → 뒤 6개월</th><th>예시 문서</th></tr></thead>
          <tbody>{channelRows.map(([name, x]) => (
            <tr key={name}><td>{x.first || "관측 없음"}</td><td>{name}</td><td>{(c.halves[name] || []).join(" → ")}</td><td>{x.examples?.[0] ? <SafeLink url={x.examples[0].url} label={x.examples[0].actor} /> : "—"}</td></tr>
          ))}</tbody></table></div>
      </Tile>
    </>
  );
}

export default function Detail({ ctx }: { ctx: Ctx }) {
  const { i } = useParams();
  return i === "shadow" ? <Shadow ctx={ctx} /> : <CandidateDetail ctx={ctx} />;
}
