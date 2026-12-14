// 데스크톱 화면 경로 (목업의 #/화면/번호 구조와 같게)
import { useEffect } from "react";
import { Navigate, Route, Routes, useParams } from "react-router-dom";
import type { Ctx } from "./core";
import { setS, S, openChat } from "./store";
import Overview, { Catalog } from "./pages/Overview";
import Detail from "./pages/Detail";
import { Network } from "./pages/Ask";
import Detection from "./pages/Detection";
import { MapView, Replay } from "./pages/Pack";
import Review from "./pages/Review";

/** 목업 route(): detail·network·ask·candidates 뒤의 번호를 선택 후보로 */
function Pick({ ctx, children }: { ctx: Ctx; children: JSX.Element }) {
  const { i } = useParams();
  const n = Number(i);
  if (i && /^\d+$/.test(i) && n < ctx.briefs.length && S.concept !== n) S.concept = n;
  useEffect(() => { if (i && /^\d+$/.test(i) && n < ctx.briefs.length) setS({ concept: n }); }, [i]); // eslint-disable-line
  return children;
}

/** 예전 #/ask 주소: 물어보기 창을 열고 종합 화면으로 */
function AskOpen() {
  const { i } = useParams();
  useEffect(() => { openChat(i && /^\d+$/.test(i) ? Number(i) : undefined); }, []); // eslint-disable-line
  return <Navigate to="/overview" replace />;
}

export default function AtlasRoutes({ ctx }: { ctx: Ctx }) {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/overview" replace />} />
      <Route path="/overview" element={<Overview ctx={ctx} />} />
      <Route path="/catalog/:sub?" element={<Catalog ctx={ctx} />} />
      <Route path="/priority" element={<Catalog ctx={ctx} />} />
      <Route path="/all" element={<Catalog ctx={ctx} />} />
      <Route path="/detail/:i" element={<Pick ctx={ctx}><Detail ctx={ctx} /></Pick>} />
      <Route path="/network/:i?" element={<Pick ctx={ctx}><Network ctx={ctx} /></Pick>} />
      <Route path="/ask/:i?" element={<AskOpen />} />
      <Route path="/candidates/:i?" element={<Pick ctx={ctx}><Detection ctx={ctx} /></Pick>} />
      <Route path="/field/*" element={<Navigate to="/catalog" replace />} />
      <Route path="/map" element={<MapView ctx={ctx} />} />
      <Route path="/review/:i?" element={<Review ctx={ctx} />} />
      <Route path="/replay/:sub?" element={<Replay ctx={ctx} />} />
      <Route path="/tasks/*" element={<Navigate to="/candidates" replace />} />
      <Route path="/method" element={<Navigate to="/replay/method" replace />} />
      <Route path="*" element={<Navigate to="/overview" replace />} />
    </Routes>
  );
}
