"use client";

import { Repeat, SkipForward, Trash2 } from "lucide-react";
import { useState } from "react";
import { useData } from "@/lib/data";
import { shortDate } from "@/lib/dates";
import { db } from "@/lib/db";
import { formatINR } from "@/lib/money";
import { makeRecurring, nextDate } from "@/lib/recurring";
import { buildSplits } from "@/lib/splits";
import { toast } from "@/lib/toast";
import type { RecurringInterval } from "@/lib/types";
import { Sheet } from "./Sheet";
import { Button, CategoryDot, IconButton, Segmented } from "./ui";

export function RecurringSheet({ z, onClose, fromExpenseId }: { z: number; onClose: () => void; fromExpenseId?: string }) {
  const { recurring, expenses, categoryById } = useData();
  const source = fromExpenseId ? expenses.find((e) => e.id === fromExpenseId && !e.recurringId) : undefined;
  const [interval, setInterval] = useState<RecurringInterval>("monthly");
  const [editing, setEditing] = useState<string>();
  const sorted = [...recurring].sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate));

  return (
    <Sheet z={z} onClose={onClose} title="Recurring">
      <div className="space-y-4 px-4 pb-8">
        {source && (
          <div className="space-y-3 rounded-[20px] bg-accent-soft p-4">
            <p className="text-[15px]">
              Repeat <b>{source.title || categoryById.get(source.categoryId)?.name}</b> for {formatINR(source.amountPaise)}. It gets added automatically when you open the app on the due date.
            </p>
            <Segmented
              id="interval"
              value={interval}
              onChange={setInterval}
              options={[
                { value: "monthly", label: "Monthly" },
                { value: "weekly", label: "Weekly" },
              ]}
            />
            <Button
              variant="primary"
              block
              onClick={async () => {
                const rule = await makeRecurring(source, interval);
                toast(`Repeats ${interval}, next on ${shortDate(rule.nextDueDate)}`);
              }}
            >
              <Repeat size={18} /> Make it repeat
            </Button>
          </div>
        )}
        {sorted.length === 0 && !source ? (
          <p className="px-1 py-6 text-center text-[15px] text-muted">Open any expense and tap Repeat to make it recurring, like rent or subscriptions.</p>
        ) : (
          <div className="divide-y divide-line rounded-[20px] bg-surface-2">
            {sorted.map((r) => {
              const c = categoryById.get(r.template.categoryId);
              return (
                <div key={r.id} className="flex items-center gap-3 px-4 py-3">
                  <CategoryDot color={c?.color ?? "#ccc"} emoji={c?.emoji ?? "•"} size={36} />
                  <div className="min-w-0 flex-1" onClick={() => setEditing(editing === r.id ? undefined : r.id)}>
                    <div className="truncate text-[15px] font-medium">{r.template.title || c?.name}</div>
                    {editing === r.id ? (
                      <AmountEditor
                        initial={r.template.amountPaise}
                        onSave={async (amount) => {
                          setEditing(undefined);
                          const participants = r.template.splits.map((x) => x.personId);
                          const result = r.template.splitType === "none" ? buildSplits("none", amount, []) : buildSplits(r.template.splitType, amount, participants, r.template.splitInput, r.template.paidBy);
                          if (result.error) {
                            toast("This split cannot be rescaled. Recreate it instead.");
                            return;
                          }
                          await db.recurring.put({ ...r, template: { ...r.template, amountPaise: amount, splits: result.splits } });
                          toast(`Now ${formatINR(amount)}`, () => db.recurring.put(r));
                        }}
                      />
                    ) : (
                      <div className="text-[13px] text-muted tabular">
                        {formatINR(r.template.amountPaise)} · {r.interval} · next {shortDate(r.nextDueDate)}
                      </div>
                    )}
                  </div>
                  <IconButton
                    label="Skip next"
                    className="bg-surface"
                    onClick={async () => {
                      await db.recurring.update(r.id, { nextDueDate: nextDate(r.nextDueDate, r.interval, r.anchorDay) });
                      toast(`Skipped ${shortDate(r.nextDueDate)}`, () => db.recurring.update(r.id, { nextDueDate: r.nextDueDate }));
                    }}
                  >
                    <SkipForward size={18} />
                  </IconButton>
                  <IconButton
                    label="Stop repeating"
                    className="bg-surface text-neg"
                    onClick={async () => {
                      await db.recurring.delete(r.id);
                      toast("Stopped repeating", () => db.recurring.put(r));
                    }}
                  >
                    <Trash2 size={18} />
                  </IconButton>
                </div>
              );
            })}
          </div>
        )}
        {sorted.length > 0 && <p className="px-1 text-[13px] text-muted">Tap a row to change its amount.</p>}
      </div>
    </Sheet>
  );
}

function AmountEditor({ initial, onSave }: { initial: number; onSave: (paise: number) => void }) {
  const [text, setText] = useState(String(initial / 100));
  const paise = Math.round((Number(text) || 0) * 100);
  return (
    <form
      className="mt-1 flex items-center gap-2"
      onClick={(e) => e.stopPropagation()}
      onSubmit={(e) => {
        e.preventDefault();
        if (paise > 0) onSave(paise);
      }}
    >
      <input autoFocus inputMode="decimal" value={text} onChange={(e) => setText(e.target.value.replace(/[^0-9.]/g, ""))} className="h-10 w-28 rounded-xl bg-surface px-3 tabular" />
      <button type="submit" className="h-10 rounded-xl bg-accent px-3 text-[14px] font-medium text-accent-fg">
        Save
      </button>
    </form>
  );
}
