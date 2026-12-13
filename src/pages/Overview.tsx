import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { docSources, type AtlasData } from "../lib/types";
import { publicGate } from "../lib/expression";
import { reviewRows } from "../atlas/core";
import { useCtx } from "../atlas/useCtx";
import { useGate } from "../atlas/useGate";
import { Badge, Panel, Stat, fmt } from "../components/ui";
import { Sparkline } from "../components/charts";

/** [그림 4](가) 후보 현황: 34개 후보 카드 */
export default function Overview({ d, viewer = false }: { d: AtlasData; viewer?: boolean }) {
  const { pack } = d;
  const [domain, setDomain] = useState("전체");
  const [onlyPass, setOnlyPass] = useState(false);
  // 데스크톱 '기술 후보 목록'과 같은 추천순 (목업 revRows). 계산 전에는 원래 순서로 둔다.
  const ctx = useCtx(), gate = useGate();
  const rank = useMemo(() => new Map(ctx ? reviewRows(ctx).map((r, k) => [r.c.concept, k] as const) : []), [ctx]);
  const rows = useMemo(() => pack.cards.map((c, idx) => {
    const g = publicGate(c, gate(c));
    const halves = Object.values(c.halves);
    const before = halves.reduce((a, h) => a + h[0], 0), after = halves.reduce((a, h) => a + h[1], 0);
    const years = docSources(c).flatMap(([, s]) => Object.entries(s.by_year ?? {}));
    const byYear: Record<string, number> = {};
    years.forEach(([y, n]) => { byYear[y] = (byYear[y] ?? 0) + n; });
    const series = Object.keys(byYear).sort().map((y) => byYear[y]);
    return { c, idx, g, before, after, series };
  }).sort((x, y) => (rank.get(x.c.concept) ?? x.idx) - (rank.get(y.c.concept) ?? y.idx)), [pack.cards, rank, gate]);
  const domains = ["전체", ...Array.from(new Set(pack.cards.map((c) => c.domain)))];
  const shown = rows.filter((r) => (domain === "전체" || r.c.domain === domain) && (!onlyPass || r.g.pass));
  const passN = rows.filter((r) => r.g.pass).length;

  return (
    <>
      {!viewer && <div className="stats">
        <Stat label="관측 기록" value={fmt(pack.full)} note={`최근 12개월 ${fmt(pack.observations)}건`} />
        <Stat label="후보" value={`${pack.concepts}개`} note="국가전략기술 10대 분야" />
        <Stat label="자동 공개 기준 통과" value={`${passN}개`} note="분석자 확정 전에는 미리보기" />
        <Stat label="출처 유형" value={`${Object.keys(pack.coverage).length}종`} note="기업·기관·커뮤니티·SNS·채용 등" />
      </div>}
      <Panel title={viewer ? `기술 후보 ${pack.concepts}개` : "후보 목록"} sub={viewer ? "카드를 누르면 근거와 단계가 열려요." : "카드를 누르면 탐지 경로·공개 기준·출처별 관측·PPSTE 맥락이 열립니다."}
        right={<div className="filters">
          <select value={domain} onChange={(e) => setDomain(e.target.value)}>{domains.map((x) => <option key={x}>{x}</option>)}</select>
          {!viewer && <label className="chk"><input type="checkbox" checked={onlyPass} onChange={(e) => setOnlyPass(e.target.checked)} /> 공개 기준 통과만</label>}
        </div>}>
        <div className="card-grid">
          {shown.map(({ c, idx, g, before, after, series }) => (
            <Link to={viewer ? `/m/c/${idx}` : `/overview/${idx}`} className="cand-card" key={c.concept}>
              <div className="cc-top"><small>{c.domain}</small>{c.origin === "오늘 사례" && <Badge tone="info">오늘 사례</Badge>}</div>
              <h3>{c.concept}</h3>
              <div className="cc-mid">
                <div><small>전반기 → 후반기</small><b>{fmt(before)} → {fmt(after)}</b></div>
                <Sparkline values={series} w={90} h={28} />
              </div>
              <div className="cc-tags">
                <Badge tone={g.pass ? "ok" : "warn"}>{g.pass ? "공개 기준 충족" : "기준 미달"}</Badge>
                <Badge>표현 상한: {g.cap.word}</Badge>
                <Badge tone="plain">출처 {c.source_types_present}종 · {g.fixed === undefined ? `확인 기관 ${g.issuers}곳` : "기존 심사 기록"}</Badge>
              </div>
              <p className="cc-next">다음 확인: {c.next_evidence_needed || "—"}</p>
            </Link>
          ))}
        </div>
      </Panel>
    </>
  );
}
