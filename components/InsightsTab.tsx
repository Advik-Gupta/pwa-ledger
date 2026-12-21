"use client";

import { AnimatePresence, motion } from "motion/react";
import { ChartPie, Search, Target } from "lucide-react";
import { useMemo, useState } from "react";
import { useData } from "@/lib/data";
import { parseISO, periodDays, periodLabel, shiftPeriod } from "@/lib/dates";
import { formatINR } from "@/lib/money";
import { byCategory, dailySeries, inPeriod, spent, topTitles, weekdayTotals } from "@/lib/stats";
import { openOverlay } from "@/lib/ui";
import { Bars, Donut } from "./Charts";
import { ExpenseRow } from "./ExpenseRow";
import { MonthSwitcher, useMonth } from "./MonthSwitcher";
import { Card, CategoryDot, Empty, IconButton, Money, SectionTitle, cx, spring } from "./ui";

const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];

export function InsightsTab() {
  const { everyday: expenses, settings, categoryById } = useData();
  const startDay = settings.monthStartDay;
  const { month } = useMonth();
  const [selected, setSelected] = useState<string>();

  const monthExpenses = useMemo(() => inPeriod(expenses, month, startDay), [expenses, month, startDay]);
  const total = useMemo(() => spent(monthExpenses, categoryById), [monthExpenses, categoryById]);
  const categories = useMemo(() => byCategory(monthExpenses, categoryById), [monthExpenses, categoryById]);
  const days = useMemo(() => periodDays(month, startDay), [month, startDay]);
  const daily = useMemo(() => dailySeries(monthExpenses, days, categoryById), [monthExpenses, days, categoryById]);
  const weekdays = useMemo(() => weekdayTotals(monthExpenses, categoryById), [monthExpenses, categoryById]);
  const titles = useMemo(() => topTitles(monthExpenses, categoryById), [monthExpenses, categoryById]);
  const months = useMemo(() => Array.from({ length: 6 }, (_, i) => shiftPeriod(month, i - 5)), [month]);
  const monthly = useMemo(() => months.map((m) => spent(inPeriod(expenses, m, startDay), categoryById)), [months, expenses, startDay, categoryById]);

  const selectedCategory = selected ? categoryById.get(selected) : undefined;
  const selectedTotal = categories.find((c) => c.categoryId === selected)?.paise ?? 0;
  const filtered = useMemo(
    () => (selected ? monthExpenses.filter((e) => e.categoryId === selected).sort((a, b) => b.date.localeCompare(a.date)) : []),
    [selected, monthExpenses],
  );
  const busiest = daily.indexOf(Math.max(...daily));

  return (
    <div className="px-4">
      <header className="flex items-center gap-1 pb-1 pt-4">
        <MonthSwitcher />
        <div className="flex-1" />
        <IconButton label="Budgets" onClick={() => openOverlay({ kind: "budgets" })}>
          <Target size={20} />
        </IconButton>
        <IconButton label="Search and filter" onClick={() => openOverlay({ kind: "search" })} className="ml-2">
          <Search size={20} />
        </IconButton>
      </header>

      {total === 0 ? (
        <Empty icon={<ChartPie size={24} />} title={`Nothing to chart for ${periodLabel(month)}`} text="Add a few expenses and patterns show up here." />
      ) : (
        <>
          <Card className="mt-3 flex flex-col items-center">
            <Donut
              slices={categories.map((c) => ({ id: c.categoryId, value: c.paise, color: categoryById.get(c.categoryId)?.color ?? "#ccc" }))}
              selected={selected}
              onSelect={setSelected}
            >
              <span className="text-[13px] text-muted">{selectedCategory ? selectedCategory.name : "Spent"}</span>
              <span className="text-[24px] font-semibold tabular">{formatINR(selectedCategory ? selectedTotal : total)}</span>
              {selectedCategory && <span className="text-[13px] text-muted tabular">{Math.round((selectedTotal / total) * 100)}%</span>}
            </Donut>
            <div className="mt-4 w-full">
              {categories.slice(0, selected ? categories.length : 5).map((c) => {
                const cat = categoryById.get(c.categoryId);
                return (
                  <button
                    key={c.categoryId}
                    type="button"
                    onClick={() => setSelected(selected === c.categoryId ? undefined : c.categoryId)}
                    className={cx("flex min-h-12 w-full items-center gap-3 rounded-2xl px-2 text-left transition-opacity", selected && selected !== c.categoryId && "opacity-40")}
                  >
                    <CategoryDot color={cat?.color ?? "#ccc"} emoji={cat?.emoji ?? "•"} size={32} />
                    <span className="flex-1 text-[15px]">{cat?.name}</span>
                    <span className="text-[13px] text-muted tabular">{Math.round((c.paise / total) * 100)}%</span>
                    <Money paise={c.paise} className="w-24 text-right text-[15px] font-medium" />
                  </button>
                );
              })}
            </div>
          </Card>

          <AnimatePresence initial={false}>
            {selected && (
              <motion.div key={selected} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={spring}>
                <SectionTitle
                  action={
                    <button type="button" onClick={() => setSelected(undefined)} className="h-9 px-2 text-[14px] text-accent">
                      Clear
                    </button>
                  }
                >
                  {selectedCategory?.name} in {periodLabel(month)}
                </SectionTitle>
                {filtered.map((e) => (
                  <ExpenseRow key={e.id} expense={e} />
                ))}
              </motion.div>
            )}
          </AnimatePresence>

          <SectionTitle>Day by day</SectionTitle>
          <Card>
            <Bars values={daily} highlight={busiest >= 0 && daily[busiest] > 0 ? busiest : undefined} labels={days.map((d, i) => (i % 5 === 0 ? String(parseISO(d).getDate()) : ""))} />
            {daily[busiest] > 0 && (
              <p className="mt-2 text-[13px] text-muted tabular">
                Busiest day: {parseISO(days[busiest]).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "short" })}, {formatINR(daily[busiest])}
              </p>
            )}
          </Card>

          <SectionTitle>Top spends</SectionTitle>
          <Card className="py-2">
            {titles.map((t) => (
              <div key={t.title} className="flex min-h-11 items-center gap-3">
                <span className="min-w-0 flex-1 truncate text-[15px]">{t.title}</span>
                <span className="text-[13px] text-muted">{t.count}×</span>
                <Money paise={t.paise} className="w-24 text-right text-[15px] font-medium" />
              </div>
            ))}
          </Card>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <SectionTitle>Weekdays</SectionTitle>
              <Card>
                <Bars values={weekdays} labels={WEEKDAYS} height={90} width={150} highlight={weekdays.indexOf(Math.max(...weekdays))} />
              </Card>
            </div>
            <div>
              <SectionTitle>6 months</SectionTitle>
              <Card>
                <Bars values={monthly} labels={months.map((m) => periodLabel(m, true).split(" ")[0])} height={90} width={150} highlight={5} />
              </Card>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
