"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useData } from "@/lib/data";
import { periodKeyFor, periodLabel, shiftPeriod, todayISO } from "@/lib/dates";
import { ui } from "@/lib/ui";
import { IconButton } from "./ui";

export function useMonth(): { month: string; currentKey: string; isCurrent: boolean } {
  const { settings } = useData();
  const currentKey = periodKeyFor(todayISO(), settings.monthStartDay);
  const month = ui.use((s) => s.month) ?? currentKey;
  return { month, currentKey, isCurrent: month === currentKey };
}

export function MonthSwitcher() {
  const { month, currentKey, isCurrent } = useMonth();
  const go = (delta: number) => {
    const next = shiftPeriod(month, delta);
    ui.set({ month: next >= currentKey ? null : next });
  };
  return (
    <div className="flex items-center">
      <IconButton label="Previous month" onClick={() => go(-1)} className="bg-transparent">
        <ChevronLeft size={22} />
      </IconButton>
      <button type="button" onClick={() => ui.set({ month: null })} className="h-11 px-1 text-[17px] font-semibold">
        {periodLabel(month)}
      </button>
      <IconButton label="Next month" onClick={() => go(1)} className={isCurrent ? "invisible bg-transparent" : "bg-transparent"}>
        <ChevronRight size={22} />
      </IconButton>
    </div>
  );
}
