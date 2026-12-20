"use client";

import { AnimatePresence, motion } from "motion/react";
import { ArrowDownLeft, ArrowUpRight, ChevronLeft, ChevronRight, Plus, Receipt, ScanLine, Search, Settings } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useData } from "@/lib/data";
import { addDays, dayLabel, periodDays, periodKeyFor, periodLabel, shiftPeriod, todayISO } from "@/lib/dates";
import { totals } from "@/lib/ledger";
import { formatINR } from "@/lib/money";
import { dailySeries, groupByDay, inPeriod, spent, spentUntilDay } from "@/lib/stats";
import { openOverlay, setTab, ui } from "@/lib/ui";
import { AnimatedNumber } from "./AnimatedNumber";
import { ExpenseRow } from "./ExpenseRow";
import { HomeExtras } from "./HomeExtras";
import { Sparkline } from "./Sparkline";
import { Button, Card, Chip, Empty, IconButton, Money } from "./ui";

let revealed = false;

export function HomeTab() {
  const [firstReveal] = useState(() => !revealed);
  useEffect(() => {
    revealed = true;
  }, []);
  const { expenses, settings, categoryById, balances } = useData();
  const startDay = settings.monthStartDay;
  const today = todayISO();
  const currentKey = periodKeyFor(today, startDay);
  const month = ui.use((s) => s.month) ?? currentKey;
  const isCurrent = month === currentKey;

  const monthExpenses = useMemo(() => inPeriod(expenses, month, startDay), [expenses, month, startDay]);
  const total = useMemo(() => spent(monthExpenses, categoryById), [monthExpenses, categoryById]);

  const compare = useMemo(() => {
    const prev = shiftPeriod(month, -1);
    if (isCurrent) {
      const dayIndex = periodDays(month, startDay).indexOf(today);
      return spentUntilDay(expenses, prev, startDay, dayIndex, categoryById);
    }
    return spent(inPeriod(expenses, prev, startDay), categoryById);
  }, [expenses, month, startDay, isCurrent, today, categoryById]);

  const week = useMemo(() => {
    const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
    return dailySeries(expenses, days, categoryById);
  }, [expenses, today, categoryById]);

  const { owedToMe, iOwe } = totals(balances);
  const grouped = useMemo(() => groupByDay(monthExpenses), [monthExpenses]);
  const diff = total - compare;

  const goMonth = (delta: number) => {
    const next = shiftPeriod(month, delta);
    ui.set({ month: next > currentKey ? currentKey : next });
  };

  return (
    <div className="px-4">
      <header className="flex items-center gap-1 pb-1 pt-4">
        <IconButton label="Previous month" onClick={() => goMonth(-1)} className="bg-transparent">
          <ChevronLeft size={22} />
        </IconButton>
        <button type="button" onClick={() => ui.set({ month: null })} className="h-11 px-1 text-[17px] font-semibold">
          {periodLabel(month)}
        </button>
        <IconButton label="Next month" onClick={() => goMonth(1)} className={isCurrent ? "invisible bg-transparent" : "bg-transparent"}>
          <ChevronRight size={22} />
        </IconButton>
        <div className="flex-1" />
        <IconButton label="Search" onClick={() => openOverlay({ kind: "search" })}>
          <Search size={20} />
        </IconButton>
        <IconButton label="Settings" onClick={() => openOverlay({ kind: "settings" })} className="ml-2">
          <Settings size={20} />
        </IconButton>
      </header>

      <section className="px-1 pb-2 pt-3">
        <div className="text-[15px] text-muted">{isCurrent ? "Spent this month" : `Spent in ${periodLabel(month)}`}</div>
        <AnimatedNumber key={month} value={total} className="block text-[48px] font-semibold leading-tight tracking-tight" />
        <div className="text-[15px] text-muted tabular">
          {compare === 0 && total === 0
            ? "A fresh month"
            : compare === 0
              ? isCurrent
                ? "Nothing spent by this day last month"
                : "Nothing spent the month before"
              : `${formatINR(Math.abs(diff))} ${diff <= 0 ? "less" : "more"} than ${isCurrent ? "this time last month" : periodLabel(shiftPeriod(month, -1))}`}
        </div>
      </section>

      <HomeExtras month={month} monthExpenses={monthExpenses} total={total} />

      {isCurrent && (
        <Card className="mt-3 flex items-center justify-between">
          <div>
            <div className="text-[13px] text-muted">Today</div>
            <Money paise={week[6]} className="text-[22px] font-semibold" />
          </div>
          <div className="text-right">
            <div className="mb-1 text-[12px] text-muted">Last 7 days</div>
            <Sparkline values={week} />
          </div>
        </Card>
      )}

      <div className="mt-3 grid grid-cols-2 gap-3">
        <Card onClick={() => setTab("people")}>
          <div className="flex items-center gap-1 text-[13px] text-muted">
            <ArrowDownLeft size={14} className="text-pos" /> You are owed
          </div>
          <Money paise={owedToMe} tone={owedToMe > 0 ? "pos" : "muted"} className="mt-1 block text-[20px] font-semibold" />
        </Card>
        <Card onClick={() => setTab("people")}>
          <div className="flex items-center gap-1 text-[13px] text-muted">
            <ArrowUpRight size={14} className="text-neg" /> You owe
          </div>
          <Money paise={iOwe} tone={iOwe > 0 ? "neg" : "muted"} className="mt-1 block text-[20px] font-semibold" />
        </Card>
      </div>

      <div className="mt-3 flex gap-2">
        <Chip onClick={() => openOverlay({ kind: "scan" })}>
          <ScanLine size={16} /> Scan a bill
        </Chip>
      </div>

      {expenses.length === 0 ? (
        <Empty
          icon={<Receipt size={24} />}
          title="Add your first expense"
          text="Tap + below. Amount, category, save. That is it."
          action={
            <Button variant="primary" onClick={() => openOverlay({ kind: "add" })}>
              <Plus size={18} /> Add expense
            </Button>
          }
        />
      ) : grouped.length === 0 ? (
        <Empty icon={<Receipt size={24} />} title={`Nothing in ${periodLabel(month)}`} text="Expenses you add for this month show up here." />
      ) : (
        <div className="pt-2">
          {grouped.map(([day, list], gi) => (
            <motion.section key={day} layout="position" className="pt-4">
              <div className="flex items-baseline justify-between px-3 pb-1">
                <h3 className="text-[13px] font-medium text-muted">{dayLabel(day)}</h3>
                <Money paise={spent(list, categoryById)} className="text-[13px] text-muted" />
              </div>
              <AnimatePresence initial={firstReveal}>
                {list.map((e, i) => (
                  <ExpenseRow key={e.id} expense={e} delay={firstReveal ? Math.min(gi * 3 + i, 12) * 0.035 : 0} />
                ))}
              </AnimatePresence>
            </motion.section>
          ))}
        </div>
      )}
    </div>
  );
}
