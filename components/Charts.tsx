"use client";

import gsap from "gsap";
import { useLayoutEffect, useRef } from "react";
import { reducedMotion } from "@/lib/motion";

export type Slice = { id: string; value: number; color: string };

export function Donut({ slices, selected, onSelect, size = 200, children }: { slices: Slice[]; selected?: string; onSelect: (id: string | undefined) => void; size?: number; children?: React.ReactNode }) {
  const ref = useRef<SVGGElement>(null);
  const stroke = 22;
  const r = (size - stroke) / 2 - 4;
  const C = 2 * Math.PI * r;
  const total = slices.reduce((s, x) => s + x.value, 0);
  const gap = slices.length > 1 ? 3 : 0;
  const lengths = slices.map((s) => (total > 0 ? (s.value / total) * C : 0));
  const arcs = slices.map((s, i) => ({
    ...s,
    len: Math.max(0, lengths[i] - gap),
    offset: lengths.slice(0, i).reduce((a, b) => a + b, 0),
  }));
  const key = slices.map((s) => `${s.id}:${s.value}`).join("|");

  useLayoutEffect(() => {
    const g = ref.current;
    if (!g || reducedMotion()) return;
    const circles = Array.from(g.querySelectorAll("circle"));
    const tweens = circles.map((c, i) => {
      const len = Number(c.dataset.len);
      return gsap.fromTo(c, { attr: { "stroke-dasharray": `0 ${C}` } }, { attr: { "stroke-dasharray": `${len} ${C - len}` }, duration: 0.7, delay: i * 0.06, ease: "power2.out" });
    });
    return () => tweens.forEach((t) => t.kill());
  }, [key, C]);

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-2)" strokeWidth={stroke} />
        <g ref={ref}>
          {arcs.map((a) => (
            <circle
              key={a.id}
              data-len={a.len}
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke={a.color}
              strokeWidth={selected === a.id ? stroke + 6 : stroke}
              strokeDasharray={`${a.len} ${C - a.len}`}
              strokeDashoffset={-a.offset}
              opacity={selected && selected !== a.id ? 0.35 : 1}
              onClick={() => onSelect(selected === a.id ? undefined : a.id)}
              style={{ cursor: "pointer", transition: "opacity 200ms, stroke-width 200ms" }}
            />
          ))}
        </g>
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  );
}

export function Bars({ values, labels, height = 120, width = 360, highlight, color = "var(--accent)" }: { values: number[]; labels?: string[]; height?: number; width?: number; highlight?: number; color?: string }) {
  const ref = useRef<SVGGElement>(null);
  const max = Math.max(1, ...values);
  const step = width / Math.max(1, values.length);
  const barW = Math.max(2, step * 0.62);
  const key = values.join(",");

  useLayoutEffect(() => {
    const g = ref.current;
    if (!g || reducedMotion()) return;
    const tween = gsap.fromTo(g.querySelectorAll("rect"), { scaleY: 0, transformOrigin: "50% 100%" }, { scaleY: 1, transformOrigin: "50% 100%", duration: 0.6, ease: "power3.out", stagger: 0.012 });
    return () => {
      tween.kill();
    };
  }, [key]);

  return (
    <svg viewBox={`0 0 ${width} ${height + (labels ? 18 : 0)}`} className="w-full" aria-hidden>
      <g ref={ref}>
        {values.map((v, i) => {
          const h = v > 0 ? Math.max(3, (v / max) * height) : 0;
          return <rect key={i} x={i * step + (step - barW) / 2} y={height - h} width={barW} height={h} rx={Math.min(4, barW / 2)} fill={color} opacity={highlight === undefined || highlight === i ? 1 : 0.35} />;
        })}
      </g>
      {labels?.map((l, i) =>
        l ? (
          <text key={i} x={i * step + step / 2} y={height + 14} textAnchor="middle" fontSize="10" fill="var(--muted)">
            {l}
          </text>
        ) : null,
      )}
    </svg>
  );
}
