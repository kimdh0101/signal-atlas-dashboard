import { useEffect } from "react";
import { Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import Layout from "./components/Layout";
import MobileLayout from "./components/MobileLayout";
import { useAtlas } from "./lib/useAtlas";
import Overview from "./pages/Overview";
import CandidateDetail from "./pages/CandidateDetail";
import Candidates from "./pages/Candidates";
import Field from "./pages/Field";
import SignalMap from "./pages/SignalMap";
import PstNetwork from "./pages/PstNetwork";
import Ask from "./pages/Ask";
import Review from "./pages/Review";
import Replay from "./pages/Replay";
import Tasks from "./pages/Tasks";
import Method from "./pages/Method";
import About from "./pages/About";

export default function App() {
  const data = useAtlas();
  const loc = useLocation();
  const nav = useNavigate();
  // 첫 화면을 휴대폰으로 열면 관람 모드로 보낸다 (QR 주소에 #/m 을 빠뜨려도 동작)
  useEffect(() => {
    if ((loc.pathname === "/" || loc.pathname === "") && window.innerWidth < 768) nav("/m", { replace: true });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const loading = <div className="loading">자료를 불러오는 중…</div>;

  if (loc.pathname === "/m" || loc.pathname.startsWith("/m/")) {
    return (
      <MobileLayout>
        {!data ? loading : (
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

  return (
    <Layout data={data}>
      {!data ? loading : (
        <Routes>
          <Route path="/" element={<Navigate to="/overview" replace />} />
          <Route path="/overview" element={<Overview d={data} />} />
          <Route path="/overview/:idx" element={<CandidateDetail d={data} />} />
          <Route path="/candidates" element={<Candidates d={data} />} />
          <Route path="/field" element={<Field d={data} />} />
          <Route path="/map" element={<SignalMap d={data} />} />
          <Route path="/pst" element={<PstNetwork />} />
          <Route path="/ask" element={<Ask d={data} />} />
          <Route path="/review" element={<Review d={data} />} />
          <Route path="/replay" element={<Replay d={data} />} />
          <Route path="/tasks" element={<Tasks d={data} />} />
          <Route path="/method" element={<Method d={data} />} />
          <Route path="*" element={<Navigate to="/overview" replace />} />
        </Routes>
      )}
    </Layout>
  );
}
