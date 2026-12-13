// "서버 파이프라인 최근 실행" 한 줄과 실행 기록 (public/data/pipeline.json, 없으면 아무것도 안 보임)
import { useEffect, useState } from "react";
import { nf } from "./core";

type Run = { ranAt: string; ms: number; fresh: number; changes: { concept: string }[]; sources: { id: string; fresh: number; errorCount: number }[] };
const NAMES: Record<string, string> = { hn: "Hacker News", github: "GitHub 저장소", wiki: "위키 조회수" };
const day = (iso: string) => new Date(iso).toLocaleDateString("ko-KR");

export default function PipelineLine() {
  const [runs, setRuns] = useState<Run[]>([]);
  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}data/pipeline.json`).then((r) => r.json()).then((d) => setRuns(d.runs ?? [])).catch(() => {});
  }, []);
  if (!runs.length) return null;
  return (
    <details className="rvfine">
      <summary>서버 파이프라인 최근 실행: {day(runs[0].ranAt)} · 최근 7일{runs[0].sources.filter((s) => s.id !== "wiki").map((s) => ` · ${s.id === "github" ? "새 저장소(GitHub)" : "새 글(Hacker News)"} ${nf(s.fresh)}${s.id === "github" ? "개" : "건"}`)}</summary>
      {runs.map((r) => <div key={r.ranAt}>{day(r.ranAt)} · {Math.round(r.ms / 1000)}초 · {r.sources.map((s) => NAMES[s.id] + (s.id === "wiki" ? "" : " " + nf(s.fresh) + "건") + (s.errorCount ? ` (실패 ${s.errorCount})` : "")).join(" · ")}
        {" · 판정 변화 " + (r.changes.length ? r.changes.map((c) => c.concept).join(", ") : "없음")}</div>)}
    </details>
  );
}
