import type { AtlasData } from "../lib/types";
import { Panel, Stat, fmt, pct } from "../components/ui";
import { HBars } from "../components/charts";

// 제안서 [그림 2] 아틀라스 아키텍처의 처리 순서
const STEPS = [
  ["01 수집·정규화", "메뉴와 반복 문구를 걷어 내고 본문만 남김"],
  ["02 계층형 임베딩", "상시 경량 모델 + 정밀 대형 모델"],
  ["03 기술 용어 추출", "복합 순위 · 기술 용어 판별"],
  ["04 PPSTE 구조화", "목적·문제·해결·기술 + 근거, 코드 검증"],
  ["05 개념 정리·사건 연결", "같은 개념·같은 사건 묶기 (세대 다른 기술은 분리)"],
  ["06 월별 관측", "기술 × 출처 × 월 관측표"],
  ["07 약신호 후보 탐지", "A 가속도 · B 새로운·희소 맥락 · C 사건·출처 변화"],
  ["08 다중 근거 평가", "지지·반대·불확실성, 매월 과거 시점 재평가"],
];

export default function Method({ d }: { d: AtlasData }) {
  const { corpus, clean, qa, net, primary } = d.pack;
  const docs = Object.entries(corpus.documents_by_source as Record<string, number>).map(([k, v]) => ({ label: k.replace("5채널관측DB:", ""), value: v }));
  return (
    <>
      <div className="stats">
        <Stat label="수집 문서" value={fmt(corpus.documents)} note="2021.11 – 2026.10" />
        <Stat label="조각(청크)" value={fmt(corpus.chunks)} note={`조각당 최대 ${fmt(corpus.chunk_char_cap)}자`} />
        <Stat label="정제로 걷어 낸 분량" value={pct(clean.removed_share)} note={clean.cleaning} />
        <Stat label="인용 일치율" value={pct(qa.A.quote_exact_match_rate, 2)} note="LLM 구조화 결과를 코드로 검사" />
      </div>
      <Panel title="처리 단계" sub="원문은 바꾸지 않고 해석만 버전으로 관리합니다.">
        <ol className="steps">{STEPS.map(([a, b]) => <li key={a}><b>{a}</b><span>{b}</span></li>)}</ol>
      </Panel>
      <div className="grid-2">
        <Panel title="출처별 문서 수"><HBars rows={docs} /></Panel>
        <Panel title="PST 네트워크 시범 결과">
          <dl className="kv">
            <dt>사용 조각</dt><dd>{net.records_used} / {net.records}</dd>
            <dt>항목(노드)</dt><dd>{fmt(net.nodes)} — {Object.entries(net.nodes_by_category).map(([k, v]) => `${k} ${v}`).join(", ")}</dd>
            <dt>방향 있는 관계</dt><dd>{net.typed_relation_edges}</dd>
            <dt>공동 출현 쌍</dt><dd>{net.cocontext_pairs}</dd>
            <dt>연결 요소</dt><dd>{net.components}개 (같은 개념 묶기 후 87개)</dd>
          </dl>
        </Panel>
      </div>
      <Panel title="이번 구현의 실행 방식" sub="공모전 시연은 GPU 없이 무료 범위에서 돌립니다.">
        <dl className="kv">
          <dt>제안서 실험</dt><dd>임베딩 {primary.primary}(정밀) · {primary.term_model}(상시), 구조화 {String(qa.model).split(" (")[0]} — 이미 계산된 결과를 데이터로 사용</dd>
          <dt>대시보드</dt><dd>React + 서버리스 정적 배포, 데이터는 Supabase 무료 플랜</dd>
          <dt>에이전트</dt><dd>기본은 규칙 기반(비용 0원). 필요할 때만 외부 LLM을 연결하는 선택 모드</dd>
          <dt>검증</dt><dd>인용과 관계 방향은 LLM의 보고가 아니라 코드로 검사</dd>
        </dl>
      </Panel>
    </>
  );
}
