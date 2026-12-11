// 물어보기 (목업 ask + pstPreview) · PST 네트워크 (목업 network)
import type { ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { assessment, nf, type Any, type Ctx } from "../core";
import { Choices, SafeLink, Tile } from "../parts";
import { S, setS, useS } from "../store";
import { AtlasLinks } from "./Detail";

const AUDIENCE = ["학생", "시민", "정책 담당자"];
const TOPICS = ["어떤 문제를 해결하나요?", "발전 단계", "최근 근거 추이", "다음 조사"];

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

export function Network({ ctx }: { ctx: Ctx }) {
  const s = useS(), c = ctx.pack.cards[s.concept];
  const node = s.networkNode ?? c.node;
  // 목업: 인용에서 넘어온 노드는 한 번만 쓰고 지운다
  if (S.networkNode !== null) queueMicrotask(() => { S.networkNode = null; });
  return (
    <>
      <Tile title="문제·해결·기술 연결"><Selector ctx={ctx} />
        <p>{node >= 0 ? "선택한 기술 노드의 연결을 표시합니다." : "일치하는 기술 노드가 없어 전체 네트워크에서 시작합니다."} · 명시 관계 275개 · 추론 관계 107개 · 공동 출현 699쌍</p></Tile>
      <iframe key={node} className="pst-frame" title="상호작용형 PST 네트워크" src={`${ctx.pstDoc}?node=${node}`} />
      <AtlasLinks i={s.concept} />
    </>
  );
}

function PstPreview({ relations }: { relations: Any[] }) {
  const groups = new Map<string, { relation: Any; index: number }[]>();
  relations.forEach((relation, index) => { const t = relation[1]; if (!groups.has(t)) groups.set(t, []); groups.get(t)!.push({ relation, index }); });
  const focus = (i: number) => document.getElementById("citation-" + i)?.focus();
  return (
    <div className="pst-diagram">{[...groups].map(([target, entries]) => (
      <div key={target} className="pst-group">
        <div className="pst-sources">{entries.map(({ relation: r, index }) => (
          <div key={index} className="pst-branch">
            <button type="button" className={"edge-preview from-node " + (r[6] === "TECHNOLOGY" ? "tech" : "")} data-cite={index} onClick={() => focus(index)}>
              <small>{r[6] === "TECHNOLOGY" ? "기술" : r[6] === "SOLUTION" ? "해결책" : "근거 노드"}</small><strong>{r[0]}</strong></button>
            <i aria-hidden="true" className={"pst-link " + (r[3] ? "" : "inferred")} />
          </div>
        ))}</div>
        <div className="to-node"><small>{entries[0].relation[7] === "PROBLEM" ? "핵심 문제" : "연결 대상"}</small><strong>{target}</strong></div>
      </div>
    ))}</div>
  );
}

export default function Ask({ ctx }: { ctx: Ctx }) {
  const s = useS(), nav = useNavigate(), A = ctx.A;
  const b = ctx.briefs[s.concept], c = b.card;
  const examples = (Object.values(c.sources) as Any[]).flatMap((x) => x.examples || []);
  const facts = c.stage_evidence || [];
  const top = facts.find((e) => A.evidenceStages.indexOf(e.stage) === b.level);
  const needs = c.next_evidence_needed || (c.concept === "AI 에이전트 보안" ? "독립 사용 기관의 도입 사례" : "") || "독립 주체의 추가 원문";
  const contexts: Record<string, string> = {
    "학생": c.concept === "휴머노이드 로봇" ? "사람처럼 팔과 다리를 움직이는 로봇이에요. 관련 전공은 기계공학·로봇공학·인공지능이에요." : `${c.domain} 분야의 기술이에요. 아래 원문에서 어떤 문제를 풀려고 했는지 찾아보세요.`,
    "시민": c.concept === "휴머노이드 로봇" ? "공장이나 물류 현장에서 사람의 일을 돕는 로봇을 시험하고 있습니다." : `생활 속에서 접할 수 있는지 살펴보려면 ‘${needs}’ 근거를 확인해야 합니다.`,
    "정책 담당자": `검토 분야는 ${c.domain}입니다. 출처 ${c.source_types_present}종에서 관측됐으며, 정책 검토에 앞서 확인할 자료는 ‘${needs}’입니다.`,
  };
  const battery = ["전고체 전지", "나트륨이온 전지", "배터리 재활용"].includes(c.concept);
  if (s.reader === "학생" && battery) contexts["학생"] += " 충북 고용24 공고 3건을 대조한 제안서 표 5에서는 충주 공고(11월 18일)만 전극 롤 투입·압연·슬리터 운전을 함께 명시했어요. 음성 공고의 슬리터는 산업용 필름용이고, 오창 공고는 분리막 포장 직무예요. 이 비교는 전지 분야 직무 사례이며 선택한 기술의 채용 실적은 별도로 확인해야 해요.";
  if (c.concept === "휴머노이드 로봇" && s.reader === "정책 담당자") contexts[s.reader] = "제안서 표 8에서 독립 주체 362곳, 출처 11종을 확인했습니다. Boston Dynamics의 2026년 1월 5일 산업용 Atlas 공개는 기술화·실증 근거입니다. 산업 현장 로봇 안전 기준에 사람형 로봇을 포함할지 검토할 수 있습니다.";
  const relations: Any[] = A.citedRelations[c.concept] || [];
  const focus = (i: number) => document.getElementById("citation-" + i)?.focus();

  function answer(): ReactNode {
    const t = s.topic;
    if (t === "범위 밖") return <p>이 자료로 답을 확인하기 어렵습니다. 아래 후속 질문에서 확인할 내용을 골라 주세요.</p>;
    if (t === "어떤 문제를 해결하나요?") {
      const problem = c.concept === "AI 에이전트 보안" ? "AI 에이전트가 협업할 때 생기는 보안 및 격리 문제" : c.pst?.PROBLEM?.[0];
      if (problem && c.concept === "AI 에이전트 보안") return <p>현장 자료에서는 <b>AI 에이전트 협업 보안 및 격리 문제</b>를 해결하려는 시도가 확인됩니다. 실행 환경을 분리하고 세션 상태에 맞춰 보안 정책을 적용하는 세 가지 근거가 연결됩니다.</p>;
      return problem ? <><p>이 후보에서 확인된 문제는 <b>{problem}</b>입니다.</p>{relations.length ? <><p>원문에서 이 문제에 연결된 항목은 다음과 같습니다.</p><ol>{relations.map(([from, , id], i) => <li key={i}>{from} <button className="ref-btn" data-cite={i} onClick={() => focus(i)}>{id}</button></li>)}</ol></> : <p>현재 원장에 연결된 인용 관계가 없습니다.</p>}</>
        : <p>문제를 특정할 구조화 근거가 더 필요합니다.</p>;
    }
    if (t === "최근 근거 추이") {
      const h = Object.values(c.halves).reduce((sum, v) => [sum[0] + v[0], sum[1] + v[1]], [0, 0]);
      return <><p>최근 12개월 원장에서 앞 6개월은 {nf(h[0])}건, 뒤 6개월은 {nf(h[1])}건을 관측했습니다.</p><p>다음 확인 자료 · {needs}</p></>;
    }
    const citation = top ? <SafeLink url={top.url} label={top.publisher + " · " + top.date} /> : "등록된 단계 근거 없음";
    const lead = t === "다음 조사" ? `다음으로 확인할 자료는 ‘${needs}’입니다.` : t === "현장 근거" ? `출처 ${c.source_types_present}종에서 관측했습니다.` : `확인된 발전 단계는 ‘${assessment(A, b).stage}’입니다.`;
    return <>
      <p>{lead}</p><p>{contexts[s.reader]}</p>
      {top ? <blockquote>{top.claim}<br />{citation}</blockquote> : c.concept === "AI 에이전트 보안" ? <p>제안서 사례 A에서 2026년 3월 격리 해법이 관측됐습니다. 독립 사용 기관의 도입 여부는 추가 확인이 필요합니다.</p> : <p>단계 판단에 쓸 원문이 더 필요합니다.</p>}
      {t === "현장 근거" && examples.slice(0, 3).map((e, i) => <p key={i}><SafeLink url={e.url} label={e.title} /> · {e.date}</p>)}
    </>;
  }
  const shown = s.topic === "범위 밖" ? [] : relations;
  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const question = (e.currentTarget.elements.namedItem("atlas-question") as HTMLInputElement).value.trim();
    const match = ctx.briefs.filter((x) => question.toLowerCase().includes(x.card.concept.toLowerCase())).sort((x, y) => y.card.concept.length - x.card.concept.length)[0];
    let reader = s.reader;
    if (/전공|진로|학생/.test(question)) reader = "학생"; else if (/정책|제도|예산/.test(question)) reader = "정책 담당자"; else if (/생활|시민|일상/.test(question)) reader = "시민";
    const topic = /어떤 문제|문제.*(해결|대응)|해결.*문제|해결책/.test(question) ? "어떤 문제를 해결하나요?" : /최근|추이/.test(question) ? "최근 근거 추이"
      : /다음|조사|부족|정책|제도|예산/.test(question) ? "다음 조사" : /근거|원문|출처|관측/.test(question) ? "현장 근거" : /단계|어디|도입|실증|전공|진로|생활|학생|시민|일상/.test(question) ? "발전 단계" : "범위 밖";
    setS({ question, reader, topic });
    e.currentTarget.reset();
    if (match && ctx.briefs.indexOf(match) !== s.concept) nav("/ask/" + ctx.briefs.indexOf(match));
  };

  return (
    <section className="chat-shell">
      <header className="chat-tools"><strong>🤖　글로사</strong><small>PST 근거 연결</small><Selector ctx={ctx} /><span>연결 근거 {shown.length}건</span><Link to={`/network/${s.concept}`}>PST 네트워크로 보기 ↗</Link></header>
      <div className="chat-columns">
        <section className="chat-body">
          <div className="question-bubble">{s.question || "이 기술은 어떤 문제를 해결하려고 해?"}</div>
          <h3>🤖　글로사 <small>{c.concept} · {s.reader}</small></h3>
          <div aria-live="polite">{answer()}</div>
          {shown.length > 0 && <>
            <h4>확인된 PST 네트워크 근거 ({shown.length}건)</h4>
            {shown.map(([from, , id, , quote, node, type], i) => (
              <article key={i} tabIndex={-1} id={`citation-${i}`} className="atlas-citation">
                <header><small>{type === "TECHNOLOGY" ? "기술" : type === "SOLUTION" ? "해결책" : "근거"}</small><strong>{from}</strong>
                  <Link data-atlas-node={node} to={`/network/${s.concept}`} onClick={() => setS({ networkNode: Number(node) })}>{id} ↗</Link></header>
                <p>{quote || "원문 인용 미수록"}</p>
              </article>
            ))}
          </>}
          <div className="chat-bottom">
            <div className="followups">{TOPICS.map((t) => <button key={t} data-topic={t} onClick={() => setS({ topic: t, question: t })}>{t}</button>)}<Link to="/overview">후보 목록</Link></div>
            <form id="atlas-form" onSubmit={submit}>
              <input id="atlas-question" name="atlas-question" type="search" aria-label="후속 질문" placeholder={`${c.concept}에 대해 더 물어보세요…`} required />
              <select id="atlas-reader" aria-label="답변 대상" value={s.reader} onChange={(e) => setS({ reader: e.target.value })}><Choices values={AUDIENCE} /></select>
              <button aria-label="질문 보내기">↑</button>
            </form>
          </div>
        </section>
        <aside className="chat-side">
          <section><h2>PST 연결 구조 미리보기</h2><p>방금 답변에 인용한 노드들의 관계 지도</p>
            {shown.length ? <PstPreview relations={shown} /> : <p>이번 질문에 연결된 근거가 없습니다.</p>}<small>● 해결책　 ● 기술　 ● 문제</small></section>
          <section><h2>인용 근거 요약</h2><dl><dt>대상 주제</dt><dd>{c.concept}</dd><dt>근거 청크 ID</dt><dd>{[...new Set(shown.map((r) => r[2]))].join(", ") || "—"}</dd></dl></section>
          <Link className="network-jump" to={`/network/${s.concept}`}>전체 PST 네트워크 지도에서 탐색　↗</Link>
        </aside>
      </div>
    </section>
  );
}
