// 조사 에이전트 · 서버 실행 패널. 서버 함수(api/agent.ts)를 실제로 불러 후보 하나를 조사한다.
// 서버에 닿지 못하면 이유를 보여 주고, 화면 위쪽의 기록된 절차 재생으로 진행하도록 안내한다.
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { reviewRows, type Ctx } from "./core";
import { SafeLink } from "./parts";

type Step = { name: string; detail: string };
type Hit = { title: string; url: string; publisher: string; date: string; stage: string; related: boolean };
type Result = { status: string; candidate: string; query?: string; tries?: number; maxTries?: number; steps?: Step[]; hits?: Hit[]; stored?: string; error?: string };
type Health = { ok: boolean; search: boolean; store: "db" | "memory"; maxTries: number };
type Action = { candidate: string; tool: string; query: string; result: string; reason: string; created_at: string };

const API = "/api/agent";
async function call<T>(op: string, body?: unknown): Promise<T> {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 20000);
  try {
    const r = await fetch(`${API}?op=${op}`, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: ctl.signal } : { signal: ctl.signal });
    if (!(r.headers.get("content-type") || "").includes("json")) throw new Error("서버 함수가 없는 환경입니다");
    return await r.json() as T;
  } finally { clearTimeout(t); }
}
const STATUS: Record<string, [string, string]> = {
  review: ["ok", "근거 후보 발견 · 사람 검토 대기"], searched: ["warn", "이번 검색에서 못 찾음"], handoff: ["bad", "사람에게 넘김"],
  no_key: ["gap", "검색 키 없음"], limit: ["gap", "오늘 검색 한도 초과"], error: ["bad", "실행 오류"],
};
const time = (s: string) => new Date(s).toLocaleString("ko-KR", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });

/** fixed: 화면에서 이미 고른 후보 (탐지 근거 점검 #/candidates/번호). 없으면 후보 선택 상자를 보여 준다 */
export default function LiveAgent({ ctx, fixed }: { ctx: Ctx; fixed?: string }) {
  const order = useMemo(() => reviewRows(ctx).map((r) => r.c.concept), [ctx]);
  const [picked, setConcept] = useState(order[0]);
  const concept = fixed ?? picked;
  useEffect(() => { setRes(null); setShown(0); }, [fixed]);
  const [health, setHealth] = useState<Health | null | "down">(null);
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<Result | null>(null);
  const [shown, setShown] = useState(0);
  const [log, setLog] = useState<Action[]>([]);
  const refreshLog = () => call<{ actions: Action[] }>("actions").then((a) => setLog(a.actions)).catch(() => {});
  useEffect(() => { call<Health>("health").then(setHealth).catch(() => setHealth("down")); refreshLog(); }, []);
  // 서버가 돌려준 단계 기록을 순서대로 펼친다 (실행 결과 그대로, 꾸며 낸 단계 없음)
  useEffect(() => { if (!res?.steps || shown >= res.steps.length) return; const t = setTimeout(() => setShown((n) => n + 1), 450); return () => clearTimeout(t); }, [res, shown]);

  const run = async () => {
    setBusy(true); setRes(null); setShown(0);
    try { setRes(await call<Result>("investigate", { concept })); refreshLog(); }
    catch (e) { setRes({ status: "error", candidate: concept, error: e instanceof Error && e.name !== "AbortError" ? e.message : "서버 응답이 20초 안에 오지 않았습니다" }); }
    setBusy(false);
  };
  const done = res?.steps ? shown >= res.steps.length : !!res;
  const [cls, label] = res ? STATUS[res.status] ?? ["plain", res.status] : ["plain", ""];

  return (
    <section className="panel live-agent" aria-labelledby="live-agent-h" style={{ margin: "16px 0" }}>
      <div className="panel-h"><h3 id="live-agent-h"><span className="tf" aria-hidden="true">🛰️</span>조사 에이전트 · 서버 실행</h3>
        <span className="hint">{health === null ? "서버 확인 중…" : health === "down" ? "서버 함수 연결 안 됨" : `서버 연결됨 · 검색 ${health.search ? "가능" : "키 없음"} · 기록 ${health.store === "db" ? "DB 저장" : "임시(서버 메모리)"}`}</span></div>
      <div className="panel-b">
        <p className="small muted">위의 판정은 저장된 자료로 계산한 것이고, 여기서는 <b>서버에서 에이전트가 실제로 실행</b>돼요. 공개 기준에서 빠진 근거를 고르고, 네이버 뉴스를 검색해 결과를 분류한 뒤 다음 행동을 정해요. 찾은 기사는 <b>근거 후보</b>일 뿐이고, 사람이 확인하기 전에는 단계를 올리지 않아요. 같은 후보는 하루 {health && health !== "down" ? health.maxTries : 3}회까지만 검색해요.</p>
        <div className="toolbar" style={{ padding: "10px 0", gap: 8 }}>
          {fixed ? <b>{fixed}</b> : <label>조사할 후보 <select className="sel" value={concept} onChange={(e) => setConcept(e.target.value)} aria-label="조사할 후보">{order.map((c) => <option key={c}>{c}</option>)}</select></label>}
          <button className="btn primary" onClick={run} disabled={busy || health === "down"}>{busy ? "서버에서 조사 중…" : "에이전트 실행"}</button>
          {res && done && <span className={"st " + cls}>{label}</span>}
          {res?.tries != null && <span className="small muted">오늘 {res.tries} / {res.maxTries}회</span>}
        </div>
        {health === "down" && <p className="small">이 주소에서는 서버 함수가 동작하지 않아요(로컬 미리보기 등). 배포 주소에서 실행하거나, 위의 기록된 절차 재생으로 진행하세요.</p>}
        {res?.error && <p className="small" role="alert">{res.error}</p>}
        {res?.steps && <ol className="live-steps" aria-live="polite">{res.steps.slice(0, shown).map((s, i) => <li key={i}><b>{s.name}</b> · {s.detail}</li>)}</ol>}
        {done && res?.status === "no_key" && <p className="small">네이버 검색 키가 서버(Vercel 환경변수)에 아직 없어요. 키를 넣으면 같은 버튼으로 실제 검색이 이어져요.</p>}
        {done && !!res?.hits?.length && <div className="tbl-wrap"><table className="t"><caption className="small muted" style={{ textAlign: "left", padding: "6px 0" }}>검색 결과 — 관련 기사 먼저, 근거 후보(사람 확인 전)</caption>
          <thead><tr><th>관련</th><th>기사</th><th>발행처</th><th>날짜</th><th>단계 단서</th></tr></thead>
          <tbody>{res.hits.map((h, i) => <tr key={i} style={h.related ? undefined : { opacity: .55 }}><td>{h.related ? "●" : "○"}</td><td><SafeLink url={h.url} label={h.title} /></td><td>{h.publisher}</td><td>{h.date}</td><td>{h.stage}</td></tr>)}</tbody></table></div>}
        {done && res && res.candidate && <p className="small"><Link to={`/detail/${ctx.briefs.findIndex((b) => b.card.concept === res.candidate)}`}>{res.candidate} 후보 상세에서 지금 근거와 비교 →</Link></p>}
        <details style={{ marginTop: 10 }}><summary>에이전트 행동 기록 {log.length}건 {health && health !== "down" && health.store === "memory" ? "(임시 기록 · 서버가 다시 시작되면 사라짐)" : ""}</summary>
          {log.length ? <div className="tbl-wrap"><table className="t"><thead><tr><th>시각</th><th>후보</th><th>행동</th><th>검색어</th><th>결과</th></tr></thead>
            <tbody>{log.map((a, i) => <tr key={i}><td>{time(a.created_at)}</td><td>{a.candidate}</td><td>{a.tool === "search" ? "검색" : a.tool === "handoff" ? "사람에게 넘김" : a.tool}</td><td>{a.query}</td><td>{a.result}</td></tr>)}</tbody></table></div>
            : <p className="small muted">아직 기록이 없어요.</p>}</details>
      </div>
    </section>
  );
}
