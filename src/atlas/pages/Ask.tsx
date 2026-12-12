// 물어보기 (목업 ask + pstPreview) · PST 네트워크 (목업 network)
import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { type Any, type Ctx } from "../core";
import { CHAT_FOLLOW, chatReply, classifyChat, esc } from "../chat";
import { Choices, SafeLink } from "../parts";
import { S, setS, useS } from "../store";
import { AtlasLinks } from "./Detail";

const AUDIENCE = ["학생", "시민", "정책 담당자"];

/** 목업 selector() + bindPick(): 후보를 바꾸면 같은 화면의 다른 번호로 이동 */
export function Selector({ ctx }: { ctx: Ctx }) {
  const s = useS(), nav = useNavigate(), loc = useLocation();
  const current = loc.pathname.split("/")[1];
  return (
    <label>탐색할 후보 <select className="sel" id="atlas-pick" value={s.concept} onChange={(e) => { setS({ question: "" }); nav(`/${current}/${e.target.value}`); }}>
      {ctx.pack.cards.map((c, i) => <option key={i} value={i}>{c.concept}</option>)}
    </select></label>
  );
}

// 목업 graphPage: 3D(원본 PST 문서) ↔ 2D(문제·해결책·기술·목적 요약 + 인용 목록)
const NODE_PARAM = "(Number(new URLSearchParams(location.search).get('node') ?? -1))";
let pstText: Promise<string> | null = null;
function summaryDoc(doc: string, extra: string) {
  return doc.replace("for(const r of hot){", "for(const r of hot){if(r.demo)continue;")
    .replace("const cat=", () => `const start=n.length;n.push(...${extra});const cat=`)
    .replace("const adj=n.map", "['문제에 대응','해결책 구현','목적 지원'].forEach((t,i)=>edges.push({a:start,b:start+i+1,t,demo:true}));const adj=n.map")
    .replace("function relevant(r){", "function relevant(r){if(r.demo)return true;")
    .replace("records.map(r=>r.co?", "records.map(r=>r.demo?'시연 · '+r.t:r.co?")
    .replace("ids[i]+' · '+type", "(i>=start?'요약':ids[i])+' · '+type")
    .replace("if(wide&&tall)", "if(chosen===start&&wide&&H>365){slots=[[-1,0],[1,0],[0,1]]}else if(wide&&tall)")
    .replace("const all=[center,...visible];", "if(chosen===start&&wide&&H>365){center.y=0;visible[0].y=0;visible[1].y=0;visible[2].y=124;}const all=[center,...visible];")
    .replace("x1:x*t+ox,y1:y*t+oy,x2:x*(1-u)+ox,y2:y*(1-u)+oy", "x1:center.x+x*t+ox,y1:center.y+y*t+oy,x2:center.x+x*(1-u)+ox,y2:center.y+y*(1-u)+oy")
    .replace("function select(i,animate=true){", "function select(i,animate=true){$('mode').hidden=i>=start;$('returnCandidate').hidden=i===start;")
    .replace('<button id="all">', '<button id="returnCandidate">후보로 복귀</button><button id="all">')
    .replace("populatePicker();select(", "$('returnCandidate').onclick=()=>select(start,false);populatePicker();select(")
    .replace("722개 항목　·　방향 관계 382건　·　공동 출현 699쌍", "원본 722개 항목 + 시연용 요약 4개")
    .replace("ids[i]+' · '+name", "(i>=start?'시연':ids[i])+' · '+name");
}

export function Network({ ctx }: { ctx: Ctx }) {
  const s = useS(), A = ctx.A as Any, i = s.concept, c = ctx.pack.cards[i];
  const rels: Any[] = A.citedRelations[c.concept] || [], parts: string[] = A.topics[c.concept] || ["", "", ""];
  const root = c.node >= 0 ? c.node : (rels[0]?.[5] ?? -1);
  const [idx, setIdx] = useState<number | null>(null);
  const [doc, setDoc] = useState("");
  // 목업: 인용에서 넘어온 노드는 한 번만 쓰고 지운다
  useEffect(() => { setIdx(S.networkNode); S.networkNode = null; setS({ pstFlat: false }); }, [i]);
  const summary = idx == null, flat = s.pstFlat;
  useEffect(() => {
    if (flat) return;
    let live = true;
    (pstText ??= fetch(ctx.pstDoc).then((r) => r.text())).then((raw) => {
      const extra = JSON.stringify([[c.concept, "TECHNOLOGY"], [parts[0], "PROBLEM"], [parts[1], "SOLUTION"], [parts[2], "PURPOSE"]]).replace(/</g, "\\u003c");
      const d = summary ? summaryDoc(raw, extra) : raw;
      if (live) setDoc(d.replace(NODE_PARAM, summary ? "start" : String(idx)));
    });
    return () => { live = false; };
  }, [flat, idx, i]);
  const show = (f: boolean, n: number | null = null) => { setS({ pstFlat: f }); setIdx(n); };
  const notes = <div className="candline"><b>{c.concept} · PST 요약</b> <small>사전 작성한 시연용 관계입니다.</small>{root >= 0 && <button onClick={() => show(false, root)}>원본 연결 보기 ↗</button>}</div>;
  const facts = <section className="candfacts"><h2>{c.concept} · 저장된 근거</h2>
    {(c.stage_evidence || []).length ? (c.stage_evidence || []).map((x: Any, k: number) => <p key={k}><SafeLink url={x.url} label={x.publisher + " · " + x.date} />　{x.claim}</p>) : <p>별도 단계 근거가 없습니다. 후보 상세에서 출처별 기록을 확인하세요.</p>}
    <Link to={`/detail/${i}`}>후보 상세와 출처 보기 →</Link></section>;
  return (
    <div className="rv">
      <section className="rvbox">
        <div className="rvhead"><Selector ctx={ctx} /><div className="rvlinks">
          <button id="deep" aria-pressed={!flat} onClick={() => show(false)}>3D 네트워크</button>
          <button id="flat" aria-pressed={flat} onClick={() => show(true)}>2D 근거</button></div></div>
        <div id="rvrel">{flat ? <>
          {notes}
          <div className="pgrid">{[parts[0], parts[1], c.concept, parts[2]].map((v, k) => <div key={k}><small>{["문제", "해결책", "기술", "목적"][k]}</small><b>{v}</b></div>)}</div>
          {facts}
          {rels.map((r, k) => <article key={k} className="rvrel"><div><b>{r[0]}</b><span className={r[3] ? "" : "infer"}>{r[3] ? "명시" : "추론"} →</span><b>{r[1]}</b></div><p>“{r[4]}”</p><small>{r[2]}</small> {r[5] >= 0 && <button onClick={() => show(false, r[5])}>3D에서 보기 ↗</button>}</article>)}
        </> : <>
          {summary ? notes : <div className="candline">{c.concept} · 원본 네트워크 탐색 <button onClick={() => show(false)}>후보 요약으로</button></div>}
          <iframe className="pst-frame" title="후보별 PST 네트워크" srcDoc={doc} />
          {facts}
        </>}</div>
      </section>
      <AtlasLinks i={i} />
    </div>
  );
}

function PstPreview({ relations, onCite }: { relations: Any[]; onCite: (i: number) => void }) {
  const groups = new Map<string, { relation: Any; index: number }[]>();
  relations.forEach((relation, index) => { const t = relation[1]; if (!groups.has(t)) groups.set(t, []); groups.get(t)!.push({ relation, index }); });
  return (
    <div className="pst-diagram">{[...groups].map(([target, entries]) => (
      <div key={target} className="pst-group">
        <div className="pst-sources">{entries.map(({ relation: r, index }) => (
          <div key={index} className="pst-branch">
            <button type="button" className={"edge-preview from-node " + (r[6] === "TECHNOLOGY" ? "tech" : "")} data-cite={index} onClick={() => onCite(index)}>
              <small>{r[6] === "TECHNOLOGY" ? "기술" : r[6] === "SOLUTION" ? "해결책" : "근거 노드"}</small><strong>{r[0]}</strong></button>
            <i aria-hidden="true" className={"pst-link " + (r[3] ? "" : "inferred")} />
          </div>
        ))}</div>
        <div className="to-node"><small>{entries[0].relation[7] === "PROBLEM" ? "핵심 문제" : "연결 대상"}</small><strong>{target}</strong></div>
      </div>
    ))}</div>
  );
}

type Turn = { text: string; intent: string; context?: string; reader: string; html: string };
// 목업 candidateChats: 후보별 대화 기록 (새로고침 전까지 유지)
const candidateChats = new Map<number, Turn[]>();
const INVITATION: Record<string, string> = { decision: "이 판단에 쓰인 자료도 같이 볼까요?", stage: "다음 단계로 넘어가려면 어떤 기록이 필요한지도 알려드릴까요?", trend: "출처별로 몇 건씩 달라졌는지 볼까요?", actor: "어떤 자료를 더 확인해야 하는지 이어서 볼까요?", summary: "이 후보가 지금 어디까지 왔는지 살펴볼까요?", problem: "관련 원문도 볼까요?" };
const ROLE_PROMPT: Record<string, string> = { "학생": "어떤 전공과 관련 있어?", "시민": "생활에서 어디에 쓰여?", "정책 담당자": "지원사업 검토에 어떤 자료가 필요해?" };

export default function Ask({ ctx }: { ctx: Ctx }) {
  const s = useS(), nav = useNavigate(), A = ctx.A as Any;
  const [, rerender] = useState(0);
  const [draft, setDraft] = useState("");
  const historyRef = useRef<HTMLDivElement>(null), refsRef = useRef<HTMLDetailsElement>(null);
  const index = s.concept, c = ctx.briefs[index].card, reader = s.reader;
  if (!candidateChats.has(index)) candidateChats.set(index, []);
  const turns = candidateChats.get(index)!, last = turns[turns.length - 1];
  const showPst = last && (last.intent === "problem" || (last.intent === "source" && last.context === "problem"));
  const shown: Any[] = showPst ? (A.citedRelations[c.concept] || []) : [];
  const prompts: string[] = A.chatFollowups[last?.intent ?? ""] || ["summary", "decision", "stage", "trend", "problem"];
  const invitation = { ...INVITATION }, follow: Record<string, string> = { ...CHAT_FOLLOW };
  if (!shown.length && last?.intent === "problem") { invitation.problem = "이 주제의 실제 관측 사례를 볼까요?"; follow.problem = "expand"; }
  useEffect(() => { const h = historyRef.current; if (h) h.scrollTop = h.scrollHeight; });

  const changeReader = (value: string) => {
    if (last) { last.reader = value; last.html = chatReply(ctx, index, last.intent, last.context, value); }
    setS({ reader: value });
  };
  function send(text: string, selected?: string) {
    const matched = ctx.briefs.filter((b) => text.toLowerCase().includes(b.card.concept.toLowerCase())).sort((x, y) => y.card.concept.length - x.card.concept.length)[0];
    const target = matched ? ctx.briefs.indexOf(matched) : index;
    if (!candidateChats.has(target)) candidateChats.set(target, []);
    const thread = candidateChats.get(target)!, prev = thread[thread.length - 1];
    const context = prev && ["source", "expand"].includes(prev.intent) ? prev.context : prev?.intent;
    const request = selected || classifyChat(text, context);
    const intent = request === "continue" ? (follow[prev?.intent ?? ""] || "summary") : request;
    thread.push({ text, intent, context, reader, html: chatReply(ctx, target, intent, context, reader) });
    if (target !== index) nav("/ask/" + target);
    else { rerender((n) => n + 1); document.getElementById("atlas-question")?.focus({ preventScroll: true }); }
  }
  const cite = (i: number) => { if (refsRef.current) refsRef.current.open = true; document.getElementById("citation-" + i)?.focus(); };

  return (
    <section className="chat-shell">
      <header className="chat-tools"><strong className="agent-name"><span className="agent-mini glosa-mini" aria-hidden="true" />글로사</strong>
        <label>답변 대상 <select className="sel" id="atlas-reader" aria-label="답변 대상" value={reader} onChange={(e) => changeReader(e.target.value)}><Choices values={AUDIENCE} /></select></label>
        <Selector ctx={ctx} /><Link to={`/network/${index}`}>PST 네트워크 ↗</Link></header>
      <div className="chat-columns">
        <section className="chat-body">
          <div ref={historyRef} className="chat-history" role="log" aria-label="후보별 대화" aria-live="polite">
            <p className="chat-intro"><b>{c.concept}</b>에 대해 무엇이 궁금하세요? 후보가 선정된 이유나 실제로 확인된 사례부터 물어보세요.</p>
            {turns.map((t, i) => <div key={i} style={{ display: "contents" }}>
              <div className="question-bubble">{t.text}</div>
              <article className="chat-reply" dangerouslySetInnerHTML={{ __html: `<h3 class="agent-name"><span class="agent-mini glosa-mini" aria-hidden="true"></span>글로사 <small>${esc(c.concept)} · ${esc(t.reader)}</small></h3>${t.html}${t === last && invitation[t.intent] ? `<p class="chat-invite">${invitation[t.intent]}</p>` : ""}` }} />
            </div>)}
          </div>
          {shown.length > 0 && <details ref={refsRef} className="chat-refs"><summary>PST 원문 인용 {shown.length}건</summary>
            {shown.map(([from, , id, , quote, node], i) => (
              <article key={i} tabIndex={-1} id={`citation-${i}`} className="atlas-citation"><b>{from}</b><p>{quote || "인용문 미수록"}</p>
                <Link data-atlas-node={node} to={`/network/${index}`} onClick={() => setS({ networkNode: Number(node) })}>{id} ↗</Link></article>
            ))}</details>}
          <div className="chat-bottom">
            <div className="followups"><button type="button" id="role-prompt" onClick={() => send(ROLE_PROMPT[reader])}>{ROLE_PROMPT[reader]}</button>
              {prompts.map((k) => <button key={k} type="button" data-intent={k} onClick={() => send(A.chatQuestions[k], k)}>{A.chatQuestions[k]}</button>)}</div>
            <form id="atlas-form" onSubmit={(e) => { e.preventDefault(); const text = draft.trim(); if (text) { setDraft(""); send(text); } }}>
              <input id="atlas-question" type="text" aria-label="후속 질문" placeholder="이 후보에 대해 물어보세요" required value={draft} onChange={(e) => setDraft(e.target.value)} />
              <button aria-label="질문 보내기">↑</button></form>
          </div>
        </section>
        <aside className="chat-side">
          <section><h2>PST 연결 구조 미리보기</h2>{shown.length ? <PstPreview relations={shown} onCite={cite} /> : <p>문제와 해결책을 물어보면 연결된 원문 관계를 살펴볼 수 있습니다.</p>}</section>
          <section><h2>근거 자료</h2><Link to={`/detail/${index}`}>후보 상세와 관측표</Link> · <Link to={`/review/${index}`}>근거 검토 기록</Link></section>
          <Link className="network-jump" to={`/network/${index}`}>전체 PST 네트워크 지도에서 탐색 ↗</Link>
        </aside>
      </div>
    </section>
  );
}
