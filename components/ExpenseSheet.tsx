"use client";

import { AnimatePresence, motion } from "motion/react";
import { Copy, Pencil, Repeat, Star, Trash2 } from "lucide-react";
import { useState } from "react";
import { deleteExpense, duplicateExpense } from "@/lib/actions";
import { useData } from "@/lib/data";
import { dayLabel } from "@/lib/dates";
import { uid, updateSettings } from "@/lib/db";
import { myShare } from "@/lib/ledger";
import { formatINR } from "@/lib/money";
import { itemizedBreakdown } from "@/lib/splits";
import { toast } from "@/lib/toast";
import { ME } from "@/lib/types";
import { openOverlay, replaceOverlay } from "@/lib/ui";
import { useBlobUrl, useImageRecord } from "@/lib/useImage";
import { PersonAvatar, usePersonName } from "./PeoplePicker";
import { Sheet } from "./Sheet";
import { Button, CategoryDot, Money } from "./ui";

export function ExpenseSheet({ entryKey, id, z, onClose }: { entryKey: string; id: string; z: number; onClose: () => void }) {
  const { expenses, categoryById, groupById, settings, recurring } = useData();
  const nameOf = usePersonName();
  const expense = expenses.find((e) => e.id === id);
  const blob = useImageRecord(expense?.receiptImageId);
  const url = useBlobUrl(blob);
  const [zoom, setZoom] = useState(false);

  if (!expense) {
    return (
      <Sheet z={z} onClose={onClose} title="Expense">
        <p className="px-5 pb-8 text-muted">This expense was deleted.</p>
      </Sheet>
    );
  }

  const category = categoryById.get(expense.categoryId);
  const group = expense.groupId ? groupById.get(expense.groupId) : undefined;
  const share = myShare(expense);
  const rule = expense.recurringId ? recurring.find((r) => r.id === expense.recurringId) : undefined;
  const participants = [...new Set(expense.splits.map((s) => s.personId))];
  const itemRows = expense.items && expense.splitType === "itemized" ? itemizedBreakdown(expense.items, participants, expense.amountPaise, Boolean(expense.chargesEqual)) : null;

  const saveTemplate = async () => {
    await updateSettings({
      templates: [...settings.templates, { id: uid(), title: expense.title || category?.name || "Quick", amountPaise: expense.amountPaise, categoryId: expense.categoryId }],
    });
    toast("Added to quick add");
  };

  return (
    <Sheet z={z} onClose={onClose} full title={null}>
      <div className="px-5 pb-6">
        <div className="flex flex-col items-center text-center">
          <CategoryDot color={category?.color ?? "#ccc"} emoji={category?.emoji ?? "•"} size={64} />
          <h2 className="mt-3 text-[20px] font-semibold">{expense.title || category?.name}</h2>
          <p className="text-[15px] text-muted">
            {category?.name} · {dayLabel(expense.date)}
            {group ? ` · ${group.emoji} ${group.name}` : ""}
          </p>
          {expense.addedBy && expense.addedBy !== ME && <p className="text-[13px] text-muted">Added by {nameOf(expense.addedBy)}</p>}
          <Money paise={expense.amountPaise} className="mt-4 text-[44px] font-semibold leading-none tracking-tight" />
          {expense.splitType !== "none" && (
            <p className="mt-2 text-[15px] text-muted tabular">
              Your share {formatINR(share)} · {expense.paidBy === ME ? "you paid" : `${nameOf(expense.paidBy)} paid`}
            </p>
          )}
          {rule && (
            <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-surface-2 px-3 py-1 text-[13px] text-muted">
              <Repeat size={13} /> Repeats {rule.interval}
            </p>
          )}
        </div>

        {expense.splitType !== "none" && (
          <div className="mt-6 rounded-[20px] bg-surface-2">
            {(itemRows ?? expense.splits.map((s) => ({ personId: s.personId, sharePaise: s.sharePaise, itemsPaise: 0, chargesPaise: 0 }))).map((s) => (
              <div key={s.personId} className="flex items-center gap-3 px-4 py-3">
                <PersonAvatar id={s.personId} size={36} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[15px] font-medium">{nameOf(s.personId)}</div>
                  <div className="text-[13px] text-muted tabular">
                    {s.personId === expense.paidBy ? `paid ${formatINR(expense.amountPaise)}` : s.personId === ME ? "your share" : "owes"}
                    {itemRows ? ` · items ${formatINR(s.itemsPaise)}, extras ${formatINR(s.chargesPaise)}` : ""}
                  </div>
                </div>
                <Money paise={s.sharePaise} className="text-[15px] font-medium" />
              </div>
            ))}
          </div>
        )}

        {expense.items && expense.items.length > 0 && (
          <div className="mt-6">
            <h3 className="px-1 pb-2 text-[13px] font-medium uppercase tracking-wide text-muted">Items</h3>
            <div className="rounded-[20px] bg-surface-2">
              {expense.items.map((item) => (
                <div key={item.id} className="flex items-center gap-3 px-4 py-2.5">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[15px]">{item.name}</div>
                    <div className="truncate text-[13px] text-muted">
                      {item.qty > 1 ? `${item.qty} × ` : ""}
                      {Object.entries(item.weights).filter(([, w]) => w > 0).length === 0
                        ? "shared by all"
                        : Object.entries(item.weights)
                            .filter(([, w]) => w > 0)
                            .map(([pid, w]) => `${nameOf(pid)}${w > 1 ? ` ×${w}` : ""}`)
                            .join(", ")}
                    </div>
                  </div>
                  <Money paise={item.pricePaise} className="text-[15px]" />
                </div>
              ))}
            </div>
          </div>
        )}

        {expense.note && <p className="mt-6 whitespace-pre-wrap rounded-[20px] bg-surface-2 px-4 py-3 text-[15px]">{expense.note}</p>}

        {url && (
          <button type="button" onClick={() => setZoom(true)} className="mt-6 block w-full overflow-hidden rounded-[20px] hairline">
            <img src={url} alt="Receipt" className="max-h-72 w-full object-cover object-top" />
          </button>
        )}

        <div className="mt-6 grid grid-cols-2 gap-2">
          <Button onClick={() => replaceOverlay(entryKey, { kind: "add", editId: expense.id })}>
            <Pencil size={18} /> Edit
          </Button>
          <Button
            onClick={async () => {
              await duplicateExpense(expense);
              onClose();
            }}
          >
            <Copy size={18} /> Duplicate
          </Button>
          {!expense.recurringId && expense.splitType !== "itemized" && (
            <Button onClick={() => openOverlay({ kind: "recurring", fromExpenseId: expense.id })}>
              <Repeat size={18} /> Repeat
            </Button>
          )}
          <Button onClick={saveTemplate}>
            <Star size={18} /> Quick add
          </Button>
          <Button
            variant="danger"
            className="col-span-2"
            onClick={async () => {
              onClose();
              await deleteExpense(expense);
            }}
          >
            <Trash2 size={18} /> Delete
          </Button>
        </div>
      </div>

      <AnimatePresence>
        {zoom && url && (
          <motion.div
            className="fixed inset-0 z-[200] flex items-center justify-center bg-black"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setZoom(false)}
          >
            <img src={url} alt="Receipt" className="max-h-full max-w-full object-contain" />
          </motion.div>
        )}
      </AnimatePresence>
    </Sheet>
  );
}
