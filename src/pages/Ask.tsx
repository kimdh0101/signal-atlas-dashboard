import { useEffect, useRef, useState } from "react";
import type { AtlasData } from "../lib/types";
import { AUDIENCES, type Audience } from "../lib/expression";
import { ruleAnswer, type Answer } from "../lib/answer";
import { Badge, Panel } from "../components/ui";

const EXAMPLES = ["AI 에이전트 보안은 지금 어디까지 왔나요?", "휴머노이드 로봇과 관련된 전공은?", "소형모듈원자로 제도 검토가 필요한가요?"];

/** [그림 5] 물어보기 — 전달 에이전트 */
export default function Ask({ d, viewer = false }: { d: AtlasData; viewer?: boolean }) {
  const [aud, setAud] = useState<Audience | null>(null);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [log, setLog] = useState<{ q: string; a: Answer }[]>([]);

  const ask = async (question: string) => {
    if (!question.trim() || busy) return;
    setBusy(true);
    let a: Answer;
    // 관람 모드(QR 접속)는 서버를 거치지 않고 브라우저에서 같은 규칙으로 답한다
    if (viewer) {
      a = ruleAnswer(d.pack.cards, question, aud);
      setLog((l) => [...l, { q: question, a }]); setQ(""); setBusy(false);
      return;
    }
    try {
      const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 8000);
      const r = await fetch("/agent/ask", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question, audience: aud }), signal: ctl.signal });
      clearTimeout(t);
      if (!r.ok) throw new Error(String(r.status));
      a = await r.json();
    } catch {
      a = ruleAnswer(d.pack.cards, question, aud); // 서버가 없으면 같은 규칙으로 브라우저에서 답한다
    }
    setLog((l) => [...l, { q: question, a }]); setQ(""); setBusy(false);
  };

  const last = log[log.length - 1]?.a;
  const lastTurn = useRef<HTMLDivElement>(null);
  // 새 답변이 생기면 그 질문 위치로 스크롤 (휴대폰에서 답이 화면 밖에 생기는 문제)
  useEffect(() => { if (log.length) lastTurn.current?.scrollIntoView({ behavior: "smooth", block: "start" }); }, [log.length]);
  return (
    <div className="split wide">
      <Panel title={viewer ? "시그널 아틀라스에게 물어보기" : "대화"} right={<div className="seg">
        <button className={aud === null ? "on" : ""} onClick={() => setAud(null)}>자동 판별</button>
        {AUDIENCES.map((x) => <button key={x.key} className={aud === x.key ? "on" : ""} onClick={() => setAud(x.key)} title={x.asks}>{x.emoji} {x.label}</button>)}
      </div>}>
        <div className="chat">
          {!log.length && <div className="empty"><p>기술에 대해 물어보세요. 근거가 도달한 단계보다 강한 표현은 쓰지 않습니다.</p>
            <div className="tags">{EXAMPLES.map((e) => <button key={e} className="chip" onClick={() => ask(e)}>{e}</button>)}</div></div>}
          {log.map(({ q, a }, i) => (
            <div key={i} className="turn" ref={i === log.length - 1 ? lastTurn : undefined} style={{ scrollMarginTop: 80 }}>
              <div className="bubble me">{q}</div>
              <div className="bubble bot">
                <div className="meta">
                  <Badge tone="info">{AUDIENCES.find((x) => x.key === a.audience)?.label}{a.audienceGuessed ? " (자동)" : ""}</Badge>
                  <Badge>표현 상한: {a.cap}</Badge>
                  {a.preview && <Badge tone="warn">분석자 확정 전 미리보기</Badge>}
                  {a.mode === "offline" && <Badge tone="plain">{viewer ? "규칙 기반 답변" : "오프라인 예시 답변"}</Badge>}
                </div>
                {a.text.map((t, j) => <p key={j}>{t}</p>)}
                {!!a.citations.length && <ol className="cites">{a.citations.map((c, j) => <li key={j}><time>{c.date}</time> <a href={c.url} target="_blank" rel="noreferrer">{c.label}</a></li>)}</ol>}
                <div className="tags">{a.next.map((n) => <button key={n} className="chip" onClick={() => ask(n)}>{n}</button>)}</div>
              </div>
            </div>
          ))}
        </div>
        <form className="ask-box" onSubmit={(e) => { e.preventDefault(); ask(q); }}>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="예: 전고체 전지는 지금 어느 단계인가요?" />
          <button className="btn primary" disabled={busy}>{busy ? "…" : "보내기"}</button>
        </form>
      </Panel>
      {(!viewer || !!last?.links.length) && <Panel title="PST 연결로 본 답의 출처" sub="답에 쓴 해결책·기술이 핵심 문제와 어떻게 이어지는지">
        {last?.links.length ? <ul className="links">{last.links.map((l, i) => (
          <li key={i}><span className="from">{l.from}</span><small>{l.kind}</small><span className="to">{l.to}</span></li>
        ))}</ul> : <p className="note">답변이 나오면 인용한 노드의 연결이 여기 표시됩니다.</p>}
      </Panel>}
    </div>
  );
}
