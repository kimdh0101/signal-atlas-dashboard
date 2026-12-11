import { useSearchParams } from "react-router-dom";
import { Panel } from "../components/ui";

/** [그림 3] 3D PST 네트워크. 목업에 들어 있던 독립 문서를 띄운다 (public/pst-network.html).
 *  ?node=번호 를 주면 그 노드를 선택한 채로 열린다 (후보 상세에서 연결). */
export default function PstNetwork() {
  const [sp] = useSearchParams();
  const node = sp.get("node") ?? "-1";
  const src = `${import.meta.env.BASE_URL}pst-network.html?node=${encodeURIComponent(node)}`;
  return (
    <Panel className="flush" title="PST 3D 네트워크" sub="시범 288개 조각 중 243개에서 뽑은 항목 722개 · 방향 있는 관계 382개 · 공동 출현 쌍 699개"
      right={<a className="btn sm" href={src} target="_blank" rel="noreferrer">새 창 ↗</a>}>
      <iframe key={src} className="pst-frame" src={src} title="PST 3D 네트워크" />
    </Panel>
  );
}
