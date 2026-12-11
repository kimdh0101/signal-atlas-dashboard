import { useEffect, useState } from "react";
import { loadAtlas } from "../lib/data";
import { makeBriefs, type AtlasExtra, type Ctx } from "./core";
import { S } from "./store";

let cache: Promise<Ctx> | null = null;
export function loadCtx(): Promise<Ctx> {
  if (!cache) cache = Promise.all([
    loadAtlas(),
    fetch(`${import.meta.env.BASE_URL}data/atlas.json`).then((r) => r.json() as Promise<AtlasExtra>),
  ]).then(([d, A]) => {
    const briefs = makeBriefs(d.pack, d.cand, A);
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
