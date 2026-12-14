// 물어보기 (목업 ask + pstPreview) · PST 네트워크 (목업 network)
import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { assessment, type Any, type Ctx } from "../core";
import { flightDoc } from "../pstFlight";
import { callServer, ranLabel } from "../../lib/server";
import { AUDIENCES, guessAudience } from "../../lib/expression";
import { chatReply, chatTarget, chatTurn, GL_NEXT } from "../chat";
import { Choices, SafeLink } from "../parts";
import { S, setS, useS } from "../store";
import { AtlasLinks } from "./Detail";

const AUDIENCE = ["학생", "시민", "정책 담당자"];

/** 목업 selector() + bindPick(): 후보를 바꾸면 같은 화면의 다른 번호로 이동 (blank: PST의 '후보 선택' = 전체 보기) */
export function Selector({ ctx, blank, dock }: { ctx: Ctx; blank?: boolean; dock?: boolean }) {
  const s = useS(), nav = useNavigate(), loc = useLocation();
  const current = loc.pathname.split("/")[1];
  const value = blank && !/^\/network\/\d+$/.test(loc.pathname) ? "" : String(s.concept);
  return (
    <label>탐색할 후보 <select className="sel" id="atlas-pick" value={value} onChange={(e) => { if (dock) { setS({ question: "", concept: +e.target.value }); return; } setS({ question: "" }); nav(e.target.value === "" ? `/${current}` : `/${current}/${e.target.value}`); }}>
      {blank && <option value="">후보 선택</option>}
      {ctx.pack.cards.map((c, i) => <option key={i} value={i}>{c.concept}</option>)}
    </select></label>
  );
}

// 목업 graphPage: 원본 PST 문서에 후보 요약 노드를 붙인 iframe 하나를 계속 쓰고, 후보를 바꾸면 iframe 안의 goToTopic()으로 이동한다
let pstText: Promise<string> | null = null;
type FlightFrame = HTMLIFrameElement & { pending?: Any; onFocusNode?: (id: number, base: number) => void; contentWindow: (Window & { goToTopic?: (r: Any) => void; focusPst?: (id: number | "center") => void }) | null };

export function Network({ ctx }: { ctx: Ctx }) {
  const s = useS(), A = ctx.A as Any, i = s.concept, c = ctx.pack.cards[i], loc = useLocation();
  const rels: Any[] = A.citedRelations[c.concept] || [], parts: string[] = A.topics[c.concept] || ["", "", ""];
  const root = c.node >= 0 ? c.node : (rels[0]?.[5] ?? -1);
  // 목업: 인용에서 넘어온 노드는 한 번만 쓰고 지운다
  const first = useRef(true);
  const [target, setTarget] = useState<number | null>(() => { const t = S.networkNode; S.networkNode = null; return t; });
  useEffect(() => { if (first.current) { first.current = false; return; } setTarget(S.networkNode); S.networkNode = null; }, [loc.key]);
  const overview = target == null && !/^\/network\/\d+$/.test(loc.pathname);
  const frame = useRef<FlightFrame>(null);
  const [doc, setDoc] = useState("");
  const [pressed, setPressed] = useState([false, false, false]);
  useEffect(() => {
    let live = true;
    (pstText ??= fetch(ctx.pstDoc).then((r) => r.text())).then((raw) => { if (live) setDoc(flightDoc(raw, [c.concept, ...parts])); });
    return () => { live = false; };
  }, []); // eslint-disable-line
  useEffect(() => {
    const f = frame.current;
    if (!f || !doc) return;
    const req = { index: overview ? -1 : i, idx: target, root, labels: [c.concept, ...parts] };
    f.onFocusNode = (id, base) => setPressed([id < 0, !overview && id === base, !(overview || root < 0) && id === root]);
    f.pending = req;
    f.contentWindow?.goToTopic?.(req);
  }, [doc, i, overview, target]); // eslint-disable-line
  const focus = (id: number | "center") => frame.current?.contentWindow?.focusPst?.(id);
  return (
    <div className="rv">
      <section className="rvbox">
        <div className="pstTop"><Selector ctx={ctx} blank /><div id="pstControls" role="group" aria-label="네트워크 보기">
          <button id="pstAll" aria-pressed={pressed[0]} title="선택한 후보를 유지하고 전체 네트워크 보기" onClick={() => focus(-1)}>전체 보기</button>
          <button id="pstCenter" aria-pressed={pressed[1]} disabled={overview} title={overview ? "후보 선택 필요" : "선택한 후보의 문제·해결책·기술 보기"} onClick={() => focus("center")}>후보 중심</button>
          <button id="pstSource" aria-pressed={pressed[2]} disabled={overview || root < 0} title={overview ? "후보 선택 필요" : root < 0 ? "이 후보에 직접 연결된 원본 항목이 없음" : "선택 후보와 연결된 원본 항목 보기"} onClick={() => focus(root)}>원본 연결</button></div></div>
        <div id="rvrel" style={{ marginTop: 12 }}><iframe id="flightFrame" ref={frame} title="PST 네트워크" className="pst-frame" srcDoc={doc} />
          <div id="pstFacts">{!overview && <section className="candfacts"><h2>{c.concept} · 저장된 근거</h2>
            {(c.stage_evidence || []).length ? (c.stage_evidence || []).map((x: Any, k: number) => <p key={k}><SafeLink url={x.url} label={x.publisher + " · " + x.date} />　{x.claim}</p>) : <p>별도 단계 근거가 없음. 후보 상세에서 출처별 기록 확인</p>}
            <Link to={`/detail/${i}`}>후보 상세와 출처 보기 →</Link></section>}</div></div>
      </section>
      <div id="pstLinks">{!overview && <AtlasLinks i={i} />}</div>
    </div>
  );
}

type Turn = { text: string; intent: string; context?: string; reader: string; html: string; ready: number; ran?: string; guessed?: boolean };
// 목업 candidateChats·glDraft·glUndo: 후보별 대화, 작성 중인 질문, 새 대화 직전 기록 (새로고침 전까지 유지)
const candidateChats = new Map<number, Turn[]>(), glDraft = new Map<number, string>(), glUndo = new Map<number, Turn[]>();
const GL_ROLES: Record<string, [string, string]> = { "시민": ["life", "생활에서 어디에 쓰여?"], "학생": ["study", "어떤 전공과 관련 있어?"], "정책 담당자": ["policy", "지원 검토에 어떤 자료가 필요해?"] };
const Avatar = () => <span className="agent-name"><span className="agent-mini glosa-mini" aria-hidden="true" /></span>;

/** 서버가 공개 상태(labelFor)를 계산할 때 쓰는 이 브라우저의 판정 */
const verdicts = () => ({ registry: { entries: S.registry.entries, log: [] }, approved: S.approved, decisions: S.decisions, verifiedLinks: S.verifiedLinks });

/** 목업 ask(): 글로사 대화 화면 */
export default function Ask({ ctx, dock }: { ctx: Ctx; dock?: boolean }) {
  const s = useS(), nav = useNavigate(), A = ctx.A as Any;
  const [, rerender] = useState(0);
  const i = s.concept, term = ctx.briefs[i].card.concept, relations: Any[] = A.citedRelations[term] || [], reader = s.reader;
  if (!candidateChats.has(i)) candidateChats.set(i, []);
  const turns = candidateChats.get(i)!, last = turns[turns.length - 1];
  const role = GL_ROLES[reader] || GL_ROLES["시민"];
  const prompts: string[] = A.chatFollowups[last?.intent ?? ""] || ["summary", "decision", "trend"];
  const pending = !!last && last.ready > Date.now();
  const [draft, setDraftState] = useState(glDraft.get(i) || "");
  const setDraft = (v: string) => { glDraft.set(i, v); setDraftState(v); };
  useEffect(() => { setDraftState(glDraft.get(i) || ""); }, [i]);
  const log = useRef<HTMLDivElement>(null), input = useRef<HTMLTextAreaElement>(null), atEnd = useRef(true);
  const focusInput = () => requestAnimationFrame(() => input.current?.focus({ preventScroll: true }));
  useLayoutEffect(() => { const el = input.current; if (el) { el.style.height = "auto"; el.style.height = Math.min(100, el.scrollHeight) + "px"; } }, [draft]);
  useLayoutEffect(() => { const el = log.current; if (el && atEnd.current) el.scrollTop = el.scrollHeight; });
  useEffect(() => {
    if (!pending || last!.ready === Infinity) return; // Infinity: 서버 응답 대기 중
    const t = setTimeout(() => { const el = log.current; atEnd.current = !el || el.scrollHeight - el.scrollTop - el.clientHeight < 45; last!.ready = 0; rerender((n) => n + 1); }, Math.max(0, last!.ready - Date.now()));
    return () => clearTimeout(t);
  });

  const changeReader = (value: string) => {
    if (last) {
      const turn = last;
      turn.reader = value; turn.ready = Infinity;
      void callServer<{ html: string }>("ask", { index: i, intent: turn.intent, context: turn.context, reader: value, ...verdicts() }).then((r) => {
        turn.html = r?.html ?? chatReply(ctx, i, turn.intent, turn.context, value);
        turn.ran = ranLabel(r?.ms); turn.ready = 0; setS({});
      });
    }
    setS({ reader: value });
  };
  const fresh = () => {
    if (last) { glUndo.set(i, turns); candidateChats.set(i, []); } else if (glUndo.has(i)) { candidateChats.set(i, glUndo.get(i)!); glUndo.delete(i); }
    glDraft.delete(i); setDraftState(""); atEnd.current = true; rerender((n) => n + 1); focusInput();
  };
  function send(text: string, selected?: string) {
    if (!text || pending) return;
    const matched = chatTarget(ctx, text, selected), target = matched < 0 ? i : matched;
    if (!candidateChats.has(target)) candidateChats.set(target, []);
    const thread = candidateChats.get(target)!, prev = thread[thread.length - 1];
    // 직접 입력한 질문은 문장으로 답변 대상을 자동 판별 (전공 → 학생, 제도·예산 → 정책 담당자, 생활·영향 → 시민)
    const guess = selected ? null : guessAudience(text), who = guess ? AUDIENCES.find((x) => x.key === guess)!.label : reader;
    if (who !== reader) setS({ reader: who });
    const req = { index: i, text, selected, prevIntent: prev?.intent, prevContext: prev?.context, reader: who };
    const turn: Turn = { text, intent: "", reader: who, html: "", ready: Infinity, guessed: !!guess }, asked = Date.now();
    thread.push(turn);
    void callServer<{ intent: string; context?: string; html: string }>("ask", { ...req, ...verdicts() }).then((r) => {
      const a = r ?? chatTurn(ctx, req);
      Object.assign(turn, { intent: a.intent, context: a.context, html: a.html, ran: ranLabel(r?.ms), ready: Math.max(Date.now(), asked + 450) });
      setS({});
    });
    if (!selected) { glDraft.delete(i); setDraftState(""); }
    atEnd.current = true;
    if (target !== i) { if (dock) setS({ concept: target }); else nav("/ask/" + target); } else { rerender((n) => n + 1); focusInput(); }
  }
  const chips = (keys: string[]) => keys.map((k) => <button key={k} type="button" data-intent={k} disabled={pending} onClick={(e) => send(e.currentTarget.textContent || "", k)}>{A.chatQuestions[k] || role[1]}</button>);
  const refs = (t: Turn) => !relations.length || !(t.intent === "problem" || (t.intent === "source" && t.context === "problem")) ? null : (
    <details className="glrefs" open={t.intent === "source"}><summary>관련 원문 {relations.length}건</summary>{relations.map(([from, to, id, direct, quote, node], k) => (
      <div key={k}><b>{from} → {to}</b><p>{quote || "인용문 미수록"}</p><Link data-atlas-node={node} to={`/network/${i}`} onClick={() => { S.networkNode = Number(node); }}>{id} · {direct ? "명시" : "추론"} 관계 보기 ↗</Link></div>))}</details>);

  return (
    <section className="glchat"><header className="glhead"><div className="glbrand"><Avatar /><div><b>글로사</b><small>미래기술 분석 도우미</small></div></div>
      <div className="glsettings"><Selector ctx={ctx} dock={dock} /><label>답변 대상 <select className="sel" id="atlas-reader" disabled={pending} value={reader} onChange={(e) => changeReader(e.target.value)}><Choices values={AUDIENCE} /></select></label>
        <button id="glnew" disabled={pending || (!last && !glUndo.has(i))} onClick={fresh}>{!last && glUndo.has(i) ? "이전 대화 복원" : "＋ 새 대화"}</button></div></header>
      <div className="glcontext"><strong>{term}</strong><span>{assessment(ctx.A, ctx.briefs[i]).stage}</span><nav><Link to={`/detail/${i}`}>후보 상세</Link><Link to={`/review/${i}`}>근거 검토</Link><Link to={`/network/${i}`}>PST 네트워크 ↗</Link></nav></div>
      <div className="gllog" role="log" aria-label="글로사와의 대화" aria-live="polite" tabIndex={0} ref={log}><div className="glinner">
        <div className="glagent"><Avatar /><div className="glcontent"><div className="glby">글로사</div><article><b>{term}</b> 관련 자료에서 무엇을 확인할까요?</article>
          {!last && <div className="glstart">{chips(["decision", "stage", "trend"])}</div>}</div></div>
        {turns.map((t, k) => <Fragment key={k}>
          <div className="gluser"><div>{t.text}</div></div>
          <div className="glagent"><Avatar /><div className="glcontent"><div className="glby">글로사 <small>{t.reader} 관점{t.guessed && " · 질문으로 자동 판별"}{t.ran && ` · ${t.ran}`}</small></div>
            <article>{t === last && pending ? <span role="status" aria-label="답변 준비 중" className="glwait"><i /><i /><i /></span> : <>
              <div style={{ display: "contents" }} dangerouslySetInnerHTML={{ __html: t.html }} />{refs(t)}{GL_NEXT[t.intent] && <p className="glinvite">{GL_NEXT[t.intent][1]}</p>}</>}</article></div></div>
        </Fragment>)}</div></div>
      <footer className="glbottom"><div className="glinner">
        <div className="glquick">{last && GL_NEXT[last.intent] && <button type="button" data-intent="continue" disabled={pending} onClick={(e) => send(e.currentTarget.textContent || "", "continue")}>네, 보여주세요</button>}
          {chips(last ? [...new Set([...prompts.slice(0, 2), role[0]])] : [])}</div>
        <form id="glform" onSubmit={(e) => { e.preventDefault(); send(draft.trim()); }}>
          <textarea rows={1} id="atlas-question" ref={input} aria-label="글로사에게 질문하기" placeholder={`${term}에 대해 질문 입력`} value={draft} onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && e.keyCode !== 229) { e.preventDefault(); if (!pending) send(draft.trim()); } }} />
          <button type="submit" title="질문 보내기" aria-label="질문 보내기" disabled={!draft.trim() || pending}><svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20V4m-7 7 7-7 7 7" /></svg></button></form></div></footer></section>
  );
}
