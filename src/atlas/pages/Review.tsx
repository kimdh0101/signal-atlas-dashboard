// 근거 검토 (목업 reviewPanel): 검토 기록마다 O·△·X 판정을 남기고, 지정한 후보의 공개 상태에 반영한다
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { assessment, evidenceRows, labelFor, manualState, needsAttention, priorityCount, saveRegistry, stamped, VNAMES, vshort, type Ctx, type EvRow } from "../core";
import { Choices, SafeLink, toast } from "../parts";
import { S, useS, type Stamp } from "../store";

type Draft = { vote: string; target: number; note: string };
const drafts = new Map<number, Draft>(); // 작성 중인 판정 (화면을 옮겨도 유지, 새로고침하면 사라짐)
const TABS = ["우선 검토", "미검토", "검토 완료", "판정 차이", "전체"];
const PROMPTS: Record<string, string> = { "후속 관측": "관측된 표현이 기존 예측 기술과 직접 연결되나요?", "약신호 후보": "이 표현은 구체적인 기술이나 변화를 가리키나요?", "사례 근거": "원문이 검토 중인 주장을 직접 뒷받침하나요?" };
const CAPTIONS: Record<string, string> = { "O": "직접 뒷받침", "△": "일부만 뒷받침", "X": "뒷받침하지 않음" };
const host = (x: EvRow) => { try { return new URL(x.url).hostname.replace(/^www[.]/, ""); } catch { return x.excerpt || "원문 없음"; } };
const belongs = (x: EvRow, i: number) => stamped(x.id).target === i || x.related.includes(i);
const score = (x: EvRow) => (x.contrast.length ? 160 : x.different ? 100 : 0) + (x.ai === "△" ? 35 : 0) + x.signals.length * 10 + (x.suggested >= 0 ? 5 : 0);
const narrow = () => innerWidth < 800;

/** 목업 humanSummary: 후보 상세의 판정 요약 */
export function HumanSummary({ ctx, i }: { ctx: Ctx; i: number }) {
  useS();
  const m = manualState(i), rows = evidenceRows(ctx).filter((r) => stamped(r.id).target === i && stamped(r.id).grade);
  return (
    <div className="jsummary"><b>공개 상태 · {labelFor(ctx, ctx.briefs[i])}</b>　<Link to={"/review/" + i}>근거 검토 →</Link><br />
      적합 {m.good}건 · 부분 적합 {m.partial}건 · 부적합 {m.bad}건{m.blocked && <><br />부분 적합 또는 부적합 근거를 재검토한 후 확정할 수 있습니다.</>}
      {m.rows.length > 0 && <details><summary>반영된 판정 {m.rows.length}건</summary>{rows.map((r) => <p key={r.id}>#{r.id + 1} · {vshort(stamped(r.id).grade)} · {r.title}<br />{stamped(r.id).note || ""}</p>)}</details>}
    </div>
  );
}

export default function Review({ ctx }: { ctx: Ctx }) {
  useS();
  const { i } = useParams(), nav = useNavigate();
  const all = evidenceRows(ctx), names = ctx.pack.cards.map((c) => c.concept);
  const scope = i && /^\d+$/.test(i) && names[+i] ? +i : -1;
  const first = () => scope < 0 && priorityCount(ctx) ? "우선 검토" : "전체";
  const [topic, setTopic] = useState(scope), [kind, setKind] = useState("전체"), [grade, setGrade] = useState("전체"), [query, setQuery] = useState("");
  const [tab, setTab] = useState(first), [focus, setFocus] = useState(-1), [notice, setNotice] = useState({ text: "", n: 0 });
  const [showFilters, setShowFilters] = useState(scope >= 0), [, bump] = useState(0), [discard, setDiscard] = useState(0);
  const hist = useRef<HTMLDialogElement>(null), right = useRef<HTMLElement>(null);
  useEffect(() => { setTopic(scope); setKind("전체"); setGrade("전체"); setQuery(""); setTab(first()); setShowFilters(scope >= 0); setFocus(-1); }, [scope]); // eslint-disable-line
  const say = (text: string) => setNotice((v) => ({ text, n: v.n + 1 }));
  const reason = (x: EvRow) => x.different ? "판정 불일치" : x.signals.length ? x.signals.join(" · ") : needsAttention(ctx, x) ? "관련 후보 기준 2/3" : "일반 검토";

  const q = query.trim().toLowerCase();
  const base = all.filter((x) => (topic < 0 || belongs(x, topic)) && (kind === "전체" || x.group === kind) && (grade === "전체" || x.ai === grade)
    && [x.title, x.why, x.excerpt, x.url, x.group, "#" + (x.id + 1), stamped(x.id).note, ...x.related.map((k) => names[k])].join(" ").toLowerCase().includes(q));
  const groups = [base.filter((x) => !stamped(x.id).grade && needsAttention(ctx, x)), base.filter((x) => !stamped(x.id).grade), base.filter((x) => stamped(x.id).grade),
    base.filter((x) => x.different || stamped(x.id).grade && stamped(x.id).grade !== x.ai), base];
  const done = base.filter((x) => stamped(x.id).grade).length;
  const rows = groups[TABS.indexOf(tab)].slice().sort((a, b) => Number(!!stamped(a.id).grade) - Number(!!stamped(b.id).grade) || score(b) - score(a) || a.id - b.id);
  const x = rows.find((z) => z.id === focus) ?? rows[0];
  const offset = x ? Math.floor(rows.indexOf(x) / 6) * 6 : 0;
  const nFilters = Number(topic >= 0) + Number(kind !== "전체") + Number(grade !== "전체");
  const log = S.registry.log;
  const pick = (id: number) => { setFocus(id); if (narrow()) right.current?.scrollIntoView({ block: "start" }); };
  const reset = () => {
    if (scope >= 0) { nav("/review"); return; }
    setTopic(-1); setKind("전체"); setGrade("전체"); setTab("전체"); setQuery(""); say("");
  };
  const undo = () => {
    const rec = log[log.length - 1];
    if (!rec) return;
    if (saveRegistry({ ...S.registry.entries, [rec.id]: rec.before }, log.slice(0, -1))) { drafts.delete(rec.id); setFocus(rec.id); say("#" + (rec.id + 1) + " 판정을 되돌렸습니다."); }
    else toast("저장할 수 없습니다. 이 브라우저의 저장 권한을 확인하세요.");
  };
  const entryName = (k: number) => k >= 0 ? names[k] : "기록만 저장";

  return (
    <div className="judge">
      <div className="jh"><div><strong id="jprogress">{(base.length === all.length ? "전체 " : "검색 결과 ") + base.length + "건 중 " + done + "건 검토 완료"}</strong><progress id="jbar" max={base.length || 1} value={done} /></div>
        <div className="jlogbtn"><button id="jundo" disabled={!log.length} onClick={undo}>직전 판정 취소</button><button id="jhistory" onClick={() => hist.current?.showModal()}>변경 이력</button></div></div>
      <div className="jtools"><div id="jtabs">{TABS.map((t, k) => <button key={t} data-tab={k} aria-pressed={t === tab} onClick={() => { setTab(t); setFocus(-1); say(""); }}>{t} <b>{groups[k].length}</b></button>)}</div>
        <input type="search" id="jq" placeholder="제목·출처·메모 검색" aria-label="검토 기록 검색" value={query} onChange={(e) => { setQuery(e.target.value); say(""); }} />
        <button id="jfilters" aria-expanded={showFilters} aria-controls="jsettings" onClick={() => setShowFilters(!showFilters)}>{"필터" + (nFilters ? " " + nFilters : "") + (showFilters ? " ▴" : " ▾")}</button></div>
      <div className="jfilter" id="jsettings" hidden={!showFilters}>
        <select id="jtopic" aria-label="관련 후보" value={topic} onChange={(e) => { setTopic(+e.target.value); setTab("전체"); say(""); }}><option value="-1">전체 후보와 기타 사례</option>{names.map((n, k) => <option key={k} value={k}>{n}</option>)}</select>
        <select id="jgroup" aria-label="검토 항목" value={kind} onChange={(e) => { setKind(e.target.value); say(""); }}><option value="전체">모든 항목</option><Choices values={["사례 근거", "약신호 후보", "후속 관측"]} /></select>
        <select id="jgrade" aria-label="저장된 판정" value={grade} onChange={(e) => { setGrade(e.target.value); say(""); }}><option value="전체">기존 판정 전체</option>{Object.keys(VNAMES).map((g) => <option key={g} value={g}>{vshort(g)}</option>)}</select>
        <button id="jreset" onClick={reset}>필터 초기화</button></div>
      <div id="jnotice" role="status" key={notice.n}>{notice.text}</div>
      <div className="jcols">
        <section className="jbox">
          <div id="jlist">{rows.slice(offset, offset + 6).map((z) => (
            <button key={z.id} className="jrow" data-jid={z.id} aria-pressed={z.id === x?.id} onClick={() => pick(z.id)}>
              <small>{z.group} · #{z.id + 1}<b>{drafts.has(z.id) ? "작성 중" : vshort(stamped(z.id).grade)}</b></small><strong title={z.title}>{z.title}</strong>
              <span><em>{host(z)}</em><i className={z.different ? "j-conflict" : ""}>{reason(z)}</i></span></button>
          ))}{!rows.length && <p className="jempty">조건에 맞는 기록이 없습니다.</p>}</div>
          <div id="jpage">{rows.length > 0 && <><button id="jprev" disabled={!offset} onClick={() => setFocus(rows[offset - 6].id)}>‹ 이전</button><span>{offset / 6 + 1} / {Math.ceil(rows.length / 6)}</span><button id="jnext" disabled={offset + 6 >= rows.length} onClick={() => setFocus(rows[offset + 6].id)}>다음 ›</button></>}</div>
        </section>
        <section className="jbox" id="jright" ref={right}>
          {x ? <Judge key={x.id + ":" + log.length + ":" + discard} ctx={ctx} x={x} rows={rows} topic={topic} reason={reason(x)}
            onDraft={() => bump((n) => n + 1)} onDiscard={() => { drafts.delete(x.id); setDiscard((n) => n + 1); }}
            onSkip={() => { say(""); pick(rows[(rows.indexOf(x) + 1) % rows.length].id); }}
            onSaved={(next, msg) => { setFocus(next); say(msg); if (narrow()) right.current?.scrollIntoView({ block: "start" }); }} />
            : <><h2>{tab === "우선 검토" ? "우선 검토할 기록이 없습니다." : "표시할 기록이 없습니다."}</h2><p>필터를 변경하거나 전체 기록을 확인하세요.</p><button id="jall" onClick={reset}>전체 기록 보기</button></>}
        </section>
      </div>
      <details className="jhelp"><summary>우선 검토 기준과 공개 상태 반영 방법</summary>
        <p>저장된 판정이 △이거나 같은 원문 또는 다른 출처의 동일 표현에 판정 차이가 있을 때, 발췌 부족·중복·혼입이 표시됐을 때, 관련 후보가 하나이고 공개 기준 2개를 충족할 때 우선 검토합니다. 같은 원문도 검토 주제가 다르면 평가가 달라질 수 있습니다. 서로 다른 문서의 사실관계 충돌은 직접 대조해야 합니다.</p>
        <p>후보명·관련 표현·원문 주소를 대조해 연결 후보를 추천합니다. 적용 대상을 선택하고 저장한 판정만 공개 검토에 반영합니다. X가 있으면 공개 보류, △가 남으면 재검토, 모두 O면 기존 세 기준에 따라 확정 여부를 판단합니다. 원래 기준 수치와 탐지 경로는 유지됩니다. 관련 판정이 달라지면 분석자가 다시 확정합니다.</p>
        <p>작성 중인 내용은 새로고침하거나 창을 닫으면 사라집니다. 저장한 결과와 최근 변경 300건은 현재 브라우저에 저장됩니다. 기존 검수 기록은 후보를 지정하기 전까지 기록으로만 유지됩니다.</p></details>
      <dialog id="jdialog" ref={hist} onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}><div>
        <button onClick={() => hist.current?.close()}>닫기 ×</button><h2>검토 변경 이력</h2>
        {log.length ? log.slice().reverse().map(({ id, before, after }, k) => (
          <article key={k}><small>{new Date(after.at || 0).toLocaleString("ko-KR")} · #{id + 1}</small><p>{all[id]?.title}</p>
            <b>{entryName(before.target)} {vshort(before.grade)} → {entryName(after.target)} {vshort(after.grade)}</b><p>{after.note}</p></article>
        )) : <p>변경 이력이 없습니다.</p>}
      </div></dialog>
    </div>
  );
}

function Judge({ ctx, x, rows, topic, reason, onDraft, onDiscard, onSkip, onSaved }: {
  ctx: Ctx; x: EvRow; rows: EvRow[]; topic: number; reason: string;
  onDraft: () => void; onDiscard: () => void; onSkip: () => void; onSaved: (next: number, msg: string) => void;
}) {
  const all = evidenceRows(ctx), names = ctx.pack.cards.map((c) => c.concept);
  const prev = stamped(x.id), draft = drafts.get(x.id);
  const initial = prev.grade ? prev.target : (topic >= 0 && belongs(x, topic) ? topic : x.suggested);
  const [vote, setVote] = useState(draft?.vote ?? prev.grade), [target, setTarget] = useState(draft ? draft.target : initial), [note, setNote] = useState(draft?.note ?? prev.note ?? "");
  const dirty = vote !== prev.grade || note !== (prev.note || "") || target !== initial;
  useEffect(() => { if (dirty) drafts.set(x.id, { vote, target, note }); else drafts.delete(x.id); onDraft(); }, [vote, target, note]); // eslint-disable-line
  const labels = x.group === "후속 관측" ? { "O": "직접 연결", "△": "간접 관련", "X": "관련 없음" } as Record<string, string> : x.group === "약신호 후보" ? { "O": "구체적 기술", "△": "맥락 확인 필요", "X": "일반 표현" } as Record<string, string> : CAPTIONS;
  const remaining = Object.entries(S.registry.entries).filter(([key, r]) => +key !== x.id && r.target === target).map(([, r]) => r.grade).concat(vote);
  const status = remaining.includes("X") ? "공개 보류" : remaining.includes("△") ? "재검토" : assessment(ctx.A, ctx.briefs[Math.max(0, target)]).checks.every(Boolean) ? "확정 대기" : "근거 보완";
  const unchanged = target === prev.target && vote === prev.grade;
  const impact = !vote ? (target < 0 ? "후보를 지정하지 않으면 기록만 저장됩니다." : "") : target < 0 ? "이 기록에만 판정을 저장합니다." : "저장 후 공개 상태 · " + (unchanged ? labelFor(ctx, ctx.briefs[target]) : status);
  const commit = (clear: boolean) => {
    const after: Stamp = { grade: clear ? "" : vote, target: clear ? -1 : target, note: clear ? "" : note.trim(), at: Date.now() };
    const next = rows[(rows.indexOf(x) + 1) % rows.length]?.id ?? x.id;
    if (!saveRegistry({ ...S.registry.entries, [x.id]: after }, [...S.registry.log, { id: x.id, before: prev, after }])) { toast("저장할 수 없습니다. 이 브라우저의 저장 권한을 확인하세요."); return; }
    drafts.delete(x.id);
    onSaved(next, "#" + (x.id + 1) + " " + vshort(after.grade) + " 저장 완료" + (after.target >= 0 ? " · " + names[after.target] + " → " + labelFor(ctx, ctx.briefs[after.target]) : "")
      + (prev.target >= 0 && prev.target !== after.target ? " · " + names[prev.target] + " 연결 해제" : ""));
  };
  const Evidence = ({ z }: { z: EvRow }) => {
    const current = z === x;
    return (
      <section className="jsource"><header><b>{current ? "검토 대상" : "비교 기록 · #" + (z.id + 1)}</b>{z.url ? <SafeLink url={z.url} label={host(z)} /> : <small>원문 링크 없음</small>}</header>
        <div className="jquote"><small>{z.group === "사례 근거" ? "원문 발췌" : z.group === "후속 관측" ? "관련 예측 기술" : "선별 유형"}</small><p>{z.excerpt.trim() || "발췌 없음"}</p></div>
        <div className="jverdict"><b>기존 판정 · {vshort(z.ai)}</b><p>{z.why}</p>{!current && stamped(z.id).grade && <strong>내 판정 · {vshort(stamped(z.id).grade)}</strong>}</div></section>
    );
  };
  const compare = x.contrast.map((k) => all[k]);
  return <>
    <div className="jmeta"><span>{x.group} · #{x.id + 1}</span><b className={x.different ? "j-conflict" : ""}>{reason}</b></div>
    <h2>{x.title}</h2>
    <div className="jpair"><Evidence z={x} />{compare.length > 0 && <div className="jothers">{compare.map((z) => <Evidence key={z.id} z={z} />)}</div>}</div>
    {x.siblings.length > 0 && <details className="jcompare"><summary>같은 원문의 다른 검토 기록 · {x.siblings.length}건</summary>{x.siblings.map((id) => <div key={id}><b>#{id + 1} · {vshort(all[id].ai)}</b> {all[id].title} · {all[id].why}</div>)}</details>}
    <div className="jtgt"><label>판정 적용 대상<select id="jassign" value={target} onChange={(e) => setTarget(+e.target.value)}><option value="-1">기록만 저장</option>
      {x.related.length > 0 && <optgroup label="관련 후보">{x.related.map((k) => <option key={k} value={k}>{names[k]}</option>)}</optgroup>}
      <optgroup label="전체 후보">{names.map((n, k) => x.related.includes(k) ? null : <option key={k} value={k}>{n}</option>)}</optgroup></select></label>
      <span id="jstatus">{target < 0 ? "후보에 영향 없음" : <Link to={"/detail/" + target}>{names[target]} · {labelFor(ctx, ctx.briefs[target])} ↗</Link>}</span></div>
    <strong className="jprompt">{PROMPTS[x.group]}</strong>
    <div className="jvote">{Object.keys(VNAMES).map((g) => <button key={g} data-vote={g} aria-pressed={vote === g} onClick={() => setVote(g)}>{vshort(g)}<small>{labels[g]}</small></button>)}</div>
    <div id="jimpact" aria-live="polite">{impact}</div>
    <textarea id="jmemo" rows={1} placeholder="판정 이유를 남겨 주세요 (선택)" aria-label="검토 메모" value={note} onChange={(e) => setNote(e.target.value)} />
    <div className="jactions"><button id="jdiscard" hidden={!dirty} onClick={onDiscard}>작성 취소</button><button id="jclear" hidden={!prev.grade} onClick={() => commit(true)}>미검토로 변경</button>
      <button id="jskip" disabled={rows.length < 2} onClick={onSkip}>건너뛰기</button><button id="jsave" disabled={!vote} onClick={() => commit(false)}>{rows.length === 1 ? "판정 저장" : "저장 후 다음 →"}</button></div>
  </>;
}
