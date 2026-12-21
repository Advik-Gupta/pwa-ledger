"use client";

import { CloudDownload, Sparkles, X } from "lucide-react";
import { useMemo, useState } from "react";
import { closeMonth, isLastDayOfPeriod } from "@/lib/archive";
import { exportBackup } from "@/lib/backup";
import { useData } from "@/lib/data";
import { daysBetween, monthName, periodKeyFor, toISO, todayISO } from "@/lib/dates";
import { formatINR } from "@/lib/money";
import { shareFile } from "@/lib/share";
import { myShare } from "@/lib/ledger";
import { byCategory } from "@/lib/stats";
import type { Expense } from "@/lib/types";
import { openOverlay } from "@/lib/ui";
import { BudgetBar } from "./BudgetBar";
import { Card, cx } from "./ui";

function Prompt({ icon, title, sub, onClick, onDismiss }: { icon: React.ReactNode; title: string; sub: string; onClick: () => void; onDismiss?: () => void }) {
  return (
    <div className="relative mt-3">
      <Card className={cx("flex items-center gap-3", onDismiss && "pr-14")} onClick={onClick}>
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">{icon}</span>
        <div className="min-w-0 flex-1">
          <div className="text-[15px] font-medium">{title}</div>
          <div className="text-[13px] text-muted">{sub}</div>
        </div>
      </Card>
      {onDismiss && (
        <button type="button" aria-label="Dismiss" onClick={onDismiss} className="absolute right-2 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center text-faint">
          <X size={18} />
        </button>
      )}
    </div>
  );
}

function TripBanner() {
  const { settings, groupById, expenses } = useData();
  const trip = settings.activeTripId ? groupById.get(settings.activeTripId) : undefined;
  const totals = useMemo(() => {
    if (!trip) return null;
    const list = expenses.filter((e) => e.groupId === trip.id);
    return { all: list.reduce((s, e) => s + e.amountPaise, 0), mine: list.reduce((s, e) => s + myShare(e), 0) };
  }, [expenses, trip]);
  if (!trip || trip.archived || !totals) return null;
  return (
    <Prompt
      icon={<span className="text-[18px]">{trip.emoji}</span>}
      title={`${trip.name} · trip mode`}
      sub={`${formatINR(totals.all)} spent on the trip · your share ${formatINR(totals.mine)}`}
      onClick={() => openOverlay({ kind: "group", id: trip.id })}
    />
  );
}

function MonthPrompts({ month }: { month: string }) {
  const { settings, archives, expenses } = useData();
  const [hideBackup, setHideBackup] = useState(false);
  const current = periodKeyFor(todayISO(), settings.monthStartDay);
  const unseen = archives[0] && !archives[0].seen ? archives[0] : undefined;
  const canClose = month === current && isLastDayOfPeriod(settings.monthStartDay) && !archives.some((a) => a.id === current);
  const backupAge = daysBetween(toISO(new Date(settings.lastBackupAt ?? settings.installedAt)), todayISO());
  const needsBackup = !hideBackup && expenses.length > 0 && backupAge > 14;

  return (
    <>
      {unseen && (
        <Prompt icon={<Sparkles size={18} />} title={`Your ${monthName(unseen.id)} recap`} sub="Tap to see how the month went" onClick={() => openOverlay({ kind: "summary", month: unseen.id })} />
      )}
      {!unseen && canClose && (
        <Prompt
          icon={<Sparkles size={18} />}
          title={`Close ${monthName(current)}`}
          sub="Last day of the month. See your recap now."
          onClick={async () => {
            await closeMonth(current, true);
            openOverlay({ kind: "summary", month: current });
          }}
        />
      )}
      {needsBackup && (
        <Prompt
          icon={<CloudDownload size={18} />}
          title="Time for a backup"
          sub={settings.lastBackupAt ? `Last one was ${backupAge} days ago` : "Your data lives only on this phone"}
          onClick={async () => {
            const { blob, filename } = await exportBackup();
            await shareFile(blob, filename);
          }}
          onDismiss={() => setHideBackup(true)}
        />
      )}
    </>
  );
}

export function HomeExtras({ month, monthExpenses, total }: { month: string; monthExpenses: Expense[]; total: number }) {
  return (
    <>
      <TripBanner />
      <MonthPrompts month={month} />
      <BudgetCard monthExpenses={monthExpenses} total={total} />
    </>
  );
}

function BudgetCard({ monthExpenses, total }: { monthExpenses: Expense[]; total: number }) {
  const { budgets, categoryById } = useData();
  const overall = budgets.find((b) => b.categoryId === "overall");
  const perCategory = useMemo(() => {
    const spentBy = new Map(byCategory(monthExpenses, categoryById).map((c) => [c.categoryId, c.paise]));
    return budgets
      .filter((b) => b.categoryId !== "overall")
      .map((b) => ({ budget: b, spent: spentBy.get(b.categoryId) ?? 0 }))
      .filter((x) => x.spent >= x.budget.monthlyLimitPaise * 0.8)
      .sort((a, b) => b.spent / b.budget.monthlyLimitPaise - a.spent / a.budget.monthlyLimitPaise);
  }, [budgets, monthExpenses, categoryById]);

  if (!overall && perCategory.length === 0) return null;

  return (
    <Card className="mt-3 space-y-3" onClick={() => openOverlay({ kind: "budgets" })}>
      {overall && <BudgetBar label="Monthly budget" spent={total} limit={overall.monthlyLimitPaise} />}
      {perCategory.slice(0, 2).map(({ budget, spent }) => {
        const c = categoryById.get(budget.categoryId);
        return <BudgetBar key={budget.id} label={`${c?.emoji ?? ""} ${c?.name ?? "Category"}`} spent={spent} limit={budget.monthlyLimitPaise} compact />;
      })}
      {overall && total < overall.monthlyLimitPaise && (
        <div className="text-[13px] text-muted tabular">{formatINR(overall.monthlyLimitPaise - total)} left this month</div>
      )}
    </Card>
  );
}
