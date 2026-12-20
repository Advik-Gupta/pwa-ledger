"use client";

import { motion, useMotionValue, useTransform, type PanInfo } from "motion/react";
import { Pencil, Receipt, Repeat, Trash2 } from "lucide-react";
import { deleteExpense } from "@/lib/actions";
import { useData } from "@/lib/data";
import { myShare } from "@/lib/ledger";
import { formatINR } from "@/lib/money";
import { ME, type Expense } from "@/lib/types";
import { openOverlay } from "@/lib/ui";
import { usePersonName } from "./PeoplePicker";
import { CategoryDot, cx } from "./ui";

export function useExpenseLine() {
  const { categoryById, groupById } = useData();
  const nameOf = usePersonName();
  return (e: Expense) => {
    const category = categoryById.get(e.categoryId);
    const share = myShare(e);
    const income = category?.kind === "income";
    const others = e.splits.filter((s) => s.personId !== ME).length;
    let sub = e.title ? (category?.name ?? "") : e.note || (income ? "Income" : "Just you");
    let side: { text: string; tone: "pos" | "neg" | "muted" } | null = null;
    if (e.splitType !== "none") {
      const group = e.groupId ? groupById.get(e.groupId) : undefined;
      const who = e.paidBy === ME ? "You paid" : `${nameOf(e.paidBy)} paid`;
      sub = [group ? `${group.emoji} ${group.name}` : null, `${who} ${formatINR(e.amountPaise)}`].filter(Boolean).join(" · ");
      if (e.paidBy === ME && e.amountPaise - share > 0) side = { text: `lent ${formatINR(e.amountPaise - share)}`, tone: "pos" };
      else if (e.paidBy !== ME && share > 0) side = { text: `owe ${formatINR(share)}`, tone: "neg" };
      else side = { text: `${others + (share > 0 ? 1 : 0)} people`, tone: "muted" };
    }
    return { category, share, income, sub, side };
  };
}

export function ExpenseRow({ expense, delay = 0 }: { expense: Expense; delay?: number }) {
  const line = useExpenseLine()(expense);
  const x = useMotionValue(0);
  const editOpacity = useTransform(x, [0, 80], [0, 1]);
  const deleteOpacity = useTransform(x, [-80, 0], [1, 0]);

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.x < -96 || info.velocity.x < -700) deleteExpense(expense);
    else if (info.offset.x > 96 || info.velocity.x > 700) openOverlay({ kind: "add", editId: expense.id });
  };

  return (
    <motion.div
      layout="position"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0, transition: { delay } }}
      exit={{ opacity: 0, x: -120, transition: { duration: 0.2 } }}
      className="relative overflow-hidden rounded-[20px]"
    >
      <motion.div style={{ opacity: editOpacity }} className="absolute inset-0 flex items-center bg-accent-soft px-5 text-accent">
        <Pencil size={20} />
        <span className="ml-2 text-[14px] font-medium">Edit</span>
      </motion.div>
      <motion.div style={{ opacity: deleteOpacity }} className="absolute inset-0 flex items-center justify-end bg-neg-soft px-5 text-neg">
        <span className="mr-2 text-[14px] font-medium">Delete</span>
        <Trash2 size={20} />
      </motion.div>
      <motion.div
        drag="x"
        dragDirectionLock
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.45}
        dragTransition={{ bounceStiffness: 500, bounceDamping: 32 }}
        style={{ x }}
        onDragEnd={onDragEnd}
        onTap={() => openOverlay({ kind: "expense", id: expense.id })}
        className="relative flex min-h-16 cursor-pointer items-center gap-3 bg-bg px-3 py-2.5"
      >
        <CategoryDot color={line.category?.color ?? "#ccc"} emoji={line.category?.emoji ?? "•"} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-[16px] font-medium">{expense.title || line.category?.name}</span>
            {expense.recurringId && <Repeat size={13} className="shrink-0 text-muted" aria-label="Recurring" />}
            {expense.receiptImageId && <Receipt size={13} className="shrink-0 text-muted" aria-label="Has receipt" />}
          </div>
          <div className="truncate text-[13px] text-muted">{line.sub}</div>
        </div>
        <div className="text-right">
          <div className={cx("text-[16px] font-medium tabular", line.income && "text-pos")}>
            {line.income ? "+" : ""}
            {formatINR(line.share)}
          </div>
          {line.side && <div className={cx("text-[12px] tabular", line.side.tone === "pos" ? "text-pos" : line.side.tone === "neg" ? "text-neg" : "text-muted")}>{line.side.text}</div>}
        </div>
      </motion.div>
    </motion.div>
  );
}
