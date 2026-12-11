import Shell from "./atlas/Shell";
import { useCtx } from "./atlas/useCtx";
import AtlasRoutes from "./atlas/AtlasRoutes";

export default function DesktopApp() {
  const ctx = useCtx();
  return <Shell ctx={ctx}>{ctx ? <AtlasRoutes ctx={ctx} /> : <div className="loading">자료를 불러오는 중…</div>}</Shell>;
}
