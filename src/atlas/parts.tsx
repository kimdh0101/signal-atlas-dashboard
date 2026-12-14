// 여러 화면이 함께 쓰는 조각 (목업의 tile·safeLink·choices·miniTrend·detailTrend·bindMonthly·historyMarkup)
import { useState, type ReactNode } from "react";
import { historyLabel, isLowerBound, isUrl, monthValues, nf, type AtlasExtra, type Any } from "./core";

export const Tile = ({ title, children, className = "", id }: { title: ReactNode; children?: ReactNode; className?: string; id?: string }) => (
  <section id={id} className={"panel obs-tile" + (className ? " " + className : "")}><h2>{title}</h2>{children}</section>
);
export const SafeLink = ({ url, label }: { url?: string; label: ReactNode }) =>
  isUrl(url) ? <a href={url} target="_blank" rel="noopener noreferrer">{label} ↗</a> : <>{label}</>;
export const Choices = ({ values }: { values: string[] }) => <>{values.map((v) => <option key={v} value={v}>{v}</option>)}</>;

let toastTimer = 0;
export function toast(msg: string) {
  const t = document.getElementById("toast"); if (!t) return;
  t.textContent = msg; t.classList.add("on");
  clearTimeout(toastTimer); toastTimer = window.setTimeout(() => t.classList.remove("on"), 2600);
}

export function MiniTrend({ A, name, src = -1 }: { A: AtlasExtra; name: string; src?: number }) {
  const vals = monthValues(A, name, src), max = Math.max(1, ...vals.filter((n): n is number => n !== null));
  let tail = "", path = "", connected = false;
  const dots = vals.map((v, i) => {
    const x = 12 + i * 20, y = v === null ? 39 : 39 - 30 * v / max;
    // 마지막 달(11월)은 20일까지의 부분 집계라 점선으로 잇는다
    if (v !== null) { if (i === 11 && connected) tail = "M212 " + (39 - 30 * (vals[10] as number) / max) + "L232 " + y; else path += (connected ? "L" : "M") + x + " " + y + " "; connected = true; } else connected = false;
    const lower = isLowerBound(A, name, src, i);
    const mark = lower ? <path d={`M${x} ${y - 3.6}l3.6 6h-7.2Z`} stroke="#8b672b" fill="var(--surface)" />
      : v === null ? <path d={`M${x - 3} 36l6 6m-6 0l6 -6`} stroke="var(--sub)" fill="none" />
        : <circle cx={x} cy={y} r={v ? 2.6 : 3.3} fill={v ? "#2c3584" : "var(--surface)"} stroke="#2c3584" strokeWidth="1.6" />;
    return <g key={i} data-month-value={v === null ? "missing" : v}><title>{`${A.monthlyActual.months[i]} · ${v === null ? "수집 자료 없음" : nf(v) + "건" + (lower ? " 이상" : "")}`}</title>{mark}</g>;
  });
  const area = path.split("M").filter(Boolean).map((seg) => { const pts = seg.trim().split(/L/).map((q) => q.trim().split(" ").map(Number)); const f = pts[0], l = pts[pts.length - 1]; return "M" + f[0] + " 39L" + pts.map((q) => q[0] + " " + q[1]).join("L") + "L" + l[0] + " 39Z"; }).join(" ");
  const label = A.monthlyActual.months.map((m, i) => m + " " + (vals[i] === null ? "미관측" : vals[i] + "건" + (isLowerBound(A, name, src, i) ? " 이상" : ""))).join(", ");
  return (
    <div className="monthly-trend"><small>월별 관측 건수 · {src < 0 ? "전체 출처" : A.monthlyActual.sources[src]}</small>
      <svg viewBox="0 0 244 49" role="img" aria-label={label}><defs><linearGradient id="mtmini" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3f4aa8" stopOpacity=".26" /><stop offset="1" stopColor="#3f4aa8" stopOpacity="0" /></linearGradient></defs><path d="M12 39H232" stroke="var(--line)" /><path d={area} fill="url(#mtmini)" stroke="none" /><path d={path} fill="none" stroke="#2c3584" strokeWidth="1.8" /><rect x="222" width="21" height="45" fill="#c78a19" opacity=".12" /><path d={tail} fill="none" stroke="#2c3584" strokeWidth="2" strokeDasharray="4 3" />{dots}</svg>
      <small className="trend-ticks"><span>25.12</span><span>26.06</span><span>26.11 (20일까지)</span></small></div>
  );
}

export function DetailTrend({ A, name, src = -1 }: { A: AtlasExtra; name: string; src?: number }) {
  const vals = monthValues(A, name, src), months = A.monthlyActual.months;
  const peak = Math.max(1, ...vals.filter((v): v is number => v !== null));
  const magnitude = 10 ** Math.floor(Math.log10(peak / 4));
  const step = Math.max(1, [1, 2, 2.5, 5, 10].map((n) => n * magnitude).find((n) => n >= peak / 4) ?? 1);
  const tick = Math.ceil(step), top = Math.ceil(peak / tick) * tick;
  const x = (i: number) => 42 + i * 43, y = (v: number) => 169 - 128 * v / top;
  const grid = Array.from({ length: top / tick + 1 }, (_, i) => {
    const value = i * tick, cy = y(value);
    return <g key={"g" + i}><line x1="35" x2="532" y1={cy} y2={cy} stroke="var(--line)" strokeDasharray={value ? "3 4" : "none"} /><text x="27" y={cy + 4} textAnchor="end" className="mt-axis">{nf(value)}</text></g>;
  });
  const segments: ReactNode[] = [], points: ReactNode[] = [];
  vals.forEach((v, i) => {
    const cx = x(i), lower = v !== null && isLowerBound(A, name, src, i), last = i === months.length - 1;
    const desc = months[i] + " · " + (v === null ? "수집 자료 없음" : nf(v) + "건" + (lower ? " 이상" : "")) + (last ? " · 20일까지" : "");
    const month = i === 0 || months[i].endsWith("-01") ? months[i].slice(2).replace("-", ".") : months[i].slice(-2);
    points.push(<text key={"m" + i} x={cx} y="190" textAnchor="middle" className="mt-axis">{month}</text>);
    if (v === null) { points.push(<g key={"p" + i}><title>{desc}</title><text x={cx} y="173" textAnchor="middle" fill="var(--sub)">×</text></g>); return; }
    const cy = y(v), prev = vals[i - 1];
    if (i && prev !== null && prev !== undefined) segments.push(<line key={"s" + i} x1={x(i - 1)} y1={y(prev)} x2={cx} y2={cy} stroke="#3f4aa8" strokeWidth="3" strokeDasharray={last ? "4 4" : undefined} />);
    const mark = lower ? <path d={`M${cx} ${cy - 5}l5 9h-10Z`} fill="var(--surface)" stroke="#99651b" strokeWidth="2" />
      : <circle cx={cx} cy={cy} r="4" fill={v ? "#2c3584" : "var(--surface)"} stroke="#2c3584" strokeWidth="2" />;
    points.push(<g key={"p" + i}><title>{desc}</title>{mark}<text x={cx} y={cy - 10} textAnchor="middle" className="mt-value">{nf(v)}{lower ? "+" : ""}</text></g>);
  });
  const first = vals.findIndex((v) => v !== null), last2 = vals.length - 1 - [...vals].reverse().findIndex((v) => v !== null);
  const area = first >= 0 && vals.every((v, i) => v !== null || i < first || i > last2) ? <path d={"M" + x(first) + " " + y(vals[first]!) + vals.slice(first + 1, last2 + 1).map((v, k) => " L" + x(first + 1 + k) + " " + y(v!)).join("") + " L" + x(last2) + " 169 L" + x(first) + " 169Z"} fill="url(#mtar)" /> : null;
  const legend = ["● 관측"].concat(vals.includes(0) ? ["○ 0건"] : [], vals.some((v, i) => v !== null && isLowerBound(A, name, src, i)) ? ["△ 최소 확인 건수 (+)"] : [], vals.includes(null) ? ["× 수집 자료 없음"] : []).join("　");
  return (
    <div className="monthly-trend mt-detail">
      <div className="mt-caption"><b>{src < 0 ? "전체 출처" : A.monthlyActual.sources[src]}</b><span>2025.12 – 2026.11</span></div>
      <div className="mt-scroll" tabIndex={0} aria-label="월별 관측량 그래프">
        <svg viewBox="0 0 544 202" role="img" aria-label={`${name} 월별 관측 건수. 월별 수치는 아래 표에서도 확인할 수 있음`}><text x="27" y="22" textAnchor="end" className="mt-axis">건</text><rect x="495" y="26" width="39" height="144" fill="#c78a19" opacity=".12" /><defs><linearGradient id="mtar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3f4aa8" stopOpacity=".38" /><stop offset="1" stopColor="#3f4aa8" stopOpacity="0" /></linearGradient></defs>{grid}{area}{segments}{points}</svg>
      </div>
      <div className="mt-key"><span>{legend}</span><span>11월은 20일까지 집계</span></div>
    </div>
  );
}

/** '월별 수치 · 출처 확인' 펼침 (목업 bindMonthly). 출처를 고르면 함께 놓인 그래프도 바뀐다 */
export function MonthDetails({ A, name, src, setSrc }: { A: AtlasExtra; name: string; src: number; setSrc: (n: number) => void }) {
  const [open, setOpen] = useState(false);
  const vals = monthValues(A, name, src);
  return (
    <details className="month-detail" onToggle={(e) => setOpen((e.currentTarget as HTMLDetailsElement).open)}>
      <summary>월별 수치 · 출처 확인</summary>
      <label>관측 출처 <select aria-label={`${name} 관측 출처`} value={src} onChange={(e) => setSrc(Number(e.target.value))}>
        <option value={-1}>전체 출처</option>{A.monthlyActual.sources.map((s, i) => <option key={s} value={i}>{s}</option>)}
      </select></label>
      <div className="month-values">{open && (
        <table className="t"><thead><tr><th>월</th><th>관측 건수</th><th>수집 출처</th></tr></thead><tbody>
          {A.monthlyActual.months.map((m, i) => {
            const collected = src < 0 ? A.monthlyActual.coverage.filter((row) => row[i] > 0).length : Number(A.monthlyActual.coverage[src][i] > 0);
            return <tr key={m}><td>{m}</td><td>{vals[i] === null ? "× 미관측" : nf(vals[i]!) + "건" + (isLowerBound(A, name, src, i) ? " 이상" : "")}</td><td>{collected}/{src < 0 ? A.monthlyActual.sources.length : 1}종</td></tr>;
          })}
        </tbody></table>
      )}</div>
    </details>
  );
}
/** 상세 화면의 큰 그래프 + 펼침 */
export function DetailMonthly({ A, name }: { A: AtlasExtra; name: string }) {
  const [src, setSrc] = useState(-1);
  return <><DetailTrend A={A} name={name} src={src} /><MonthDetails A={A} name={name} src={src} setSrc={setSrc} /></>;
}

export function HistoryMarkup({ h, compact = false }: { h: Any; compact?: boolean }) {
  const r = h.ref;
  const Ref = ({ x }: { x: Any }) => <SafeLink url={x.url} label={[x.date, x.actor || "원문"].join(" · ")} />;
  const summary = (
    <>
      <p><b>{historyLabel(h)}</b></p>
      {h.problem && <p><b>문제</b>　{h.problem}<br /><b>해결</b>　{h.solution}</p>}
      <p>{h.note}</p><p><Ref x={r} /></p>
    </>
  );
  if (compact) return summary;
  const t = h.additional;
  return (
    <>
      {summary}
      <blockquote>{r.text}<br /><small>{r.loc}</small></blockquote>
      {h.contrast && <><p>대조 기록 · <Ref x={h.contrast} /></p><blockquote>{h.contrast.text}</blockquote></>}
      <details><summary>과거 원문과 관측 범위</summary>
        <p>2021.11~2026.10 통합 관측 원장과 문서 본문 조각을 대조했음. 후보 검색 표현에 걸린 URL은 {h.matched}개이며, 그중 최근 3개월 자료는 {h.recent}개임. 검색 결과에는 주변 용어와 동음이의어가 포함됨. 최초 관측일은 이 범위에서 위 문제·해결 조합을 명시한 것으로 확인한 가장 이른 문서의 기록일임. 출처별 수집 시작일과 검색어에 따라 더 이른 기록이 빠질 수 있음</p>
        <p>40개 기업 공식 발표 제목에서도 별도로 확인했음. 해당 표현이 들어간 문서는 {t.n}건임. A의 8~10월 대 2~7월 평균 언급률 배수는 {t.ratio == null ? "이전 언급률이 0이라 산출할 수 없음" : t.ratio.toFixed(2) + "배임"}. 제목에서 최근 처음 관측된 기업 {t.new}곳 중 기존 본문 원장의 신규 기업과 일치한 곳은 {t.cross}곳임</p>
        <p>2~10월 제목 언급/전체 · {t.monthly.map((x: number[]) => x.join("/")).join(" · ")}</p>
        {t.refs.map((x: string[], i: number) => <p key={i}><SafeLink url={x[2]} label={x[0] + " · " + x[1] + " · " + x[3]} /></p>)}
      </details>
    </>
  );
}

/** **강조** 표기를 굵은 인디고 글씨로 그리는 짧은 문장용 도우미 */
export const rich = (s: string) => s.split(/\*\*(.+?)\*\*/g).map((x, i) => (i % 2 ? <b key={i} className="em">{x}</b> : x));
