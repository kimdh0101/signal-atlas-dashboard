// 작은 SVG 차트들. 외부 차트 라이브러리 없이 그린다.
export function Sparkline({ values, w = 120, h = 32, color = "var(--accent)" }: { values: number[]; w?: number; h?: number; color?: string }) {
  if (!values.length) return null;
  const max = Math.max(1, ...values);
  const pts = values.map((v, i) => `${(i / Math.max(1, values.length - 1)) * w},${h - 2 - (v / max) * (h - 4)}`).join(" ");
  return (
    <svg width={w} height={h} className="spark" role="img" aria-label={`최근 값 ${values[values.length - 1]}`}>
      <polyline points={pts} fill="none" stroke={color} strokeWidth={1.6} strokeLinejoin="round" />
    </svg>
  );
}

export function HBars({ rows, unit = "" }: { rows: { label: string; value: number; color?: string; note?: string }[]; unit?: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <div className="hbars">
      {rows.map((r) => (
        <div className="hbar" key={r.label}>
          <span className="hl" title={r.label}>{r.label}</span>
          <span className="track"><span className="fill" style={{ width: `${(r.value / max) * 100}%`, background: r.color }} /></span>
          <b>{r.value.toLocaleString()}{unit}</b>
          {r.note && <small>{r.note}</small>}
        </div>
      ))}
    </div>
  );
}

/** 월별 막대 (시점 재생실 등) */
export function MonthBars({ values, cut, h = 90 }: { values: number[]; cut?: number; h?: number }) {
  const max = Math.max(1, ...values);
  const bw = 100 / values.length;
  return (
    <svg viewBox={`0 0 100 ${h}`} preserveAspectRatio="none" className="monthbars">
      {values.map((v, i) => (
        <rect key={i} x={i * bw + bw * 0.1} width={bw * 0.8} y={h - (v / max) * (h - 2)} height={(v / max) * (h - 2)}
          fill={cut !== undefined && i > cut ? "var(--line)" : "var(--accent)"} />
      ))}
      {cut !== undefined && <line x1={(cut + 1) * bw} x2={(cut + 1) * bw} y1={0} y2={h} stroke="var(--warn)" strokeWidth={0.4} />}
    </svg>
  );
}
