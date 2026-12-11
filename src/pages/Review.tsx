import { useEffect, useMemo, useState } from "react";
import type { AtlasData } from "../lib/types";
import { latestByTarget, loadDecisions, saveDecision, type Decision } from "../lib/data";
import { Badge, Panel } from "../components/ui";

const AI_TONE: Record<string, string> = { O: "ok", "△": "warn", X: "plain" };
const AI_NAME: Record<string, string> = { O: "채택 제안", "△": "검토 필요", X: "제외 제안" };

/** 근거 심사대: 에이전트가 1차로 거른 근거를 사람이 확정 */
export default function Review({ d }: { d: AtlasData }) {
  const rows = d.pack.reviews;
  const groups = ["전체", ...Array.from(new Set(rows.map((r) => r[0])))];
  const [g, setG] = useState("전체");
  const [ai, setAi] = useState("전체");
  const [decs, setDecs] = useState<Record<string, Decision>>({});
  const [msg, setMsg] = useState("");
  useEffect(() => { loadDecisions().then((x) => setDecs(latestByTarget(x))); }, []);

  const shown = useMemo(() => rows.map((r, i) => ({ r, id: `review:${i}` }))
    .filter(({ r }) => (g === "전체" || r[0] === g) && (ai === "전체" || r[2] === ai)), [rows, g, ai]);
  const done = rows.filter((_, i) => decs[`review:${i}`]).length;

  const decide = async (id: string, verdict: string) => {
    const where = await saveDecision({ target: id, kind: "evidence", verdict });
    setDecs((x) => ({ ...x, [id]: { target: id, kind: "evidence", verdict } }));
    setMsg(where === "supabase" ? "DB에 기록했습니다." : "이 브라우저에만 저장했습니다 (분석자 로그인 시 DB 기록).");
  };

  return (
    <Panel title={`검토 대상 ${rows.length}건 · 사람 확정 ${done}건`} sub="원문은 바꾸지 않고, 판정만 버전으로 쌓습니다."
      right={<div className="filters">
        <select value={g} onChange={(e) => setG(e.target.value)}>{groups.map((x) => <option key={x}>{x}</option>)}</select>
        <select value={ai} onChange={(e) => setAi(e.target.value)}><option>전체</option>{Object.keys(AI_NAME).map((k) => <option key={k} value={k}>{AI_NAME[k]}</option>)}</select>
      </div>}>
      {msg && <p className="note">{msg}</p>}
      <table className="tbl review"><thead><tr><th>구분</th><th>문서·표현</th><th>에이전트 판정</th><th>사람 판정</th></tr></thead>
        <tbody>{shown.map(({ r, id }) => (
          <tr key={id}>
            <td><Badge tone="plain">{r[0]}</Badge></td>
            <td><b>{r[5] ? <a href={r[5]} target="_blank" rel="noreferrer">{r[1]}</a> : r[1]}</b><br /><small>{r[4].trim().slice(0, 140)}</small></td>
            <td><Badge tone={AI_TONE[r[2]]}>{AI_NAME[r[2]] ?? r[2]}</Badge><br /><small>{r[3]}</small></td>
            <td className="act">{["채택", "보류", "제외"].map((v) => (
              <button key={v} className={"btn sm" + (decs[id]?.verdict === v ? " primary" : "")} onClick={() => decide(id, v)}>{v}</button>
            ))}</td>
          </tr>
        ))}</tbody></table>
    </Panel>
  );
}
