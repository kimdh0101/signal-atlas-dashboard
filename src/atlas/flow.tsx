// 탐지 절차 공용 조각 (목업 flowLink · flowContent · agentRobot · flowHistory)
import { useState, type ReactNode } from "react";
import { isUrl, type Any, type Ctx } from "./core";
import { saveDecision } from "../lib/data";

export const FLOW_HISTORY_KEY = "hj-candidate-review-v1";
export interface FlowRecord { term: string; choice: string; reason: string; date: string }
export const flowHistory: FlowRecord[] = (() => {
  try { const v = JSON.parse(localStorage.getItem(FLOW_HISTORY_KEY) || "[]"); return Array.isArray(v) ? v : []; } catch { return []; }
})();

export const FlowLink = ({ url, label }: { url?: string; label?: ReactNode }) =>
  isUrl(url) ? <a href={url} target="_blank" rel="noopener noreferrer">{label || "원문"} ↗</a> : <>{label}</>;

/** 목업 agentRobot(): 상태별 애니메이션은 CSS(data-state)가 맡는다 */
export function AgentRobot({ mode = "idle", foundAt }: { mode?: string; foundAt?: number }) {
  const now = Math.round(performance.now());
  const style = { "--robot-time": `-${now}ms`, "--reaction-time": `-${Math.max(0, Math.round(now - (foundAt ?? now)))}ms` } as React.CSSProperties;
  return (
    <svg className="agent-robot" data-state={mode} viewBox="0 0 80 80" fill="none" aria-hidden="true" focusable="false" style={style}>
      <rect x="34" y="5" width="12" height="21" rx="6" fill="#1e6ef4" />
      <rect x="3" y="31" width="19" height="21" rx="6" fill="#2f81f9" /><rect x="58" y="31" width="19" height="21" rx="6" fill="#2f81f9" />
      <rect x="11" y="13" width="58" height="58" rx="12" fill="#93c9ff" />
      <g className="robot-eyes"><ellipse className="robot-eye" cx="30" cy="37" rx="4.4" ry="4.5" fill="#080808" /><ellipse className="robot-eye" cx="50" cy="37" rx="4.4" ry="4.5" fill="#080808" /></g>
      <path className="robot-brow left" d="M25 27 Q30 25 35 27" stroke="#273c59" strokeWidth="2.3" strokeLinecap="round" /><path className="robot-brow right" d="M45 27 Q50 25 55 27" stroke="#273c59" strokeWidth="2.3" strokeLinecap="round" />
      <rect className="robot-mouth" x="30" y="51" width="20" height="6" rx="3" fill="white" />
    </svg>
  );
}

const CATEGORY: Record<string, string> = { PROBLEM: "문제", PURPOSE: "목적", SOLUTION: "해결책", TECHNOLOGY: "기술" };
const Lead = ({ t }: { t: string }) => <p className="flow-lead">{t}</p>;
const Side = ({ label, text }: { label: string; text: ReactNode }) => <div className="flow-note"><h4>{label}</h4><p>{text}</p></div>;
const Entries = ({ arr }: { arr: Any[] }) => <>{arr.map((e, k) => (
  <article className="flow-record" key={k}><b>{e.action || e.actor || e.src || "기록"}</b><p>{e.claim || e.quote || e.title || ""}</p>
    <FlowLink url={e.url} label={[e.publisher || e.actor || "", e.date].filter(Boolean).join(" · ") || "원문"} /></article>
))}</>;

/** 분석자 판단 저장 (목업 #flowSave) */
function FlowVerdict({ c, onSaved }: { c: Any; onSaved?: () => void }) {
  const [choice, setChoice] = useState<string>(c.rec);
  const [reason, setReason] = useState("");
  const [msg, setMsg] = useState("");
  const [, bump] = useState(0);
  const save = () => {
    if (choice !== c.rec && !reason.trim()) { setMsg("변경한 이유를 입력하세요."); document.getElementById("flowReason")?.focus(); return; }
    const record = { term: c.term, choice, reason: reason.trim() || c.why, date: new Date().toLocaleString("ko-KR") };
    try {
      localStorage.setItem(FLOW_HISTORY_KEY, JSON.stringify([...flowHistory, record]));
      flowHistory.push(record); setReason(""); setMsg("이 브라우저에 저장했습니다."); bump((n) => n + 1); onSaved?.();
      saveDecision({ target: `flow:${c.term}`, kind: "flow", verdict: choice, note: record.reason }).then((w) => { if (w === "supabase") setMsg("이 브라우저와 DB에 저장했습니다."); });
    } catch { setMsg("브라우저 저장소를 사용할 수 없습니다."); }
  };
  const mine = flowHistory.filter((h) => h.term === c.term).slice(-5).reverse();
  return <>
    <div className="flow-verdict">
      <label>분석자 판단 <select className="sel" id="flowDecision" value={choice} onChange={(e) => setChoice(e.target.value)}>
        {["유지", "근거 강화", "보류"].map((k) => <option key={k}>{k}</option>)}</select></label>
      <label>판단 이유 <input id="flowReason" className="search" placeholder="제안과 다른 판단이면 이유를 입력하세요" value={reason} onChange={(e) => setReason(e.target.value)} /></label>
      <button id="flowSave" className="btn primary" type="button" onClick={save}>검토 기록 저장</button><small id="flowMsg" role="status">{msg}</small>
    </div>
    <h4>분석자 검토 이력</h4>
    {mine.length ? mine.map((h, k) => <Side key={k} label={h.date + " · " + h.choice} text={h.reason} />) : <p>저장된 검토가 없습니다.</p>}
  </>;
}

/** 목업 flowContent(c,i): 후보 한 건의 8단계 기록 중 i번째 */
export function FlowContent({ ctx, c, i }: { ctx: Ctx; c: Any; i: number }) {
  const flow = ctx.flow as Any;
  const samples: Any[] = c.samples || c.obs.flatMap((o: Any) => o.examples.map((e: Any) => ({ ...e, src: o.src })));
  if (i === 0) return <><Lead t="어떤 범위에서 이 표현을 관측했나?" /><Side label="관측 범위" text={c.period + " · " + c.files} /><Entries arr={samples.slice(0, 3)} /></>;
  if (i === 1) return <><Lead t="비슷한 문서와 표현을 찾는 단계입니다." />
    <Side label="문서의 주제 군집" text={flow.model + " · 작업물에 기록된 문서 분석용 모델"} />
    <Side label="용어의 기술성 검토" text={flow.small + " · 짧은 표현을 기술 용어와 비교하는 경량 모델"} />
    <Side label="해석 범위" text="시연은 저장된 분석 결과를 재생합니다. 이 후보의 개별 유사도 점수는 제공되지 않아 점수로 판정하지 않습니다." /></>;
  if (i === 2) return <><Lead t={c.term + " 표현을 후보 검토 단위로 선택했습니다."} /><Side label="선별 자료" text={c.files} />
    {c.grade.length ? <Side label={"기술성 검수표 · " + c.grade[2]} text={c.grade[3]} />
      : <Side label="자료에서의 역할" text={c.post ? "과거 시점 가속도·기술성 관문을 통과한 표현입니다." : "최근 1년 다출처 개념 카드에 포함된 개념입니다. 카드 등재만으로 약신호가 확정되지는 않습니다."} />}
    <Entries arr={(c.samples || []).slice(0, 1)} /></>;
  if (i === 3) return <><Lead t="원문에서 구조화한 항목과 인용 근거를 대조합니다." />
    {c.items.length ? c.items.map((r: Any, k: number) => (
      <article className="flow-record" key={k}><small>{CATEGORY[r.category] || r.category} · {r.chunk_id}</small><h4>{r.normalized_term}</h4>
        <blockquote>{r.evidence_quote || "인용 미제공"}</blockquote><FlowLink url={r.url} label={r.published_date || "원문"} /></article>))
      : <Side label="연결된 항목 없음" text="제공된 PPSTE 표본에서 표현이 정확히 일치하는 항목을 찾지 못했습니다. 추출되지 않은 범주는 비워 둡니다." />}</>;
  if (i === 4) return <><Lead t="개념 사이의 관계와 실제 사건을 따로 확인합니다." />
    {c.edges.length ? c.edges.map((r: Any, k: number) => <Side key={k} label={r.source_term + " → " + r.target_term} text={(r.status === "EXPLICIT" ? "명시 관계" : "추론 관계") + " · " + r.evidence_quote} />)
      : <Side label="PST 관계" text="표현이 정확히 일치하는 방향 관계가 없습니다. 공동 언급을 방향 관계로 세지 않습니다." />}
    {c.evidence.length ? <Entries arr={c.evidence} /> : <Side label="사건 정리" text="이 후보에 연결된 단계별 사건 기록이 없습니다. 동일 사건인지 확인되지 않은 문서를 독립 사건으로 합산하지 않습니다." />}</>;
  if (i === 5) return <><Lead t="어느 출처에서 언제 관측이 쌓였나?" />
    {c.obs.length ? <>
      <div className="flow-table"><table className="t"><thead><tr><th>출처</th><th>전반 6개월</th><th>후반 6개월</th><th>누적 3건 도달 월</th></tr></thead>
        <tbody>{c.obs.map((o: Any, k: number) => <tr key={k}><td>{o.src}</td><td>{o.halves?.[0] ?? "미제공"}</td><td>{o.halves?.[1] ?? "미제공"}</td><td>{o.month || "기록 없음"}</td></tr>)}</tbody></table></div>
      <details><summary>출처별 실제 수집 구간</summary>{c.obs.map((o: Any, k: number) => <p key={k}>{o.src}　{flow.coverage[o.src]?.first} ~ {flow.coverage[o.src]?.last}</p>)}</details>
      <p>도달 월은 첫 등장일과 다릅니다. 월별 원시 건수가 없는 구간은 0건으로 채우지 않았습니다.</p></>
      : <>{c.metrics.map((x: Any, k: number) => <Side key={k} label={x[0]} text={x[1]} />)}<p>이 후보에는 기업 장기 지표만 연결돼 있습니다. 타 출처의 월별 건수는 미제공입니다.</p></>}</>;
  if (i === 6) return <><Lead t="세 경로 중 하나라도 근거가 있으면 후보에 올립니다." />
    {["A", "B", "C"].map((k, j) => (
      <div key={k} className={"flow-route" + (c.paths[k] ? " met" : "")}><b>{k} · {["가속도", "새로운·희소 맥락", "사건·출처 변화"][j]}</b><span>{c.paths[k] ? "후보 진입" : "판정 자료 부족"}</span>
        <p>{c.paths[k] || "이 사례의 제공 자료만으로 이 경로를 판정하지 않았습니다."}</p></div>))}</>;
  const counter = c.grade && c.grade[2] === "X" ? c.grade[3] : "연결 자료에서 명시적인 반대 근거는 확인되지 않았습니다. 반증이 없다는 보장은 아닙니다.";
  return <><Lead t={"에이전트 제안 · " + c.rec} /><Side label="판단 이유" text={c.why} />
    <Side label="지지 근거" text={c.evidence.length ? c.evidence.map((e: Any) => e.publisher + " · " + e.claim).join(" / ") : Object.values(c.paths).join(" ")} />
    <Side label="반대 근거·기술성 검토" text={counter} /><Side label="불확실성 · 다음에 확인할 근거" text={c.gap} />
    {c.post && <Side label="사후 검증 · 후보 진입과 별도" text={c.post + " · 같은 분할의 가속도×기술성 관문 상위 200개 적중률 " + Math.round(flow.p200 * 1000) / 10 + "%. 개별 후보의 확률이 아닙니다."} />}
    <details><summary>제안 기준 보기</summary><p>이번 시연은 제공 자료로 설명 가능한 7개 사례를 검토합니다. 패스키는 운영 실적이 있는 복수 발행 기록으로 추적 유지, 기술성 검수 X인 일반 표현은 보류, 관측 변화에 비해 현장 근거가 부족한 사례는 근거 강화를 제안합니다. 제안은 사례별로 준비한 판단이며 분석자가 변경할 수 있습니다.</p></details>
    <FlowVerdict key={c.term} c={c} /></>;
}
