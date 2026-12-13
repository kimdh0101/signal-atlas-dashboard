import { Link } from "react-router-dom";
import type { AtlasData } from "../lib/types";
import { publicGate, STAGE_LADDER } from "../lib/expression";
import { useGate } from "../atlas/useGate";
import { Panel, fmt } from "../components/ui";

/** 관람 모드 소개 화면: 제안서 1)의 요약 */
export default function About({ d }: { d: AtlasData }) {
  const gate = useGate();
  const pass = d.pack.cards.filter((c) => publicGate(c, gate(c)).pass).length;
  return (
    <>
      <Panel title="시그널 아틀라스란?">
        <p>새 기술이 현장에 먼저 남기는 흔적을 찾아 근거를 확인하고, 필요한 사람에게 알려 주는 AI 에이전트예요.</p>
        <p className="note">2026 제2회 충청권 SW중심대학 인공지능 활용 아이디어 공모전 · KISTI 주제 ① 에이전트 기반 미래기술 탐지·분석</p>
      </Panel>
      <div className="m-steps">
        <div><b>🔍 찾는다</b><p>{Object.keys(d.pack.coverage).length}종 출처의 관측 기록 {fmt(d.pack.full)}건에서 빠르게 늘거나 새로 짝지어진 기술을 후보로 올려요.</p></div>
        <div><b>🕵️확인한다</b><p>분석자가 원문으로 확인한 독립 기관 3곳 이상, 출처 2종 이상, 실증 이상 근거 1건 이상을 따져요. 마지막 확정은 사람이 해요.</p></div>
        <div><b>📣 전달한다</b><p>학생·시민·정책 담당자에 맞춰 설명하고, 근거가 도달한 단계보다 강한 표현은 쓰지 않아요.</p></div>
      </div>
      <Panel title="근거 단계에 따른 표현 상한">
        <ol className="m-ladder">{STAGE_LADDER.map((l) => <li key={l.stage}><span>{l.stage}</span><b>{l.word}</b></li>)}</ol>
      </Panel>
      <div className="stats">
        <div className="stat"><span>기술 후보</span><b>{d.pack.concepts}개</b></div>
        <div className="stat"><span>자동 공개 기준 통과</span><b>{pass}개</b></div>
      </div>
      <Link to="/m" className="btn primary block">직접 물어보기 →</Link>
      <p className="note" style={{ textAlign: "center" }}>업데이트 {__BUILD_DATE__}</p>
    </>
  );
}
