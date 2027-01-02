"use client";

import { useState } from "react";
import { useT } from "@/components/prefs";

export type Point = { /** Under the axis. */ tick: string; /** In the tooltip and the table. */ name: string; value: number; shown: string };

/** A round number at or above half of the largest value, so the axis reads 0, half, all. */
const half = (most: number) => {
  const wanted = Math.max(1, most / 2);
  const power = 10 ** Math.floor(Math.log10(wanted));
  return [1, 1.5, 2, 2.5, 3, 4, 5, 10].map((n) => n * power).find((n) => n >= wanted && (power > 1 || Number.isInteger(n))) ?? 10 * power;
};
/** Keeps a label inside the chart: the first one starts at its point, the last one ends there. */
const along = (i: number, count: number) => ({ left: `${((i + 0.5) / count) * 100}%`, transform: `translateX(${(-i / Math.max(1, count - 1)) * 100}%)` });

/** One measure over days (a line) or hours (columns). Pointing at it, or the arrow keys, shows each value, and the table below has them all. */
export function Plot({ kind, title, head, points, every }: { kind: "line" | "columns"; title: string; head: string; points: Point[]; /** Names each so many points on the axis. */ every: number }) {
  const t = useT();
  const [on, setOn] = useState<number | null>(null);
  const top = half(Math.max(...points.map((p) => p.value))) * 2;
  const x = (i: number) => ((i + 0.5) / points.length) * 100;
  const y = (value: number) => 100 - (value / top) * 100;
  const active = on === null ? undefined : points[on];
  const move = (e: React.KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!step) return;
    e.preventDefault();
    setOn((i) => Math.min(points.length - 1, Math.max(0, (i ?? (step > 0 ? -1 : points.length)) + step)));
  };
  return (
    <>
      <div className="plot">
        <div className="scale" aria-hidden>{[top, top / 2, 0].map((n) => <span key={n}>{n.toLocaleString("en-US")}</span>)}</div>
        <div className="area" role="img" aria-label={active ? `${active.name}: ${active.shown}` : title} tabIndex={0} onKeyDown={move} onBlur={() => setOn(null)} onPointerLeave={() => setOn(null)}>
          {kind === "line" && <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden><polyline points={points.map((p, i) => `${x(i)},${y(p.value)}`).join(" ")} fill="none" stroke="var(--mark)" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" /></svg>}
          {kind === "line" && on !== null && active && <><i className="hair" style={{ left: `${x(on)}%` }} /><i className="dot" style={{ left: `${x(on)}%`, top: `${y(active.value)}%` }} /></>}
          <div className="cells">{points.map((p, i) => <i key={p.name} className={on === i ? "on" : undefined} onPointerEnter={() => setOn(i)} onPointerDown={() => setOn(i)}>{kind === "columns" && p.value > 0 && <b style={{ height: `${100 - y(p.value)}%` }} />}</i>)}</div>
          {on !== null && active && <div className="tip" style={along(on, points.length)}><b>{active.shown}</b>{active.name}</div>}
        </div>
        <div className="ticks" aria-hidden>{points.map((p, i) => i % every === 0 && <span key={p.name} style={along(i, points.length)}>{p.tick}</span>)}</div>
      </div>
      <details className="numbers">
        <summary>{t("عرض الأرقام")}</summary>
        <table><thead><tr><th scope="col">{head}</th><th scope="col">{title}</th></tr></thead><tbody>{points.map((p) => <tr key={p.name}><th scope="row">{p.name}</th><td>{p.shown}</td></tr>)}</tbody></table>
      </details>
    </>
  );
}
