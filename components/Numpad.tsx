"use client";

import { motion } from "motion/react";
import { Delete, Minus, Plus } from "lucide-react";
import type { Key } from "@/lib/calc";

const KEYS: Key[] = ["1", "2", "3", "+", "4", "5", "6", "-", "7", "8", "9", "back", ".", "0"];

export function Numpad({ onKey }: { onKey: (k: Key) => void }) {
  return (
    <div className="grid grid-cols-4 gap-1.5">
      {KEYS.map((k) => (
        <motion.button
          key={k}
          type="button"
          whileTap={{ scale: 0.9, opacity: 0.6 }}
          transition={{ type: "spring", stiffness: 600, damping: 30 }}
          onClick={() => onKey(k)}
          aria-label={k === "back" ? "Backspace" : k === "-" ? "Minus" : k === "+" ? "Plus" : k}
          className={`flex h-[52px] items-center justify-center rounded-2xl text-[24px] font-medium tabular ${k === "+" || k === "-" || k === "back" ? "bg-surface-2 text-muted" : ""} ${k === "0" ? "col-span-2" : ""}`}
        >
          {k === "back" ? <Delete size={22} /> : k === "+" ? <Plus size={22} /> : k === "-" ? <Minus size={22} /> : k}
        </motion.button>
      ))}
    </div>
  );
}
