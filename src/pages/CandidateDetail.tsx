import { Link, useParams } from "react-router-dom";
import { useState } from "react";
import { docSources, pageviews, type AtlasData } from "../lib/types";
import { publicGate, STAGE_LADDER } from "../lib/expression";
import { useGate } from "../atlas/useGate";
import { saveDecision } from "../lib/data";
import { Badge, Panel, fmt } from "../components/ui";
import { HBars } from "../components/charts";

const PST_LABEL = { PURPOSE: "목적", PROBLEM: "문제", SOLUTION: "해결", TECHNOLOGY: "기술" } as const;
const VERDICTS: [string, string, boolean][] = [["O", "사례와 맞는 근거", true], ["△", "애매·원문 확인 필요", false], ["X", "제외 (혼입·주제 무관)", false]];
const ROLE_LABEL: Record<string, string> = { DISCUSSED: "논의", PROPOSED: "제안", IN_DEVELOPMENT: "개발 중", IMPLEMENTED: "구현", COMPARED: "비교", REQUIRED: "요구" };

/** [그림 4](나) 후보 상세 */
export default function CandidateDetail({ d, viewer = false }: { d: AtlasData; viewer?: boolean }) {
  const { idx } = useParams();
  const c = d.pack.cards[Number(idx)];
  const [saved, setSaved] = useState("");
  const gate = useGate();
  const home = viewer ? "/m/c" : "/overview";
  if (!c) return <Panel title="후보를 찾을 수 없습니다"><Link to={home}>후보 목록으로</Link></Panel>;
  const g = publicGate(c, gate(c));
  const pv = pageviews(c);
  const cs = d.cases?.[c.concept];
  const srcRows = docSources(c).filter(([, s]) => s.n > 0).sort((a, b) => b[1].n - a[1].n)
    .map(([k, s]) => ({ label: k, value: s.n, note: `주체 ${s.actors}` }));

  const decide = async (verdict: string) => {
    const where = await saveDecision({ target: `card:${c.concept}`, kind: "publish", verdict });
    setSaved(`${verdict} — ${where === "supabase" ? "DB에 기록됨" : "이 브라우저에만 저장됨"}`);
  };

  return (
    <>
      <div className="detail-head">
        <Link to={home} className="back">← 후보 목록</Link>
        <h2>{c.concept}</h2><Badge>{c.domain}</Badge>
        <span className="sp" />
        <Badge tone={g.pass ? "ok" : "warn"}>{g.pass ? "자동 기준 통과 · 공개 전 미리보기" : "공개 기준 미달"}</Badge>
      </div>
      <div className="grid-2">
        <Panel title="공개 기준 판정" sub="세 기준을 모두 넘고 분석자가 확정해야 외부에 전달됩니다.">
          <ul className="checks">{g.checks.map((x) => <li key={x.label} className={x.ok ? "ok" : "no"}>{x.ok ? "✔" : "✖"} {x.label} <b>{x.value}</b></li>)}</ul>
          {!viewer && <div className="row gap">
            <button className="btn primary" disabled={!g.pass} onClick={() => decide("공개 승인")}>공개 승인</button>
            <button className="btn" onClick={() => decide("보류")}>보류</button>
          </div>}
          {saved && <p className="note">{saved}</p>}
        </Panel>
        <Panel title="근거 단계와 표현 상한" sub="근거가 도달한 단계보다 강한 표현은 쓰지 않습니다 (제안서 표 4).">
          <ol className="ladder">{STAGE_LADDER.map((l, i) => (
            <li key={l.stage} className={i === g.cap.level ? "on" : i < g.cap.level ? "past" : ""}><span>{l.stage}</span><b>{l.word}</b></li>
          ))}</ol>
          <p className="note">다음에 필요한 근거: <b>{c.next_evidence_needed || "—"}</b></p>
        </Panel>
      </div>
      <Panel title="단계 근거" sub="원문 링크가 붙은 근거만 단계 판정에 씁니다. '분석자 확인'은 사람이 원문을 열어 확인하고 추가한 근거입니다.">
        <table className="tbl"><thead><tr><th>날짜</th><th>단계</th><th>행동</th><th>내용</th><th>발표 주체</th></tr></thead>
          <tbody>{c.stage_evidence.map((s, i) => (
            <tr key={i}><td>{s.date}</td><td><Badge>{s.stage}</Badge></td><td>{s.action}</td><td>{s.claim}</td>
              <td><a href={s.url} target="_blank" rel="noreferrer">{s.publisher} ↗</a>{s.added ? <><br /><Badge tone="info">분석자 확인{s.checked_by ? ` · ${String(s.checked_by)}` : ""}</Badge></> : null}</td></tr>
          ))}</tbody></table>
        {!c.stage_evidence.length && <p className="note">단계 근거가 아직 없습니다. 이 후보는 '언급' 수준으로만 전달합니다.{cs ? " 원본 작업물에도 단계 판정은 없고, 아래 원문 근거 문서만 있습니다." : ""}</p>}
      </Panel>
      {cs && <Panel title={`원본 사례 근거 · ${cs.case}`} sub={`${cs.title} — 관련 문서 ${fmt(cs.docs_core)}건, 그중 핵심 표현 ${fmt(cs.docs_focus)}건. 원본 작업물(08_사례_기술발견)에서 옮겼습니다.`}>
        <table className="tbl"><thead><tr><th>시점</th><th>출처</th><th>내용</th></tr></thead>
          <tbody>{cs.flow.map((f, i) => <tr key={i}><td>{f.when}</td><td>{f.source}</td><td>{f.content}</td></tr>)}</tbody></table>
        {cs.roles_change && <p className="note">기술 역할 변화: {cs.roles_change}</p>}
        {cs.interpretation && <p className="note">해석: {cs.interpretation}</p>}
        {cs.limits && <p className="note">한계: {cs.limits}</p>}
        {VERDICTS.map(([v, label, open]) => {
          const list = cs.evidence.filter((e) => (e.verdict ?? "△") === v);
          if (!list.length) return null;
          return <details key={v} className="case-docs" open={open && list.length <= 8}>
            <summary><Badge tone={v === "O" ? "ok" : v === "X" ? "warn" : "plain"}>{v}</Badge> {label} {list.length}건</summary>
            <ul className="examples">{list.map((e) => (
              <li key={e.url + e.date}><time>{e.date}</time> <Badge tone="plain">{e.source}</Badge> <a href={e.url} target="_blank" rel="noreferrer">{e.title || e.actor}</a> <small>{e.actor}</small>
                {e.suspect && <> <Badge tone="warn">혼입 의심</Badge></>}
                {e.reason && <div className="verdict-why">판정 이유: {e.reason}{e.human ? ` · 검수자 확정 ${e.human}` : ""}{e.memo ? ` · ${e.memo}` : ""}</div>}
                {e.snippet && <blockquote>{e.snippet.length > 220 ? e.snippet.slice(0, 220) + "…" : e.snippet}</blockquote>}</li>
            ))}</ul>
          </details>;
        })}
        <p className="note">O·△·X는 근거가 이 사례와 맞는지에 대한 에이전트 판정이에요(검수표 1_사례근거). 검수표 규칙상 사람이 동의하면 검수자 칸을 비워 둬요. 단계(언급·전망·실증) 판정은 아니에요.</p>
        <p className="note">구조화(목적·문제·해결·기술)는 로컬 LLM 결과이며 사람이 검수하지 않았습니다. 단계 판정에는 쓰지 않습니다.</p>
      </Panel>}
      <div className="grid-2">
        <Panel title="출처별 관측" sub="문서 수 (주체 수). 위키 조회수는 문서가 아니라 따로 표시합니다."><HBars rows={srcRows} />
          {pv && <p className="note">참고: 위키 조회수 {fmt(pv)}회 (관심도 지표, 공개 기준 계산에는 쓰지 않음)</p>}</Panel>
        <Panel title="출처 이동 타임라인" sub="각 출처에 처음 나타난 날짜 순서">
          <ol className="timeline">{c.first_seen_order.map(([dt, s]) => (
            <li key={s}><time>{dt}</time><span>{s}</span>{c.reach3[s] && <small>누적 3건 도달 {c.reach3[s]}</small>}</li>
          ))}</ol>
        </Panel>
      </div>
      <Panel title="PPSTE 맥락" right={c.node >= 0 && !viewer ? <Link className="btn sm" to={`/pst?node=${c.node}`}>PST 네트워크에서 보기 →</Link> : undefined} sub={`구조화 항목 ${fmt(c.structured_items)}개 · 기술 역할 ${Object.entries(c.technology_roles).map(([k, v]) => `${ROLE_LABEL[k] ?? k} ${v}`).join(" · ")}`}>
        <div className="pst-cols">{(Object.keys(PST_LABEL) as (keyof typeof PST_LABEL)[]).map((k) => (
          <div key={k} className={"pst-col " + k.toLowerCase()}><h4>{PST_LABEL[k]}</h4>
            <ul>{(c.pst[k] ?? []).slice(0, 5).map((t, i) => <li key={i}>{t}</li>)}</ul>
            {!(c.pst[k]?.length) && <small>추출 항목 없음</small>}
          </div>
        ))}</div>
      </Panel>
      <Panel title="출처별 원문 예시">
        <ul className="examples">{docSources(c).flatMap(([k, s]) => (s.examples ?? []).slice(0, 1).map((e) => (
          <li key={k + e.url}><Badge tone="plain">{k}</Badge> <time>{e.date}</time> <a href={e.url} target="_blank" rel="noreferrer">{e.title.trim()}</a> <small>{e.actor}</small></li>
        )))}</ul>
      </Panel>
    </>
  );
}
