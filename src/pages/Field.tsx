import { useState } from "react";
import type { AtlasData } from "../lib/types";
import { Badge, Panel } from "../components/ui";

const OUTCOME_TONE: Record<string, string> = { moved: "info", renamed: "teal", continued: "ok", bridge: "info", noreact: "plain", gap: "gap" };

/** 사례 D: 기관이 예측한 기술의 이후 추적 */
export default function Field({ d }: { d: AtlasData }) {
  const { mock, pack } = d;
  const [pid, setPid] = useState(mock.PREDICTIONS[0].id);
  const p = mock.PREDICTIONS.find((x) => x.id === pid)!;
  const claims = mock.CLAIMS.filter((c) => c.pid === pid);
  const evs = mock.EVIDENCE.filter((e) => e.pid === pid);
  const seeds = pack.kisti.seeds;

  return (
    <>
      <div className="split">
        <Panel title="기관 예측 기술" className="list-panel">
          <ul className="pick">{mock.PREDICTIONS.map((x) => (
            <li key={x.id}><button className={x.id === pid ? "on" : ""} onClick={() => setPid(x.id)}>
              <b>{x.short}</b><small>{x.date.slice(0, 7)} · {x.field}</small><Badge tone={OUTCOME_TONE[x.outcome]}>{x.outcomeName}</Badge>
            </button></li>
          ))}</ul>
        </Panel>
        <div>
          <Panel title={p.name} sub={`${p.report} · ${p.date}`}>
            <div className="stats">
              <div className="stat"><span>기업 문서 월평균 (발표 전 → 후)</span><b>{p.pre} → {p.post}</b></div>
              <div className="stat"><span>결과</span><b>{p.outcomeName}</b></div>
            </div>
            <div className="grid-2">
              <div><h4>그때의 표현</h4><div className="tags">{p.termsThen.map((t) => <Badge key={t} tone="plain">{t}</Badge>)}</div></div>
              <div><h4>지금 현장의 표현</h4><div className="tags">{p.termsNow.map((t) => (
                <Badge key={t.t} tone={mock.RELATION[t.rel]?.cls}>{t.t} · {mock.RELATION[t.rel]?.name}</Badge>
              ))}</div></div>
            </div>
            {p.changeNote && <p className="note">🔄 {p.changedAt}: {p.changeNote}</p>}
          </Panel>
          {claims.map((c) => (
            <Panel key={c.id} title={`주장: ${c.text}`} sub={`담당 ${c.owner}`}>
              <ol className="timeline">{c.history.map((h, i) => (
                <li key={i}><time>{h.d}</time><Badge tone={h.who === "ai" ? "info" : "ok"}>{h.who === "ai" ? "에이전트" : "분석자"}</Badge><span>{h.t}</span></li>
              ))}</ol>
            </Panel>
          ))}
          <Panel title={`근거 ${evs.length}건`}>
            <table className="tbl"><thead><tr><th>날짜</th><th>출처</th><th>주체</th><th>내용</th><th>방향</th><th>단계</th></tr></thead>
              <tbody>{evs.map((e) => (
                <tr key={e.id}><td>{e.date}</td><td>{mock.SOURCES.find((s) => s.key === e.src)?.short}</td>
                  <td>{e.entity}{e.indep && <Badge tone="ok">독립</Badge>}</td><td><b>{e.title}</b><br /><small>“{e.quote}”</small></td>
                  <td>{e.stance === "support" ? <Badge tone="ok">지지</Badge> : <Badge tone="warn">반대</Badge>}</td><td>{mock.STAGES[e.stage]}</td></tr>
              ))}</tbody></table>
          </Panel>
        </div>
      </div>
      <Panel title="실제 수집 자료로 본 KISTI 예측 기술" sub={pack.kisti.method}>
        <table className="tbl"><thead><tr><th>발표</th><th>예측 기술</th><th>기업 문서 월평균 (전→후)</th><th>주체</th><th>그다음 표현</th></tr></thead>
          <tbody>{seeds.map((s, i) => (
            <tr key={i}><td>{s.kisti_date}<br /><small>{s.kisti_report}</small></td><td>{s.kisti_technology}</td>
              <td>{s.corp_monthly_rate_before} → {s.corp_monthly_rate_after}</td><td>{s.actors}</td>
              <td><small>{String(s.next_terms ?? "").split("|").slice(0, 3).join(" · ") || "—"}</small></td></tr>
          ))}</tbody></table>
        <p className="note">한계: {pack.kisti.limits}</p>
      </Panel>
    </>
  );
}
