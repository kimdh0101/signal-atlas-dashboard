// 오른쪽 아래 물어보기: 동그란 버튼으로 작은 대화 창을 켜고 끈다
import { useEffect } from "react";
import type { Ctx } from "./core";
import Ask from "./pages/Ask";
import { openChat, setS, useS } from "./store";

export default function ChatDock({ ctx }: { ctx: Ctx }) {
  const s = useS(), open = s.chat && s.concept >= 0;
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setS({ chat: false }); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);
  return (
    <>
      {open && <div className="chat-dock" id="chat-dock" role="dialog" aria-label="글로사에게 물어보기">
        <button type="button" className="dock-close" aria-label="물어보기 닫기" onClick={() => setS({ chat: false })}>×</button>
        <Ask ctx={ctx} dock />
      </div>}
      <button type="button" className="chat-fab" aria-label={open ? "물어보기 닫기" : "물어보기 열기"} aria-expanded={open} aria-controls="chat-dock" title="글로사에게 물어보기"
        onClick={() => (open ? setS({ chat: false }) : openChat())}>
        {open
          ? <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
          : <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M7 4h10a4 4 0 0 1 4 4v6a4 4 0 0 1-4 4H10l-6 3v-4.4A4 4 0 0 1 3 14V8a4 4 0 0 1 4-4Z" /><path d="M8 11h.1m3.9 0h.1m3.9 0h.1" strokeWidth="2.6" /></svg>}
      </button>
    </>
  );
}
