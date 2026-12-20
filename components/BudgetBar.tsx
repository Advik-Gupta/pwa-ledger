"use client";

import { motion } from "motion/react";
import { formatINR } from "@/lib/money";
import { cx, softSpring } from "./ui";

export function BudgetBar({ label, spent, limit, compact }: { label: string; spent: number; limit: number; compact?: boolean }) {
  const ratio = limit > 0 ? spent / limit : 0;
  const tone = ratio >= 1 ? "bg-neg" : ratio >= 0.8 ? "bg-warn" : "bg-accent";
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <span className={cx("truncate", compact ? "text-[13px]" : "text-[14px] font-medium")}>{label}</span>
        <span className={cx("shrink-0 text-[13px] tabular", ratio >= 1 ? "text-neg" : ratio >= 0.8 ? "text-warn" : "text-muted")}>
          {formatINR(spent)} / {formatINR(limit)}
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-surface-2">
        <motion.div
          className={cx("h-full w-full origin-left rounded-full", tone)}
          initial={{ scaleX: 0 }}
          animate={{ scaleX: Math.min(1, ratio) }}
          transition={softSpring}
        />
      </div>
    </div>
  );
}
