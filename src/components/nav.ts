// 목업의 NAV 구성 + 제안서 [그림 3]의 PST 네트워크 메뉴
export const NAV: { group: string; items: { path: string; label: string; icon: string; q: string }[] }[] = [
  { group: "현장 변화", items: [
    { path: "/overview", label: "후보 현황", icon: "🗂️", q: "지금 근거가 쌓이고 있는 기술 후보는 무엇인가?" },
    { path: "/candidates", label: "미래 기술 탐지", icon: "📈", q: "언급량이 아니라 무엇이 달라졌는가로 후보를 고른다." },
    { path: "/field", label: "예측 이후의 현장", icon: "🔭", q: "기관이 예측한 기술은 이후 현장에서 어떻게 이어졌나?" },
    { path: "/map", label: "신호 발견 지도", icon: "🗺️", q: "어떤 분야·출처에서 신호가 새로 나타나는가?" },
    { path: "/pst", label: "PST 네트워크", icon: "🕸️", q: "목적·문제·해결·기술이 어떻게 이어져 있는가?" },
    { path: "/ask", label: "물어보기", icon: "💬", q: "근거가 도달한 단계만큼만 대상별로 답한다." },
  ]},
  { group: "근거와 검증", items: [
    { path: "/review", label: "근거 심사대", icon: "🕵️", q: "에이전트가 걸러 둔 근거를 사람이 채택·제외한다." },
    { path: "/replay", label: "시점 재생실", icon: "⏪", q: "그 시점에 알 수 있던 자료만으로 판단을 다시 본다." },
  ]},
  { group: "조사 작업", items: [
    { path: "/tasks", label: "다음 조사 작업대", icon: "🧩", q: "근거가 부족한 후보를 에이전트가 어떻게 더 조사했나?" },
  ]},
  { group: "참고", items: [
    { path: "/method", label: "방법론·검증 기록", icon: "📐", q: "자료, 처리 단계, 과거 시점 시험 결과" },
  ]},
];
export const ALL_ITEMS = NAV.flatMap((g) => g.items.map((i) => ({ ...i, group: g.group })));
