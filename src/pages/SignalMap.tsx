import { useState } from "react";
import type { AtlasData, SrcKey } from "../lib/types";
import { Badge, Panel } from "../components/ui";

const METRICS = [["count", "관측 수", 0], ["indep", "독립 주체 수", 1], ["delta", "최근 변화", 3]] as const;

/** 분야 × 출처 히트맵 + 개념 연결(EGO) */
export default function SignalMap({ d }: { d: AtlasData }) {
  const { mock } = d;
  const [metric, setMetric] = useState(0);
  const [sel, setSel] = useState(mock.CONCEPTS[0].id);
  const idx = METRICS[metric][2];
  const max = Math.max(1, ...mock.CONCEPTS.flatMap((c) => Object.values(c.d).map((v) => v?.[idx] ?? 0)));
  const concept = mock.CONCEPTS.find((c) => c.id === sel)!;
  const ego = mock.EGO[sel] ?? [];
  const flag = (f: string) => { const i = mock.FLAG_INFO[f]; return typeof i === "string" ? { name: i, cls: "" } : (i as { name: string; cls?: string }); };

  return (
    <div className="split wide">
      <Panel title="개념 × 출처" sub="칸이 짙을수록 값이 큽니다. 빗금은 그 출처의 수집 시작 전 기간이 포함된 칸입니다."
        right={<div className="seg">{METRICS.map((m, i) => <button key={m[0]} className={i === metric ? "on" : ""} onClick={() => setMetric(i)}>{m[1]}</button>)}</div>}>
        <div className="heat-wrap"><table className="heat">
          <thead><tr><th>개념</th>{mock.SOURCES.map((s) => <th key={s.key} title={`수집 시작 ${s.since}`}>{s.emoji}<br />{s.short}</th>)}</tr></thead>
          <tbody>{mock.FIELDS.map((f) => {
            const cs = mock.CONCEPTS.filter((c) => c.field === f);
            return cs.length ? [
              <tr key={f} className="field-row"><td colSpan={mock.SOURCES.length + 1}>{f}</td></tr>,
              ...cs.map((c) => (
                <tr key={c.id} className={c.id === sel ? "on" : ""} onClick={() => setSel(c.id)}>
                  <td>{c.name}</td>
                  {mock.SOURCES.map((s) => {
                    const v = c.d[s.key as SrcKey]?.[idx];
                    return <td key={s.key} className={"cell" + (v == null ? " gap" : s.since > "2021-11" ? " partial" : "")}
                      style={{ background: v == null ? undefined : `rgba(22,35,64,${0.08 + 0.85 * (Math.abs(v) / max)})`, color: v != null && Math.abs(v) / max > 0.5 ? "#fff" : undefined }}>{v ?? "·"}</td>;
                  })}
                </tr>
              )),
            ] : null;
          })}</tbody>
        </table></div>
      </Panel>
      <Panel title={concept.name} sub={concept.field}>
        <div className="tags">{concept.flags.map((f) => <Badge key={f} tone={flag(f).cls}>{flag(f).name}</Badge>)}</div>
        <h4>연결</h4>
        {ego.length ? <ul className="ego">{ego.map((e) => (
          <li key={e.to} className={e.type}><b>{e.to}</b> <Badge tone={e.type === "evidence" ? "ok" : e.type === "embed" ? "warn" : "plain"}>{e.rel}</Badge><p>{e.q}</p></li>
        ))}</ul> : <p className="note">이 개념은 아직 연결 카드가 없습니다.</p>}
        <p className="note">실선 = 원문에 적힌 관계, 점선 = 같은 문서 공동 출현, 임베딩 유사는 사람 승인 전까지 묶지 않습니다.</p>
      </Panel>
    </div>
  );
}
