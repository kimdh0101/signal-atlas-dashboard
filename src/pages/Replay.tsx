import { useState } from "react";
import type { AtlasData } from "../lib/types";
import { Badge, Panel } from "../components/ui";
import { MonthBars } from "../components/charts";

/** 시점 재생실: 그 시점에 알 수 있던 자료만으로 판단을 다시 본다 */
export default function Replay({ d }: { d: AtlasData }) {
  const { mock } = d;
  const ids = Object.keys(mock.REPLAY_EVIDENCE).filter((id) => mock.CANDIDATES.some((c) => c.id === id));
  const [id, setId] = useState(ids[0]);
  const [cut, setCut] = useState(mock.MONTHS.length - 1);
  const k = mock.CANDIDATES.find((c) => c.id === id)!;
  const month = mock.MONTHS[cut];
  const evs = mock.REPLAY_EVIDENCE[id] ?? [];
  const verdicts = mock.VERDICT_LOG[id] ?? [];
  const known = evs.filter((e) => e.d.slice(0, 7) <= month);
  const vNow = verdicts.filter((v) => v.d <= month);
  const srcSince = (key: string) => mock.SOURCES.find((s) => s.key === key)?.since ?? "";

  return (
    <>
      <Panel title="재생할 후보" right={<div className="seg">{ids.map((x) => {
        const c = mock.CANDIDATES.find((y) => y.id === x)!;
        return <button key={x} className={x === id ? "on" : ""} onClick={() => setId(x)}>{c.ko}</button>;
      })}</div>}>
        <div className="replay-ctl">
          <label>기준 시점 <b>{month}</b></label>
          <input type="range" min={0} max={mock.MONTHS.length - 1} value={cut} onChange={(e) => setCut(Number(e.target.value))} />
        </div>
        <MonthBars values={k.series} cut={cut} />
        <div className="axis"><span>{mock.MONTHS[0]}</span><span>{mock.MONTHS[mock.MONTHS.length - 1]}</span></div>
      </Panel>
      <div className="grid-2">
        <Panel title={`그 시점에 알 수 있던 근거 ${known.length}건`} sub="회색 줄은 아직 일어나지 않은 일입니다.">
          <ol className="timeline">{evs.map((e, i) => {
            const future = e.d.slice(0, 7) > month;
            return (
              <li key={i} className={future ? "future" : ""}><time>{e.d}</time>
                <Badge tone="plain">{mock.SOURCES.find((s) => s.key === e.src)?.short}</Badge><span>{e.who}: {e.t}</span>
                {!future && srcSince(e.src) > "2021-11" && e.d.slice(0, 7) >= srcSince(e.src) && <small>이 출처는 {srcSince(e.src)}부터 수집</small>}
              </li>
            );
          })}</ol>
        </Panel>
        <Panel title="판단 기록" sub="그 시점의 판정과 이유">
          {vNow.length ? <ol className="timeline">{vNow.map((v, i) => (
            <li key={i}><time>{v.d}</time><Badge tone={i === vNow.length - 1 ? "info" : "plain"}>{v.v}</Badge><span>{v.why}</span></li>
          ))}</ol> : <p className="note">이 시점에는 아직 후보로 올라오지 않았습니다.</p>}
        </Panel>
      </div>
    </>
  );
}
