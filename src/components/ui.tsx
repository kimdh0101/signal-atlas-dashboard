import type { ReactNode } from "react";

export const Panel = ({ title, sub, children, right, className = "" }: { title?: ReactNode; sub?: ReactNode; children: ReactNode; right?: ReactNode; className?: string }) => (
  <section className={"panel " + className}>
    {(title || right) && <header className="ph"><div><h2>{title}</h2>{sub && <p>{sub}</p>}</div>{right}</header>}
    {children}
  </section>
);
export const Badge = ({ tone = "", children }: { tone?: string; children: ReactNode }) => <span className={"badge " + tone}>{children}</span>;
export const Stat = ({ label, value, note }: { label: string; value: ReactNode; note?: ReactNode }) => (
  <div className="stat"><span>{label}</span><b>{value}</b>{note && <small>{note}</small>}</div>
);
export const fmt = (n: number) => n.toLocaleString("ko-KR");
export const pct = (x: number, d = 1) => `${(x * 100).toFixed(d)}%`;
