"use client";

import { motion } from "motion/react";
import { Check } from "lucide-react";
import { formatINR } from "@/lib/money";
import { itemizedBreakdown, itemWeights } from "@/lib/splits";
import type { Item } from "@/lib/types";
import { AnimatedNumber } from "./AnimatedNumber";
import { PeoplePicker, PersonAvatar, usePersonName } from "./PeoplePicker";
import { Chip, cx, Segmented, spring } from "./ui";

type Props = {
  items: Item[];
  totalPaise: number;
  participants: string[];
  paidBy: string;
  chargesEqual: boolean;
  onItems: (items: Item[]) => void;
  onParticipants: (ids: string[]) => void;
  onPaidBy: (id: string) => void;
  onChargesEqual: (v: boolean) => void;
};

export function ScanSplit({ items, totalPaise, participants, paidBy, chargesEqual, onItems, onParticipants, onPaidBy, onChargesEqual }: Props) {
  const nameOf = usePersonName();
  const breakdown = itemizedBreakdown(items, participants, totalPaise, chargesEqual);
  const extras = totalPaise - items.reduce((s, i) => s + i.pricePaise, 0);

  const cycle = (item: Item, personId: string) => {
    const max = Math.max(1, item.qty);
    const current = item.weights[personId] ?? 0;
    const next = current >= max ? 0 : current + 1;
    onItems(items.map((i) => (i.id === item.id ? { ...i, weights: { ...i.weights, [personId]: next } } : i)));
  };

  const setAll = (weight: number) => onItems(items.map((i) => ({ ...i, weights: Object.fromEntries(participants.map((p) => [p, weight])) })));

  return (
    <div className="flex h-full flex-col">
      <div className="scroll-y min-h-0 flex-1 px-4 pb-4">
        <div className="mb-2 px-1 text-[13px] text-muted">Who was there?</div>
        <PeoplePicker selected={participants} onChange={onParticipants} />

        {participants.length > 0 && (
          <>
            <div className="mt-4 flex items-center gap-2">
              <span className="flex-1 px-1 text-[13px] text-muted">Tap who had what. Tap again on multi-quantity items to give someone more units.</span>
            </div>
            <div className="mt-2 flex gap-2">
              <Chip onClick={() => setAll(1)}>Select all</Chip>
              <Chip onClick={() => setAll(0)}>Split everything equally</Chip>
            </div>

            <div className="no-scrollbar -mx-4 mt-3 overflow-x-auto px-4">
              <table className="w-full border-separate border-spacing-y-1.5">
                <thead>
                  <tr>
                    <th className="sticky left-0 z-10 bg-surface" />
                    {participants.map((p) => (
                      <th key={p} className="px-1 pb-1 font-normal">
                        <div className="flex flex-col items-center gap-0.5">
                          <PersonAvatar id={p} size={32} />
                          <span className="max-w-14 truncate text-[11px] text-muted">{nameOf(p)}</span>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => {
                    const sharedByAll = participants.every((p) => (item.weights[p] ?? 0) === 0);
                    const weights = itemWeights(item, participants);
                    return (
                      <tr key={item.id}>
                        <td className="sticky left-0 z-10 max-w-[150px] rounded-l-2xl bg-surface-2 py-2 pl-3 pr-2">
                          <div className="truncate text-[14px] font-medium">{item.name || "Item"}</div>
                          <div className="text-[12px] text-muted tabular">
                            {item.qty > 1 ? `${item.qty} × ` : ""}
                            {formatINR(item.pricePaise)}
                            {sharedByAll ? " · shared by all" : ""}
                          </div>
                        </td>
                        {participants.map((p, pi) => {
                          const w = item.weights[p] ?? 0;
                          return (
                            <td key={p} className={cx("bg-surface-2 px-1 text-center", pi === participants.length - 1 && "rounded-r-2xl")}>
                              <motion.button
                                type="button"
                                whileTap={{ scale: 0.85 }}
                                transition={spring}
                                onClick={() => cycle(item, p)}
                                aria-label={`${nameOf(p)} had ${item.name}`}
                                className={cx(
                                  "mx-auto flex h-11 w-11 items-center justify-center rounded-full text-[13px] font-semibold transition-colors",
                                  w > 0 ? "bg-accent text-accent-fg" : sharedByAll ? "border border-dashed border-faint text-faint" : "bg-surface text-transparent",
                                )}
                              >
                                {w > 1 ? `×${w}` : w === 1 ? <Check size={16} strokeWidth={3} /> : sharedByAll && weights[pi] > 0 ? "all" : ""}
                              </motion.button>
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {extras !== 0 && (
              <div className="mt-4">
                <div className="mb-2 px-1 text-[13px] text-muted">
                  Tax, service and discounts ({formatINR(extras)}) are shared
                </div>
                <Segmented
                  id="charges"
                  value={chargesEqual ? "equal" : "prop"}
                  onChange={(v) => onChargesEqual(v === "equal")}
                  options={[
                    { value: "prop", label: "By what they had" },
                    { value: "equal", label: "Equally" },
                  ]}
                />
              </div>
            )}

            <div className="mt-4">
              <div className="mb-2 px-1 text-[13px] text-muted">Who paid the bill?</div>
              <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
                {participants.map((p) => (
                  <Chip key={p} active={paidBy === p} onClick={() => onPaidBy(p)}>
                    <PersonAvatar id={p} size={24} /> {nameOf(p)}
                  </Chip>
                ))}
              </div>
              <p className="mt-2 px-1 text-[13px] text-muted">Paid in cash and getting paid back on UPI? Pick yourself.</p>
            </div>
          </>
        )}
      </div>

      {participants.length > 0 && (
        <div className="no-scrollbar flex shrink-0 gap-2 overflow-x-auto border-t border-line px-4 py-3">
          {breakdown.map((b) => (
            <div key={b.personId} className="flex shrink-0 items-center gap-2 rounded-full bg-surface-2 py-1.5 pl-1.5 pr-3">
              <PersonAvatar id={b.personId} size={28} />
              <AnimatedNumber value={b.sharePaise} from={b.sharePaise} className="text-[15px] font-semibold" />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
