import { useEffect, useState } from "react";
import type { AtlasData, Task } from "../lib/types";
import { Badge, Panel } from "../components/ui";

interface Action { at: string; candidate: string; tool: string; query: string; result: string; reason: string }
const ST: Record<string, [string, string]> = { todo: ["대기", "plain"], doing: ["조사 중", "info"], done: ["완료", "ok"], handoff: ["사람에게 넘김", "warn"], stopped: ["중단", "gap"] };

/** 다음 조사 작업대: 조사 에이전트의 추가 검색(후보당 최대 3회)과 행동 기록 */
export default function Tasks({ d }: { d: AtlasData }) {
  const [sel, setSel] = useState<Task>(d.mock.TASKS[0]);
  const [actions, setActions] = useState<Action[] | null>(null);
  useEffect(() => {
    fetch("/agent/actions?limit=50").then((r) => (r.ok ? r.json() : Promise.reject())).then((x) => setActions(x.actions)).catch(() => setActions(null));
  }, []);

  return (
    <>
      <div className="split">
        <Panel title="작업 목록" className="list-panel">
          <ul className="pick">{d.mock.TASKS.map((t) => (
            <li key={t.id}><button className={t.id === sel.id ? "on" : ""} onClick={() => setSel(t)}>
              <b>{t.title}</b><small>조사 {t.queries.length}/{t.maxTries}회</small>
              <Badge tone={ST[t.status]?.[1]}>{ST[t.status]?.[0] ?? t.status}</Badge>{t.pri === "hi" && <Badge tone="warn">우선</Badge>}
            </button></li>
          ))}</ul>
        </Panel>
        <div>
          <Panel title={sel.title} sub={sel.why}>
            <dl className="kv">
              <dt>가진 근거</dt><dd>{sel.have}</dd>
              <dt>빠진 근거</dt><dd>{sel.missing}</dd>
              <dt>고른 도구·행동</dt><dd>{sel.action}</dd>
              <dt>멈추는 조건</dt><dd>{sel.stop}</dd>
            </dl>
            <div className="tries">{Array.from({ length: sel.maxTries }).map((_, i) => <span key={i} className={i < sel.queries.length ? "used" : ""} />)}<small>추가 검색은 후보당 {sel.maxTries}회까지 (DB에서도 막음)</small></div>
          </Panel>
          <Panel title="검색 기록">
            <table className="tbl"><thead><tr><th>#</th><th>검색어</th><th>대상</th><th>훑은 문서</th><th>찾음</th><th>메모</th></tr></thead>
              <tbody>{sel.queries.map((q, i) => (
                <tr key={i}><td>{i + 1}</td><td><code>{q.q}</code></td><td>{q.src}</td><td>{q.scanned}</td>
                  <td>{q.hit ? <Badge tone="ok">{q.hit}</Badge> : "0"}</td><td>{q.note}</td></tr>
              ))}</tbody></table>
          </Panel>
        </div>
      </div>
      <Panel title="에이전트 서버 행동 기록" sub="에이전트 서버(/agent/actions)가 남긴 최근 행동과 이유">
        {actions === null ? <p className="note">에이전트 서버가 꺼져 있어 위의 예시 작업만 보여 줍니다. <code>agent-server</code>를 실행하면 실제 기록이 표시됩니다.</p>
          : !actions.length ? <p className="note">아직 기록이 없습니다. 서버에서 <code>POST /agent/investigate</code>를 실행해 보세요.</p>
          : <table className="tbl"><thead><tr><th>시각</th><th>후보</th><th>도구</th><th>검색어</th><th>결과</th><th>이유</th></tr></thead>
            <tbody>{actions.map((a, i) => <tr key={i}><td>{a.at.slice(0, 16).replace("T", " ")}</td><td>{a.candidate}</td><td>{a.tool}</td><td><code>{a.query}</code></td><td>{a.result}</td><td>{a.reason}</td></tr>)}</tbody></table>}
      </Panel>
    </>
  );
}
