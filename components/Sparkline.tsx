"use client";

import gsap from "gsap";
import { useLayoutEffect, useRef } from "react";
import { reducedMotion } from "@/lib/motion";

export function Sparkline({ values, width = 120, height = 36 }: { values: number[]; width?: number; height?: number }) {
  const ref = useRef<SVGPathElement>(null);
  const max = Math.max(1, ...values);
  const step = values.length > 1 ? width / (values.length - 1) : width;
  const points = values.map((v, i) => [i * step, height - 3 - (v / max) * (height - 6)]);
  const d = points.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const key = values.join(",");

  useLayoutEffect(() => {
    const path = ref.current;
    if (!path || reducedMotion()) return;
    const length = path.getTotalLength();
    const tween = gsap.fromTo(path, { strokeDasharray: length, strokeDashoffset: length }, { strokeDashoffset: 0, duration: 0.9, ease: "power2.out" });
    return () => {
      tween.kill();
    };
  }, [key]);

  const last = points[points.length - 1];
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="overflow-visible" aria-hidden>
      <path ref={ref} d={d} fill="none" stroke="var(--accent)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      {last && <circle cx={last[0]} cy={last[1]} r={3} fill="var(--accent)" />}
    </svg>
  );
}
