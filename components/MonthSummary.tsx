"use client";

import gsap from "gsap";
import { motion } from "motion/react";
import { X } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useData } from "@/lib/data";
import { monthName, parseISO } from "@/lib/dates";
import { db } from "@/lib/db";
import { formatINR } from "@/lib/money";
import { reducedMotion } from "@/lib/motion";
import type { MonthSnapshot } from "@/lib/types";

type Slide = { kicker: string; value?: number; kind?: "money" | "count"; text?: string; line?: string; emoji?: string };

function buildSlides(month: string, s: MonthSnapshot, categoryName: (id: string) => { name: string; emoji: string }): Slide[] {
  const name = monthName(month);
  const slides: Slide[] = [{ kicker: `${name}, wrapped`, value: s.spentPaise, kind: "money", line: s.incomePaise > 0 ? `spent, with ${formatINR(s.incomePaise)} coming in` : "spent this month" }];
  if (s.previousSpentPaise > 0) {
    const change = Math.round(((s.spentPaise - s.previousSpentPaise) / s.previousSpentPaise) * 100);
    slides.push({ kicker: "Compared to the month before", text: `${change > 0 ? "+" : ""}${change}%`, line: change <= 0 ? `${formatINR(s.previousSpentPaise - s.spentPaise)} less than last month. Nice.` : `${formatINR(s.spentPaise - s.previousSpentPaise)} more than last month.` });
  }
  const top = s.categories[0];
  if (top) {
    const c = categoryName(top.categoryId);
    slides.push({ kicker: "Top category", emoji: c.emoji, value: top.paise, kind: "money", line: `went to ${c.name}, ${Math.round((top.paise / Math.max(1, s.spentPaise)) * 100)}% of the month` });
  }
  if (s.biggest) slides.push({ kicker: "Biggest single spend", value: s.biggest.paise, kind: "money", line: `${s.biggest.title} on ${parseISO(s.biggest.date).toLocaleDateString("en-IN", { day: "numeric", month: "long" })}` });
  if (s.busiestDay) slides.push({ kicker: "Busiest day", text: parseISO(s.busiestDay.date).toLocaleDateString("en-IN", { weekday: "long" }), line: `${parseISO(s.busiestDay.date).toLocaleDateString("en-IN", { day: "numeric", month: "long" })}, ${formatINR(s.busiestDay.paise)} out the door` });
  slides.push({ kicker: "Transactions", value: s.count, kind: "count", line: s.count === 1 ? "one entry all month" : `about ${Math.max(1, Math.round(s.count / Math.max(1, s.daily.length) * 7))} a week` });
  if (s.budgets.length > 0) {
    const kept = s.budgets.filter((b) => b.spentPaise <= b.limitPaise).length;
    slides.push({ kicker: "Budgets", text: `${kept}/${s.budgets.length}`, line: kept === s.budgets.length ? "every budget kept. Calm month." : "budgets kept. A fresh start now." });
  }
  if (s.paidForOthersPaise > 0) slides.push({ kicker: "You covered others", value: s.paidForOthersPaise, kind: "money", line: "paid on behalf of friends" });
  const change = s.netOwedEndPaise - s.netOwedStartPaise;
  slides.push({
    kicker: "Money between friends",
    value: Math.abs(s.netOwedEndPaise),
    kind: "money",
    line: `${s.netOwedEndPaise >= 0 ? "owed to you" : "you owe"} at month end, ${change === 0 ? "unchanged" : `${change > 0 ? "up" : "down"} ${formatINR(Math.abs(change))}`} over ${name}. This carries over.`,
  });
  return slides;
}

const SLIDE_SECONDS = 4;

export function MonthSummary({ month, z, onClose }: { month: string; z: number; onClose: () => void }) {
  const { archives, categoryById } = useData();
  const archive = archives.find((a) => a.id === month);
  const slides = useMemo(
    () =>
      archive
        ? buildSlides(month, archive.snapshot, (id) => {
            const c = categoryById.get(id);
            return { name: c?.name ?? "Other", emoji: c?.emoji ?? "•" };
          })
        : [],
    [archive, month, categoryById],
  );
  const [index, setIndex] = useState(0);
  const slideRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const progress = useRef<gsap.core.Tween | null>(null);
  const reduce = reducedMotion();

  useEffect(() => {
    if (archive && !archive.seen) db.monthArchives.update(archive.id, { seen: true });
  }, [archive]);

  const next = () => (index < slides.length - 1 ? setIndex(index + 1) : onClose());
  const nextRef = useRef(next);
  useEffect(() => {
    nextRef.current = next;
  });

  useLayoutEffect(() => {
    const root = slideRef.current;
    if (!root) return;
    const counter = root.querySelector<HTMLElement>("[data-count]");
    const format = (n: number) => (counter?.dataset.kind === "money" ? formatINR(n) : String(n));
    if (reduce) {
      if (counter) counter.textContent = format(Number(counter.dataset.count));
      return;
    }
    const ctx = gsap.context(() => {
      const tl = gsap.timeline();
      tl.fromTo(".reveal", { y: 28, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6, ease: "power3.out", stagger: 0.12 });
      if (counter) {
        const state = { v: 0 };
        const target = Number(counter.dataset.count);
        counter.textContent = format(0);
        tl.to(state, { v: target, duration: 1.2, ease: "power2.out", onUpdate: () => (counter.textContent = format(state.v === target ? target : Math.round(state.v / 100) * 100)) }, 0.15);
      }
    }, root);
    if (barRef.current) {
      progress.current = gsap.fromTo(barRef.current, { scaleX: 0 }, { scaleX: 1, duration: SLIDE_SECONDS, ease: "none", transformOrigin: "0% 50%", onComplete: () => nextRef.current() });
    }
    return () => {
      ctx.revert();
      progress.current?.kill();
      progress.current = null;
    };
  }, [index, reduce]);

  const slide = slides[index];

  return (
    <motion.div
      className="fixed inset-0 flex justify-center bg-[#111] text-[#f2f1ee]"
      style={{ zIndex: z }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
    >
      <div className="relative flex h-full w-full max-w-[430px] flex-col" style={{ paddingTop: "max(env(safe-area-inset-top), 12px)", paddingBottom: "env(safe-area-inset-bottom)" }}>
        <div className="flex gap-1 px-4 pt-2">
          {slides.map((_, i) => (
            <div key={i} className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/20">
              {i < index && <div className="h-full w-full bg-white" />}
              {i === index && <div key={`bar-${index}`} ref={barRef} className="h-full w-full origin-left bg-white" style={reduce ? undefined : { transform: "scaleX(0)" }} />}
            </div>
          ))}
        </div>
        <div className="flex justify-end px-3 pt-2">
          <button type="button" onClick={onClose} aria-label="Close summary" className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10">
            <X size={20} />
          </button>
        </div>
        {!slide ? (
          <p className="m-auto text-white/60">Nothing to show for this month.</p>
        ) : (
          <div
            className="relative flex-1"
            onPointerDown={() => progress.current?.pause()}
            onPointerUp={(e) => {
              progress.current?.resume();
              const rect = e.currentTarget.getBoundingClientRect();
              if (e.clientX - rect.left < rect.width / 3) setIndex(Math.max(0, index - 1));
              else next();
            }}
          >
            <div ref={slideRef} key={index} className="flex h-full flex-col justify-center px-8 pb-24">
              {slide.emoji && <div className="reveal mb-4 text-[64px] leading-none">{slide.emoji}</div>}
              <p className="reveal text-[17px] text-white/60">{slide.kicker}</p>
              {slide.value !== undefined ? (
                <p data-count={slide.value} data-kind={slide.kind} className="reveal mt-2 min-h-14 text-[56px] font-semibold leading-none tracking-tight tabular" />
              ) : (
                <p className="reveal mt-2 text-[56px] font-semibold leading-none tracking-tight tabular">{slide.text}</p>
              )}
              {slide.line && <p className="reveal mt-4 text-[19px] leading-snug text-white/80">{slide.line}</p>}
            </div>
            <p className="absolute inset-x-0 bottom-6 text-center text-[13px] text-white/40">Tap to continue · hold to pause</p>
          </div>
        )}
      </div>
    </motion.div>
  );
}
