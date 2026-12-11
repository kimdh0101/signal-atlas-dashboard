import { useState } from "react";
import type { AtlasData } from "../lib/types";
import { Badge, Panel, pct } from "../components/ui";
import { Sparkline } from "../components/charts";

const PATHS = [
  { key: "A", name: "가속도", desc: "최근 3개월 언급률이 이전 6개월 평균의 2배 이상" },
  { key: "B", name: "새로운·희소 맥락", desc: "함께 나온 적 없는 문제와 해결이 한 문서에서 처음 짝지어짐" },
  { key: "C", name: "사건·출처 변화", desc: "그 기술을 다루는 기업·기관이 새로 2곳 이상 늘어남" },
];

/** 경로 A: 최근 3개월 평균 / 이전 6개월 평균 */
export function acceleration(series: number[]) {
  const n = series.length;
  const recent = series.slice(n - 3).reduce((a, b) => a + b, 0) / 3;
  const prev = series.slice(n - 9, n - 3).reduce((a, b) => a + b, 0) / 6;
  return prev === 0 ? (recent > 0 ? Infinity : 0) : recent / prev;
}

export default function Candidates({ d }: { d: AtlasData }) {
  const { mock, cand, pack } = d;
  const [open, setOpen] = useState(0);
  const bt = pack.back["12"];
  const prec = bt.precision as Record<string, Record<string, number>>;

  return (
    <>
      <div className="grid-3">{PATHS.map((p) => (
        <Panel key={p.key} title={<><Badge tone="info">경로 {p.key}</Badge> {p.name}</>}><p>{p.desc}</p></Panel>
      ))}</div>
      <p className="note">세 경로는 서로 다른 종류의 신호를 잡습니다. 모두 충족하도록 요구하면 문서가 적은 초기 신호를 놓치므로, 하나만 충족해도 후보로 올립니다.</p>

      <Panel title="후보 표현과 월별 추이" sub={`${mock.MONTHS[0]} – ${mock.MONTHS[mock.MONTHS.length - 1]} · 가속도 = 최근 3개월 ÷ 이전 6개월`}>
        <table className="tbl"><thead><tr><th>표현</th><th>추이</th><th>가속도</th><th>서로 다른 주체</th><th>기술 용어 판별</th><th>탐지 경로</th></tr></thead>
          <tbody>{mock.CANDIDATES.map((k) => {
            const a = acceleration(k.series);
            return (
              <tr key={k.id}><td><b>{k.ko}</b> <small>{k.term}</small></td><td><Sparkline values={k.series} /></td>
                <td>{a === Infinity ? "신규" : `${a.toFixed(2)}배`}</td><td>{k.entities}곳</td>
                <td>{k.tech ? <Badge tone="ok">기술 용어</Badge> : <Badge tone="warn">일반 표현</Badge>}</td>
                <td>{k.tech && a >= 2 ? <Badge tone="info">A</Badge> : "—"}{k.tech && k.entities >= 2 ? <Badge tone="info">C</Badge> : ""}</td></tr>
            );
          })}</tbody></table>
      </Panel>

      <Panel title="오늘 탐지된 사례" sub="출처별로 누적 3건에 도달한 시점이 다른 표현">
        <div className="accordion">{cand.cases.map((c, i) => (
          <div key={c.term} className={"acc" + (open === i ? " open" : "")}>
            <button onClick={() => setOpen(open === i ? -1 : i)}><b>{c.term}</b> {Object.keys(c.paths).map((p) => <Badge key={p} tone="info">경로 {p}</Badge>)}</button>
            {open === i && <div className="acc-body">
              {Object.entries(c.paths).map(([p, t]) => <p key={p}><b>경로 {p}</b> {t}</p>)}
              <table className="tbl"><thead><tr><th>출처</th><th>건수</th><th>전반→후반</th><th>3건 도달</th><th>예시</th></tr></thead>
                <tbody>{c.obs.map((o) => (
                  <tr key={o.src}><td>{o.src}</td><td>{o.n}</td><td>{o.halves[0]} → {o.halves[1]}</td><td>{o.month}</td>
                    <td>{o.examples[0] && <a href={o.examples[0].url} target="_blank" rel="noreferrer">{o.examples[0].title.trim().slice(0, 60)}</a>}</td></tr>
                ))}</tbody></table>
            </div>}
          </div>
        ))}</div>
      </Panel>

      <Panel title="과거 시점 시험" sub={`${bt.cutoff} · 이후 실제로 여러 기업에서 커진 표현 ${bt.took_off_terms}개 · 무작위 기저율 ${pct(bt.base_rate, 2)}`}>
        <table className="tbl"><thead><tr><th>고르는 방식</th><th>상위 50개 적중</th><th>상위 200개 적중</th><th>기저율 대비 (200개)</th></tr></thead>
          <tbody>{Object.entries(prec).map(([k, v]) => (
            <tr key={k} className={k === "가속도×기술성 관문" ? "hl" : ""}><td>{k}</td><td>{pct(v["P@50"])}</td><td>{pct(v["P@200"])}</td><td>{v["lift@200"].toFixed(1)}배</td></tr>
          ))}</tbody></table>
        <p className="note">발표 수치 기준: 상위 50개 중 {pct(prec["가속도×기술성 관문"]["P@50"], 0)}(기저율의 약 {Math.round(prec["가속도×기술성 관문"]["P@50"] / bt.base_rate)}배), 상위 200개 중 {pct(cand.p200)}(약 {Math.round(prec["가속도×기술성 관문"]["lift@200"])}배). 둘 다 같은 시험에서 나온 값입니다.</p>
      </Panel>
    </>
  );
}
