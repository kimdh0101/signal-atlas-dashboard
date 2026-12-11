// 관람 모드 (QR 접속용 휴대폰 화면). 데스크톱과 스타일이 섞이지 않도록 따로 불러온다
import { Navigate, Route, Routes } from "react-router-dom";
import MobileLayout from "./components/MobileLayout";
import { useAtlas } from "./lib/useAtlas";
import Overview from "./pages/Overview";
import CandidateDetail from "./pages/CandidateDetail";
import Ask from "./pages/Ask";
import Replay from "./pages/Replay";
import About from "./pages/About";

export default function MobileApp() {
  const data = useAtlas();
  return (
    <MobileLayout>
      {!data ? <div className="loading">자료를 불러오는 중…</div> : (
        <Routes>
          <Route path="/m" element={<Ask d={data} viewer />} />
          <Route path="/m/c" element={<Overview d={data} viewer />} />
          <Route path="/m/c/:idx" element={<CandidateDetail d={data} viewer />} />
          <Route path="/m/replay" element={<Replay d={data} />} />
          <Route path="/m/about" element={<About d={data} />} />
          <Route path="*" element={<Navigate to="/m" replace />} />
        </Routes>
      )}
    </MobileLayout>
  );
}
