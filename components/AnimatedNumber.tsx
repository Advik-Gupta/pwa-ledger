"use client";

import gsap from "gsap";
import { useLayoutEffect, useRef } from "react";
import { formatINR } from "@/lib/money";
import { reducedMotion } from "@/lib/motion";

export function AnimatedNumber({ value, className, format = formatINR, from = 0 }: { value: number; className?: string; format?: (n: number) => string; from?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef(from);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reducedMotion() || shown.current === value) {
      shown.current = value;
      el.textContent = format(value);
      return;
    }
    const state = { v: shown.current };
    el.textContent = format(Math.round(state.v));
    const tween = gsap.to(state, {
      v: value,
      duration: 0.9,
      ease: "power3.out",
      onUpdate: () => {
        shown.current = state.v === value ? value : Math.round(state.v / 100) * 100;
        el.textContent = format(shown.current);
      },
    });
    return () => {
      tween.kill();
    };
  }, [value, format]);

  return <span ref={ref} className={`tabular ${className ?? ""}`} />;
}
