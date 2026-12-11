import { useEffect, useState } from "react";
import { loadAtlas, loadDecisions } from "../lib/data";
import { makeBriefs, type AtlasExtra, type Ctx } from "./core";
import { S, setS } from "./store";

let cache: Promise<Ctx> | null = null;
export function loadCtx(): Promise<Ctx> {
  if (!cache) cache = Promise.all([
    loadAtlas(),
    fetch(`${import.meta.env.BASE_URL}data/atlas.json`).then((r) => r.json() as Promise<AtlasExtra>),
  ]).then(([d, A]) => {
    const briefs = makeBriefs(d.pack, d.cand, A);
    // 우리 추가: Supabase에 쌓인 분석자 결정(근거 판정·확정)을 이 기기 기록 위에 덮는다
    loadDecisions().then((ds) => {
      const decisions = { ...S.decisions }, approved = { ...S.approved };
      ds.forEach((x) => {
        if (x.kind === "evidence" && x.target.startsWith("review:")) decisions[x.target.slice(7)] = x.verdict;
        if (x.kind === "publish" && x.target.startsWith("card:")) approved[x.target.slice(5)] = x.verdict === "확정";
      });
      setS({ decisions, approved });
    }).catch(() => { /* 기록을 못 읽어도 화면은 이 기기 기록으로 동작 */ });
    if (S.concept < 0) S.concept = d.pack.cards.findIndex((c) => c.concept === "AI 에이전트 보안");
    return { pack: d.pack, flow: d.cand, mock: d.mock, A, briefs, cases: d.cases, pstDoc: `${import.meta.env.BASE_URL}pst-network.html`, source: d.source };
  });
  return cache;
}
export function useCtx(): Ctx | null {
  const [c, setC] = useState<Ctx | null>(null);
  useEffect(() => { loadCtx().then(setC); }, []);
  return c;
}
