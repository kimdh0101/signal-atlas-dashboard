// 탐지 절차 시연 (목업 renderTasks) + 기존 조사 과제 보드 (renderLegacyTasks · TASKS 실행·채택·생성)
import { useEffect, useState, useSyncExternalStore } from "react";
import { Link, useNavigate } from "react-router-dom";
import type { Any, Ctx } from "../core";
import { toast } from "../parts";
import { AgentRobot } from "../flow";

// 목업처럼 화면을 오가도 유지되는 조사 상태 (모듈 변수 + 변경 알림)
let ver = 0;
const subs = new Set<() => void>();
const emit = () => { ver++; subs.forEach((f) => f()); };
const useEmit = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => ver);
const st = { flowStep: 0, playing: false, oldTasks: false, taskSel: null as string | null, taskView: "kanban", taskQ: "", taskPri: "전체", running: null as string | null, runToken: 0, changed: new Set<string>() };
let D: { TASKS: Any[]; EVIDENCE: Any[]; CLAIMS: Any[]; PREDICTIONS: Any[]; PRED: Record<string, Any>; TODAY: string } | null = null;
function data(A: Any) {
  if (!D) { const P = structuredClone(A.PREDICTIONS); D = { TASKS: structuredClone(A.TASKS), EVIDENCE: structuredClone(A.EVIDENCE), CLAIMS: structuredClone(A.CLAIMS), PREDICTIONS: P, PRED: Object.fromEntries(P.map((p: Any) => [p.id, p])), TODAY: A.TODAY }; }
  return D;
}

const METHOD_STEPS = [
  ["수집 범위 설정", "비교할 출처와 기간을 먼저 정합니다. 발행 날짜·주체·링크를 기록하고 중복 문서를 점검합니다.", "기간과 출처가 명시된 관측 자료"],
  ["유사 표현 탐색", "문서 주제와 짧은 기술 용어를 각각 비교해 함께 살펴볼 표현을 찾습니다. 검색한 표현과 묶음 기준을 기록합니다.", "검색어와 유사 표현 목록"],
  ["표현 선별", "일반 홍보 문구와 특정 기술을 가리키는 표현을 원문 문맥에서 구분합니다.", "검토할 표현과 원문 예시"],
  ["원문 구조화", "문제·목적·해결책·기술을 구분하고, 각 항목을 뒷받침하는 원문 구절과 링크를 붙입니다.", "원문 인용이 연결된 항목"],
  ["사건 대조", "같은 발표의 재인용을 확인하고, 제품 공개·실증·실제 운영을 구분합니다.", "사건별 날짜·행위·발행 주체"],
  ["시간 변화 측정", "출처별 언급량과 관측 시점을 같은 눈금으로 비교합니다. 자료가 없는 달과 관측 0건을 구분합니다.", "월별 건수·출처별 누적 도달 월"],
  ["탐지 기준 적용", "출처 변화는 누적 3건 도달 시차, 가속도는 기준 시점 이전의 언급 변화와 기술성, 희소 표현은 최근 집중도와 원문 검수로 점검합니다.", "적용한 경로와 선정 당시 수치"],
  ["판단 범위 기록", "확인된 변화, 다른 설명, 아직 필요한 근거를 적습니다. 탐지 이후의 자료는 사후 검증에 사용합니다.", "후속 조사 질문과 검증 기준"],
];

/** 목업 count(): 바뀐 숫자는 0.5초 동안 이전 값에서 이어서 움직인다 */
const shown = new Map<string, number>();
function Count({ k, v }: { k: string; v: number }) {
  const [now, setNow] = useState(shown.get(k) ?? v);
  useEffect(() => {
    const from = shown.get(k) ?? v; shown.set(k, v);
    if (from === v || matchMedia("(prefers-reduced-motion: reduce)").matches) { setNow(v); return; }
    const start = performance.now(); let raf = 0;
    const tick = (t: number) => { const p = Math.min(1, (t - start) / 500); setNow(from + (v - from) * (1 - Math.pow(1 - p, 3))); if (p < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf);
  }, [k, v]);
  const text = Math.round(now).toString();
  return <span className="count-number" data-count-key={k} role="img" aria-label={String(v)}><span aria-hidden="true">{text}</span></span>;
}

const usable = (e: Any) => e.human !== "exclude" && !(e.ai === "X" && e.human !== "adopt");
function judgePrediction(pid: string) {
  const { PRED, EVIDENCE } = D!, p = PRED[pid];
  const inc = EVIDENCE.filter((e) => e.pid === pid).filter(usable);
  const sup = inc.filter((e) => e.stance === "support" && e.human !== "hold"), counters = inc.filter((e) => e.stance === "counter");
  const indep = new Set(sup.filter((e) => e.indep).map((e) => e.entity)).size;
  const confirmed = sup.filter((e) => e.human === "adopt" && e.indep), stageOn = confirmed.length ? Math.max(...confirmed.map((e) => e.stage)) : -1;
  const verdict = p.outcome === "gap" ? "판단 불가 · 수집 공백" : p.outcome === "noreact" ? "현장 반응 없음" : !sup.length ? "현장 근거 없음" : indep === 0 ? "공급기업 주장 단계"
    : stageOn >= 3 && indep >= 3 ? "현장 확산 진행" : stageOn >= 1 ? "실증 진행 중" : "초기 관심 단계";
  const missing: { k: string; t: string }[] = [];
  if (p.outcome !== "gap" && p.outcome !== "noreact") {
    if (!inc.some((e) => e.kind === "customer" && e.indep && e.human === "adopt")) missing.push({ k: "customer", t: "독립 고객의 시험·검수 기록" });
    const jobs = inc.filter((e) => e.kind === "job" && e.human === "adopt");
    if (!jobs.length) missing.push({ k: "job", t: "관련 업무가 주요 업무에 적힌 채용공고" });
    else if (new Set(jobs.map((e) => e.entity)).size < 2) missing.push({ k: "job2", t: "다른 사업체의 같은 직무 채용" });
    if (!inc.some((e) => e.kind === "inst" && e.human === "adopt")) missing.push({ k: "inst", t: "공공 지침·조달·실증 사업 기록" });
    if (!counters.length) missing.push({ k: "counter", t: "도입 중단·철회·효과 없음 기록 (못 찾으면 '찾지 못함'으로 남김)" });
  }
  return { indep, verdict, missing };
}
function judgeClaim(cid: string) {
  const inc = D!.EVIDENCE.filter((e) => e.claim === cid && usable(e) && e.human !== "hold"), sup = inc.filter((e) => e.stance === "support");
  const indep = new Set(sup.filter((e) => e.indep).map((e) => e.entity.split(" · ")[0])).size, use = sup.filter((e) => e.use && e.human === "adopt").length;
  if (!sup.length) return { verdict: "근거 부족", why: "지지하는 근거가 남아 있지 않습니다." };
  if (use && indep >= 2) return { verdict: "지지됨", why: `실제 시험·사용 기록 ${use}건과 독립 주체 ${indep}곳이 확인됩니다.` };
  if (use) return { verdict: "부분 지지", why: `실제 기록은 있지만 독립 주체가 ${indep}곳뿐이라 일반화할 수 없습니다.` };
  if (indep >= 1) return { verdict: "부분 지지", why: "독립 주체는 있지만 실제 시험·사용 기록이 아직 없습니다." };
  return { verdict: "공급기업 주장만 확인", why: "공급기업 자신의 발표만 남아 있습니다." };
}

function run(t: Any) {
  if (st.running) return;
  const q = t.queries[t.tries]; if (!q) return;
  st.running = t.id; t.stopped = false; const token = ++st.runToken; t.phase = 1; st.taskSel = t.id; t.status = "doing";
  const steps = [{ cls: "", t: `${t.tries + 1}회차 · 질의 생성: ${q.q}` }, { cls: "", t: `이유: ${t.missing} — ${q.src}에서 확인 가능` },
    { cls: "", t: `${q.src} ${q.scanned}건 확인 중…` }, { cls: q.hit ? "found" : "miss", t: q.hit ? `발견: ${q.note}` : `찾지 못함: ${q.note}` }];
  emit();
  let i = 0;
  const tick = () => {
    if (st.running !== t.id || token !== st.runToken) return;
    t.phase = i < 2 ? 1 : 2; t.log.push(steps[i]); i++;
    if (i < steps.length) { emit(); setTimeout(tick, 900); return; }
    t.tries++; st.running = null;
    if (q.hit) {
      t.status = "review"; t.foundAt = performance.now(); setTimeout(() => { if (t.status === "review") emit(); }, 650);
      t.candidate = q.found; toast("근거 후보를 찾았어요. 사람 확인이 필요합니다.");
    } else if (t.tries >= t.maxTries || t.tries >= t.queries.length) {
      t.status = "hold"; t.log.push({ cls: "miss", t: `종료 조건 도달 — ${t.tries}회 조사에서 찾지 못함. 보류로 넘기고 '찾지 못함'을 기록` });
      if (t.pid) t.have += " · 추가 조사에서 찾지 못함";
      toast("종료 조건에 도달해 보류로 넘겼어요");
    } else toast("이번 회차에서는 찾지 못했어요. 다음 질의가 남아 있습니다.");
    emit();
  };
  setTimeout(tick, 300);
}
function adopt(t: Any) {
  const { EVIDENCE, CLAIMS, PRED, TODAY } = D!;
  const before = t.pid ? judgePrediction(t.pid).verdict : null, beforeC = t.claim ? judgeClaim(t.claim).verdict : null;
  if (!EVIDENCE.find((e) => e.id === t.candidate.id)) EVIDENCE.push({ ...t.candidate });
  const e = EVIDENCE.find((x) => x.id === t.candidate.id); e.human = "adopt"; t.status = "done";
  t.log.push({ cls: "", t: `${TODAY} · 분석자 채택 — ${e.entity}` });
  if (t.claim) { const c = CLAIMS.find((x) => x.id === t.claim), after = judgeClaim(t.claim).verdict;
    c.history.push({ d: TODAY, who: "hu", t: `조사 과제 결과 '${e.title}' 채택${after !== beforeC ? ` → 판단 '${beforeC}'에서 '${after}'로 변경` : " — 판단 유지"}` }); }
  let msg = "근거를 채택했어요";
  if (t.pid) { const after = judgePrediction(t.pid).verdict, p = PRED[t.pid]; st.changed.add(t.pid); p.changedAt = TODAY;
    p.changeNote = `조사 과제 결과 채택${after !== before ? ` — '${before}'에서 '${after}'로 갱신` : " — 판단은 유지, 독립 주체 추가"}`; msg = `판단 갱신: ${p.short} — ${after}`; }
  delete t.candidate; toast(msg); emit();
}
function reject(t: Any) {
  t.log.push({ cls: "miss", t: `${D!.TODAY} · 분석자 제외 — 근거로 쓰지 않음` }); delete t.candidate;
  t.status = t.tries < t.maxTries && t.queries.length > t.tries ? "doing" : "hold"; toast("후보를 제외했어요"); emit();
}
function pause(t: Any) {
  st.running = null; ++st.runToken; t.stopped = true; t.phase = 0; t.status = t.tries ? "doing" : "todo";
  t.log.push({ cls: "miss", t: "분석자가 실행을 중지했습니다. 시도 횟수는 차감하지 않습니다." }); emit(); toast("조사를 중지했습니다. 다시 실행할 수 있습니다.");
}
function generate() {
  const { PREDICTIONS, TASKS, TODAY } = D!, made: string[] = [];
  PREDICTIONS.forEach((p) => {
    if (["gap", "noreact"].includes(p.outcome)) return;
    const j = judgePrediction(p.id);
    j.missing.slice(0, 1).forEach((m) => {
      const id = `g-${p.id}-${m.k}`;
      if (TASKS.find((t) => t.id === id || t.pid === p.id && t.status !== "done" && t.status !== "hold")) return;
      TASKS.push({ id, pri: "mid", pid: p.id, claim: null, status: "todo", tries: 0, maxTries: 3, title: `${p.short} — ${m.t.replace(/ \(.+\)/, "")}`,
        have: `독립 주체 ${j.indep}곳, 판단 '${j.verdict}'`, missing: m.t,
        action: ({ customer: "고객 사례·실증 발표·기술 블로그 조사", job: "채용공고 주요 업무 조사", job2: "다른 사업체 채용 조사", inst: "공공 지침·조달 공고 조사", counter: "도입 중단·철회 게시물 조사" } as Record<string, string>)[m.k],
        stop: "근거 1건 확보 또는 조사 3회 소진", why: `판단 '${j.verdict}'을(를) 바꿀 수 있는 증거가 비어 있어 자동으로 만든 과제입니다.`,
        queries: [{ q: `${p.termsNow[0]?.t ?? p.short} ${m.k === "counter" ? "도입 중단" : "도입 사례"}`, src: "기업 발표 · 커뮤니티", scanned: 120 + p.id.length * 37, hit: 0, note: "관련 기록 없음" },
          { q: `${p.short} ${m.k === "inst" ? "공공 지침" : "시험 결과"}`, src: "기관 발표", scanned: 60, hit: 0, note: "관련 기록 없음" }],
        log: [{ cls: "", t: `${TODAY} · 부족한 증거 '${m.t}'에서 과제 생성` }] });
      made.push(p.short);
    });
  });
  toast(made.length ? `과제 ${made.length}개를 만들었어요: ${made.join(", ")}` : "새로 만들 과제가 없어요. 진행 중인 과제가 이미 있습니다."); emit();
}

const target = (t: Any) => t.pid ? D!.PRED[t.pid].short : "충북 지역 실증";
function agentState(t: Any) {
  if (!t) return "idle";
  if (st.running === t.id) return t.phase === 2 ? "extract" : "collect";
  if (t.status === "review") return performance.now() - (t.foundAt ?? -10000) < 650 ? "found" : "review";
  if (t.status === "done" || t.status === "hold") return t.status;
  return t.stopped ? "paused" : "idle";
}

function Board({ A, showAgent }: { A: Any; showAgent: () => void }) {
  const { TASKS } = D!, { COLS, ST, PRI } = A, nav = useNavigate();
  const sel = TASKS.find((t) => t.id === st.taskSel), q = st.taskQ.trim();
  const items = TASKS.filter((t) => (!q || t.title.includes(q) || target(t).includes(q)) && (st.taskPri === "전체" || (t.pri ?? "mid") === st.taskPri));
  const counts: Record<string, number> = { todo: 0, doing: 0, review: 0, done: 0 };
  items.forEach((t) => { counts[t.status === "hold" ? "done" : t.status]++; });
  const priBadge = (t: Any) => <span className="pri"><span className="tf" aria-hidden="true">{PRI[t.pri ?? "mid"][0]}</span>{PRI[t.pri ?? "mid"][1]}</span>;
  const owner = (t: Any) => <span className="agent-owner"><AgentRobot mode={agentState(t)} foundAt={t.foundAt} />{t.status === "review" ? "분석자 확인 대기" : t.status === "done" ? "분석자 채택" : "조사 에이전트"}</span>;
  const tries = (t: Any) => <span className="attempt-label">조사 시도 <b><Count k={"task." + t.id + ".tries"} v={t.tries} />/<Count k={"task." + t.id + ".limit"} v={t.maxTries} />회</b></span>;
  const runBtn = (t: Any, inAgent = false) => st.running === t.id ? <button className="btn sm" data-pause={t.id} onClick={(e) => { e.stopPropagation(); pause(t); }}>중지</button>
    : (t.status === "todo" || t.status === "doing") && t.queries.length > t.tries ? <button className="btn sm primary" data-run={t.id} disabled={Boolean(st.running)} onClick={(e) => { e.stopPropagation(); run(t); if (!inAgent) showAgent(); }}>{t.tries ? "다시 조사" : "조사 실행"}</button>
      : t.status === "review" ? <button className="btn sm" data-review-task={t.id} onClick={(e) => { e.stopPropagation(); st.taskSel = t.id; emit(); showAgent(); }}>결과 검토</button> : null;
  const progress = (t: Any) => {
    const active = st.running === t.id, step = t.status === "done" ? 4 : t.status === "review" ? 3 : active ? (t.phase || 0) : 0;
    const names = ["대기", "수집", "근거 추출", "사람 검토", "완료"];
    const label = t.status === "hold" ? "보류 · 종료 조건 도달" : t.status === "doing" && !active ? "재시도 대기" : active ? names[step] + " 중" : names[step];
    return <div className={"task-progress " + (active ? "is-running" : "")}><div className="row"><span>{label}</span><span className="sp" /><span className="xs muted">{active ? "시연 실행 중" : "시연 과제"}</span></div>
      <ol aria-label="조사 단계">{names.map((n, i) => <li key={n} className={i < step ? "complete" : i === step ? "active" : ""} aria-current={i === step ? "step" : undefined}><i /><span>{n}</span></li>)}</ol></div>;
  };
  const pick = (id: string) => { st.taskSel = id; emit(); };

  // 목업 agentWorkspace(): 선택(또는 실행 중) 과제의 조사 과정
  const w = (sel?.status === "review" ? sel : TASKS.find((x) => x.id === st.running)) || sel || TASKS.find((x) => x.status === "todo") || TASKS[0];
  const workspace = () => {
    if (!w) return null;
    const mode = agentState(w), active = w.id === st.running, waiting = !active && ["todo", "doing"].includes(w.status), next = waiting || active;
    const query = w.queries[next ? w.tries : Math.max(0, w.tries - 1)], stage = active ? (w.phase === 2 ? 2 : 1) : w.status === "hold" ? 2 : next ? 0 : 3;
    const states: Record<string, string> = { collect: "출처 조사 중", extract: "근거 확인 중", found: "근거 후보 발견", review: "분석자 검토 대기", done: "근거 채택 완료", hold: "조사 종료 · 보류", paused: "실행 중지", idle: w.tries ? "다음 조사 대기" : "조사 대기" };
    const history = w.queries.slice(0, w.tries), scanned = history.reduce((n: number, x: Any) => n + x.scanned, 0) + (active && stage === 2 ? (query?.scanned || 0) : 0);
    const entries = w.log.slice(-3);
    return (
      <section className="investigation" tabIndex={-1} data-agent-state={mode} aria-label="에이전트 조사 과정">
        <header className="inv-head"><div><div className="inv-meta">조사 에이전트 <span>기록된 행동 재생</span></div><h2>{w.title}</h2><p>{w.missing}</p></div><div className="inv-avatar"><AgentRobot mode={mode} foundAt={w.foundAt} /></div></header>
        <ol className="inv-steps" aria-label="조사 단계">{["질의 설계", "출처 조사", "근거 확인", "분석자 검토"].map((n, i) => <li key={n} className={i === stage ? "current" : i < stage ? "past" : ""} aria-current={i === stage ? "step" : undefined}><i aria-hidden="true">{i < stage ? "✓" : i + 1}</i>{n}</li>)}</ol>
        <div className="inv-body"><section className="inv-action"><div className="inv-label"><span className="inv-status" role="status">{states[mode]}</span><span>{Math.min(w.maxTries, w.tries + (next ? 1 : 0))} / {w.maxTries}회차</span></div>
          <h3>{next ? (active ? "실행 중인 질의" : "다음 질의") : "최근 질의"}</h3><p className="inv-query">{query?.q || "기록된 질의 없음"}</p><div className="inv-source">{query?.src || "출처 미지정"}</div>
          <div className="inv-controls">{w.status === "review" && w.candidate ? <><blockquote>“{w.candidate.quote}”</blockquote><button className="btn sm primary" data-adopt={w.id} onClick={() => adopt(w)}>근거 채택</button><button className="btn sm" data-reject={w.id} onClick={() => reject(w)}>제외</button></> : runBtn(w, true)}</div></section>
          <section className="inv-history"><div className="inv-label"><h3>실행 기록</h3><span>확인 문서 <b>{scanned.toLocaleString()}</b> · 발견 후보 <b>{history.filter((x: Any) => x.hit).length}</b></span></div>
            {entries.length ? <ol>{entries.map((e: Any, k: number) => <li key={k}>{e.t}</li>)}</ol> : <p className="muted">조사를 실행하면 질의와 확인 결과가 여기에 쌓입니다.</p>}</section></div>
      </section>
    );
  };
  const detail = (t?: Any) => {
    if (!t) return <section className="panel task-detail"><div className="empty"><span className="tf" aria-hidden="true">👆</span>카드를 고르면 조사 이유, 실행한 질의, 찾은 것과 찾지 못한 것이 여기에 나타납니다.</div></section>;
    const before = t.pid ? judgePrediction(t.pid) : null, c = t.claim ? judgeClaim(t.claim) : null;
    return (
      <section className="panel task-detail">
        <div className="panel-h"><h3><span className="tf" aria-hidden="true">🔬</span>{t.title}</h3><span className="hint">{target(t)}</span>
          <div className="right">{t.pid && <button className="btn sm" data-go="field" onClick={() => nav("/field")}>현장 변화에서 보기</button>}{t.claim && <button className="btn sm" data-go="review" onClick={() => nav("/review")}>심사대에서 보기</button>}</div></div>
        <div className="panel-b task-progress-detail">{progress(t)}</div><div className="panel-b td-grid">
          <div><dl className="task-kv"><dt>현재 상태</dt><dd>{t.have}</dd><dt>부족한 증거</dt><dd>{t.missing}</dd><dt>다음 행동</dt><dd>{t.action}</dd><dt>종료 조건</dt><dd>{t.stop}</dd></dl>
            <h4 style={{ fontSize: "13.5px", marginBottom: 6 }}>이 출처를 조사하는 이유</h4><p className="small">{t.why}</p>
            <h4 style={{ fontSize: 13, margin: "14px 0 6px" }}>실행 계획</h4>
            {t.queries.length ? t.queries.map((x: Any, i: number) => <div key={i} className="qrow"><div><b className="num">{i + 1}회차</b> {x.q}<div className="xs muted">{x.src}</div></div>
              <span className={"st " + (i < t.tries ? x.hit ? "ok" : "gap" : "plain")}>{i < t.tries ? x.hit ? "발견" : "찾지 못함" : "대기"}</span></div>) : <p className="small muted">실행할 질의가 없습니다.</p>}
            <p className="xs muted" style={{ marginTop: 10 }}>찾지 못한 경우도 기록합니다. {t.maxTries}회 안에 찾지 못하면 보류로 넘기고 ‘찾지 못함’을 판단 근거에 남깁니다.</p></div>
          <div><h4 style={{ fontSize: 13, marginBottom: 6 }}>실행 기록</h4>
            <ul className="runlog" id="runlog" ref={(el) => { if (el) el.scrollTop = el.scrollHeight; }}>{t.log.length ? t.log.map((l: Any, k: number) => <li key={k} className={l.cls}>{l.t}</li>) : <li>아직 실행하지 않았습니다.</li>}</ul>
            {t.status === "review" && t.candidate && <div className="cand-box"><div className="row"><span className="ai-badge">AI 제안</span><span className="st ok">맞음</span><span className="xs muted">{t.candidate.aiWhy}</span></div>
              <p className="small" style={{ margin: "8px 0" }}>“{t.candidate.quote}”</p><div className="xs muted">{t.candidate.date.replaceAll("-", ".")} · {t.candidate.entity}</div>
              <div className="row" style={{ marginTop: 10 }}><button className="btn sm primary" data-adopt={t.id} onClick={() => adopt(t)}>근거 채택</button><button className="btn sm" data-reject={t.id} onClick={() => reject(t)}>제외</button></div></div>}
            <div style={{ marginTop: 12 }} className="small"><b>지금의 판단</b> · {before ? `${before.verdict} (독립 주체 ${before.indep}곳)` : ""}{c && <>{before && <br />}주장: {c.verdict} — {c.why}</>}</div></div>
        </div>
      </section>
    );
  };
  const onCard = (id: string) => ({ onClick: (e: React.MouseEvent) => { if (!(e.target as Element).closest("[data-run]")) pick(id); }, onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter" && e.target === e.currentTarget) pick(id); } });
  return <>
    {workspace()}
    <section className="panel" style={{ marginBottom: 16 }}>
      <div className="toolbar">
        <div className="seg" role="group" aria-label="보기 방식">{[["kanban", "칸반"], ["list", "목록"]].map(([v, n]) => <button key={v} data-tv={v} aria-pressed={st.taskView === v} onClick={() => { st.taskView = v; emit(); }}>{n}</button>)}</div>
        <input className="search" id="tQ" style={{ width: 220 }} placeholder="과제·대상 찾기" value={st.taskQ} aria-label="과제 찾기" onChange={(e) => { st.taskQ = e.target.value; emit(); }} />
        <select className="sel" id="tPri" aria-label="우선순위" value={st.taskPri} onChange={(e) => { st.taskPri = e.target.value; emit(); }}>{[["전체", "우선순위 전체"], ["hi", "높음"], ["mid", "보통"], ["lo", "낮음"]].map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select>
        <span className="sp" /><button className="btn navy" id="gen" onClick={generate}><span className="tf" aria-hidden="true">✨</span>부족한 근거에서 과제 만들기</button>
      </div>
      <p className="small muted sep" style={{ padding: "12px 16px 14px" }}><b>기록된 행동 재생 · 실제 외부 검색은 실행하지 않습니다.</b><br />에이전트는 판단마다 <b style={{ color: "var(--navy)" }}>부족한 증거</b>를 찾고, 그 증거를 확인할 수 있는 출처에 질의를 만들어 실행해요. 찾으면 사람이 채택하고, 정해진 횟수 안에 못 찾으면 ‘찾지 못함’을 남기고 보류해요.</p>
    </section>
    {st.taskView === "list" ? (
      <section className="panel"><div className="tbl-wrap" style={{ borderTop: 0 }}><table className="t">
        <thead><tr><th>과제</th><th>대상</th><th>상태</th><th>우선순위</th><th>조사</th><th>담당</th><th></th></tr></thead>
        <tbody>{items.length ? items.map((t) => { const [c, n] = ST[t.status]; return (
          <tr key={t.id} className={"click " + (st.taskSel === t.id ? "sel" : "")} data-tsel={t.id} {...onCard(t.id)}>
            <td><b style={{ color: "var(--navy)", fontWeight: 650 }}>{t.title}</b><div className="xs muted">{t.missing}</div></td><td><span className="meta-text">{target(t)}</span></td>
            <td><span className={"st " + c}>{n}</span></td><td>{priBadge(t)}</td><td style={{ whiteSpace: "nowrap" }}>{tries(t)}</td><td>{owner(t)}</td><td className="n">{runBtn(t)}</td></tr>); })
          : <tr><td colSpan={7}><div className="empty"><span className="tf" aria-hidden="true">🫥</span>조건에 맞는 과제가 없어요.</div></td></tr>}</tbody></table></div></section>
    ) : (
      <div className="board">{COLS.map(([k, n, col]: string[]) => { const list = items.filter((t) => k === "done" ? t.status === "done" || t.status === "hold" : t.status === k); return (
        <div key={k} className="col"><div className="col-h"><span className="dotc" style={{ background: col }} />{n}<span className="c"><Count k={"tasks.column." + k} v={counts[k]} /></span>
          {k === "todo" && <button className="add" data-gen aria-label="부족한 근거에서 과제 만들기" title="부족한 근거에서 과제 만들기" onClick={generate}>+</button>}</div>
          {list.length ? list.map((t) => { const [c, sn] = ST[t.status]; return (
            <article key={t.id} className={"task " + (st.running === t.id ? "is-agent-running" : "") + " " + (st.taskSel === t.id ? "sel" : "")} data-tsel={t.id} tabIndex={0} aria-label={t.title} {...onCard(t.id)}>
              <div className="row">{priBadge(t)}<span className="meta-text">{target(t)}</span>{t.status === "hold" && <span className={"st " + c}>{sn}</span>}</div>
              <h4>{t.title}</h4><p className="desc">{t.missing}</p><div className="next"><span className="tf" aria-hidden="true">🧭</span><span>{t.action}</span></div>
              {progress(t)}<div className="task-foot">{owner(t)}{tries(t)}<span className="sp" />{runBtn(t)}</div></article>); })
            : <div className="empty" style={{ padding: "20px 6px" }}>비어 있음</div>}
        </div>); })}</div>
    )}
    {detail(sel)}
  </>;
}

export default function Tasks({ ctx }: { ctx: Ctx }) {
  useEmit(); data(ctx.A);
  const flowSteps: string[] = ctx.A.flowSteps;
  useEffect(() => {
    if (!st.playing) return;
    const t = setInterval(() => { st.flowStep++; if (st.flowStep === 7) st.playing = false; emit(); }, 3200);
    return () => clearInterval(t);
  }, [st.playing]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { st.playing = false; }, []); // 화면을 떠나면 재생 중지 (목업 current!=='tasks')
  const go = (n: number) => { st.playing = false; st.flowStep = n; emit(); };
  const showAgent = () => requestAnimationFrame(() => { const p = document.querySelector<HTMLElement>(".investigation"); p?.focus({ preventScroll: true }); p?.scrollIntoView({ block: "start", behavior: "instant" }); });
  if (st.oldTasks) return <>
    <button className="btn flow-switch" id="flowBack" onClick={() => { st.oldTasks = false; emit(); }}>← 약신호 탐지 절차로</button>
    <Board A={ctx.A} showAgent={showAgent} />
  </>;
  const [title, description, output] = METHOD_STEPS[st.flowStep], step = st.flowStep;
  return <>
    <section className="flow-top"><div className="flow-title"><div><h2>약신호를 찾는 방법</h2><p>수집부터 검증까지 각 단계에서 무엇을 확인하고 어떤 기록을 남기는지 살펴봅니다.</p></div><Link className="btn" to="/candidates">후보별 선정 근거 보기 →</Link></div></section>
    <div className="flow-work"><nav className="panel flow-nav" aria-label="조사 단계">{flowSteps.map((s, j) => <button key={j} data-fstep={j} aria-current={j === step ? "step" : undefined} onClick={() => go(j)}><small>{String(j + 1).padStart(2, "0")}</small>{s}</button>)}</nav>
      <section className="panel flow-detail"><div className="flow-line"><b>{String(step + 1).padStart(2, "0")} / 08</b><span>{flowSteps[step]}</span></div><h3>{title}</h3><p className="flow-lead">{description}</p>
        <div className="flow-note"><h4>이 단계에서 남기는 기록</h4><p>{output}</p></div>
        <div className="flow-controls"><button className="btn" id="flowPrev" disabled={step === 0} onClick={() => go(step - 1)}>이전</button><button className="btn primary" id="flowNext" disabled={step === 7} onClick={() => go(step + 1)}>다음 단계</button>
          <button className="btn" id="flowPlay" onClick={() => { if (st.playing) st.playing = false; else { if (st.flowStep === 7) st.flowStep = 0; st.playing = true; } emit(); }}>{st.playing ? "재생 중지" : "과정 재생"}</button></div></section></div>
    <button className="btn flow-switch" id="legacyBoard" onClick={() => { st.playing = false; st.oldTasks = true; emit(); }}>기존 조사 과제 보드 열기</button>
  </>;
}
