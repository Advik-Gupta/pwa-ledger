"use client";

import { AnimatePresence, motion } from "motion/react";
import { Bell, Check, Copy, Download, ExternalLink, HandCoins, MessageCircle, Pencil, Plus, Share2 } from "lucide-react";
import { useMemo, useState } from "react";
import { deleteSettlement } from "@/lib/actions";
import { renderCard } from "@/lib/card";
import { csvBlob } from "@/lib/csv";
import { useData } from "@/lib/data";
import { dayLabel, shortDate, todayISO } from "@/lib/dates";
import { formatINR, rupeesString } from "@/lib/money";
import { defaultPaymentId, reminderText, sharedHistory } from "@/lib/people";
import { copyText, shareFile, shareText, whatsappLink } from "@/lib/share";
import { ME } from "@/lib/types";
import { openOverlay } from "@/lib/ui";
import { qrDataUrl, upiLink } from "@/lib/upi";
import { AnimatedNumber } from "./AnimatedNumber";
import { Sheet } from "./Sheet";
import { Avatar, Button, CategoryDot, cx, IconButton, spring } from "./ui";

export function PersonSheet({ id, z, onClose }: { entryKey: string; id: string; z: number; onClose: () => void }) {
  const { personById, balances, expenses, settlements, paymentIds, settings, categoryById } = useData();
  const person = personById.get(id);
  const balance = balances.get(id) ?? 0;
  const history = useMemo(() => sharedHistory(id, expenses, settlements), [id, expenses, settlements]);
  const [remind, setRemind] = useState(false);
  const upi = defaultPaymentId(paymentIds)?.upiId;

  if (!person) {
    return (
      <Sheet z={z} onClose={onClose} title="Person">
        <p className="px-5 pb-8 text-muted">This person was removed.</p>
      </Sheet>
    );
  }

  const message = reminderText({ person, balance, history, upi, myName: settings.myName });

  const shareSummary = async () => {
    const qr = balance > 0 && upi ? await qrDataUrl(upiLink({ pa: upi, pn: settings.myName, am: balance })) : undefined;
    const blob = await renderCard({
      title: `You and ${person.name}`,
      subtitle: `As of ${shortDate(todayISO())}`,
      hero: { label: balance > 0 ? `${person.name} owes you` : balance < 0 ? `You owe ${person.name}` : "All settled", value: formatINR(Math.abs(balance)), tone: balance > 0 ? "pos" : balance < 0 ? "neg" : undefined },
      rows: history.slice(0, 8).map((h) => ({
        label: `${shortDate(h.date)}  ${h.kind === "expense" ? h.expense.title || categoryById.get(h.expense.categoryId)?.name || "Expense" : h.settlement.kind === "loan" ? "Loan" : "Payment"}`,
        value: `${h.effect > 0 ? "+" : h.effect < 0 ? "−" : ""}${formatINR(Math.abs(h.effect))}`,
        tone: h.effect > 0 ? "pos" : h.effect < 0 ? "neg" : "muted",
      })),
      footer: balance > 0 && upi ? [`Pay to UPI: ${upi}`] : [],
      qr,
    });
    await shareFile(blob, `ledger-${person.name.toLowerCase().replace(/\s+/g, "-")}.png`, message);
  };

  const exportCSV = async () => {
    const rows: (string | number)[][] = [["Date", "Type", "Title", "Total", "Effect on balance"]];
    for (const h of [...history].reverse()) {
      if (h.kind === "expense") rows.push([h.date, "Expense", h.expense.title, rupeesString(h.expense.amountPaise), rupeesString(h.effect)]);
      else rows.push([h.date, h.settlement.kind === "loan" ? "Loan" : "Payment", h.settlement.note, rupeesString(h.settlement.amountPaise), rupeesString(h.effect)]);
    }
    await shareFile(csvBlob(rows), `${person.name.toLowerCase().replace(/\s+/g, "-")}.csv`);
  };

  return (
    <Sheet
      z={z}
      onClose={onClose}
      full
      title={null}
      action={
        <IconButton label="Edit person" onClick={() => openOverlay({ kind: "newPerson", editId: person.id })}>
          <Pencil size={18} />
        </IconButton>
      }
    >
      <div className="px-5 pb-8">
        <div className="flex flex-col items-center text-center">
          <Avatar name={person.name} color={person.color} size={72} />
          <h2 className="mt-3 text-[22px] font-semibold">{person.name}</h2>
          <p className={cx("mt-4 text-[15px]", balance > 0 ? "text-pos" : balance < 0 ? "text-neg" : "text-muted")}>
            {balance > 0 ? `${person.name.split(" ")[0]} owes you` : balance < 0 ? "You owe" : "All settled up"}
          </p>
          <AnimatedNumber
            value={Math.abs(balance)}
            from={Math.abs(balance)}
            className={cx("text-[44px] font-semibold leading-tight tracking-tight", balance > 0 ? "text-pos" : balance < 0 ? "text-neg" : "text-muted")}
          />
        </div>

        <div className="mt-5 grid grid-cols-3 gap-2">
          <ActionTile
            icon={balance < 0 ? <Check size={20} /> : <HandCoins size={20} />}
            label={balance < 0 ? "Mark paid" : "Settle up"}
            disabled={balance === 0}
            onClick={() => openOverlay({ kind: "settle", personId: person.id, direction: balance < 0 ? "out" : "in", amountPaise: Math.abs(balance) })}
          />
          <ActionTile icon={<Bell size={20} />} label="Remind" disabled={balance <= 0} onClick={() => setRemind((r) => !r)} />
          <ActionTile icon={<Plus size={20} />} label="Expense" onClick={() => openOverlay({ kind: "add", preset: { personIds: [person.id] } })} />
        </div>

        <AnimatePresence initial={false}>
          {remind && balance > 0 && (
            <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={spring} className="mt-3 rounded-[20px] bg-surface-2 p-4">
              <p className="whitespace-pre-wrap text-[14px] text-muted">{message}</p>
              <div className="mt-3 grid grid-cols-3 gap-2">
                <a href={whatsappLink(message, person.phone)} target="_blank" rel="noreferrer" className="flex h-11 items-center justify-center gap-1.5 rounded-xl bg-surface text-[14px] font-medium">
                  <MessageCircle size={16} /> WhatsApp
                </a>
                <button type="button" onClick={() => shareText(message)} className="flex h-11 items-center justify-center gap-1.5 rounded-xl bg-surface text-[14px] font-medium">
                  <Share2 size={16} /> Share
                </button>
                <button type="button" onClick={() => copyText(message)} className="flex h-11 items-center justify-center gap-1.5 rounded-xl bg-surface text-[14px] font-medium">
                  <Copy size={16} /> Copy
                </button>
              </div>
              {!upi && <p className="mt-2 text-[13px] text-muted">Add your UPI ID in Wallet to include a pay link.</p>}
            </motion.div>
          )}
        </AnimatePresence>

        {balance < 0 && person.upiId && (
          <div className="mt-3 flex items-center gap-2 rounded-[20px] bg-surface-2 p-3 pl-4">
            <div className="min-w-0 flex-1">
              <div className="text-[13px] text-muted">{person.name.split(" ")[0]}&apos;s UPI</div>
              <div className="truncate text-[15px] font-medium">{person.upiId}</div>
            </div>
            <IconButton label="Copy UPI ID" onClick={() => copyText(person.upiId ?? "", "UPI ID copied")} className="bg-surface">
              <Copy size={18} />
            </IconButton>
            <a href={upiLink({ pa: person.upiId, pn: person.name, am: -balance })} aria-label="Pay in a UPI app" className="flex h-11 items-center gap-1.5 rounded-full bg-accent px-4 text-[14px] font-medium text-accent-fg">
              Pay <ExternalLink size={14} />
            </a>
          </div>
        )}

        <div className="mt-6 flex items-center justify-between px-1 pb-2">
          <h3 className="text-[13px] font-medium uppercase tracking-wide text-muted">Shared history</h3>
          <div className="flex gap-1">
            <IconButton label="Share balance summary" onClick={shareSummary} className="bg-transparent">
              <Share2 size={18} />
            </IconButton>
            <IconButton label="Export CSV" onClick={exportCSV} className="bg-transparent">
              <Download size={18} />
            </IconButton>
          </div>
        </div>

        {history.length === 0 ? (
          <p className="rounded-[20px] bg-surface-2 px-4 py-6 text-center text-[15px] text-muted">Nothing shared yet.</p>
        ) : (
          <div className="relative">
            <div className="absolute bottom-4 left-[19px] top-4 w-px bg-line" />
            {history.map((h) => {
              const isExpense = h.kind === "expense";
              const category = isExpense ? categoryById.get(h.expense.categoryId) : undefined;
              return (
                <motion.button
                  key={h.id}
                  layout
                  type="button"
                  whileTap={{ scale: 0.985 }}
                  transition={spring}
                  onClick={() => (isExpense ? openOverlay({ kind: "expense", id: h.id }) : deleteSettlement(h.settlement))}
                  className="relative flex w-full items-center gap-3 py-2.5 text-left"
                >
                  {isExpense ? (
                    <CategoryDot color={category?.color ?? "#ccc"} emoji={category?.emoji ?? "•"} />
                  ) : (
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-2 text-muted">
                      <HandCoins size={18} />
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[15px] font-medium">
                      {isExpense
                        ? h.expense.title || category?.name
                        : h.settlement.kind === "loan"
                          ? h.settlement.fromId === ME
                            ? "You lent"
                            : "You borrowed"
                          : h.settlement.fromId === ME
                            ? "You paid"
                            : `${person.name.split(" ")[0]} paid you`}
                    </div>
                    <div className="truncate text-[13px] text-muted">
                      {dayLabel(h.date)}
                      {isExpense ? ` · ${h.expense.paidBy === ME ? "you paid" : h.expense.paidBy === id ? `${person.name.split(" ")[0]} paid` : "someone else paid"} ${formatINR(h.expense.amountPaise)}` : h.settlement.note ? ` · ${h.settlement.note}` : " · tap to remove"}
                    </div>
                  </div>
                  <span className={cx("text-[15px] font-medium tabular", h.effect > 0 ? "text-pos" : h.effect < 0 ? "text-neg" : "text-muted")}>
                    {h.effect > 0 ? "+" : h.effect < 0 ? "−" : ""}
                    {formatINR(Math.abs(h.effect))}
                  </span>
                </motion.button>
              );
            })}
          </div>
        )}
        <div className="mt-6">
          <Button block onClick={() => openOverlay({ kind: "loan", personId: person.id })}>
            <HandCoins size={18} /> Record a loan
          </Button>
        </div>
      </div>
    </Sheet>
  );
}

function ActionTile({ icon, label, onClick, disabled }: { icon: React.ReactNode; label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.95 }}
      transition={spring}
      onClick={onClick}
      disabled={disabled}
      className="flex h-[72px] flex-col items-center justify-center gap-1 rounded-[20px] bg-surface-2 text-[13px] font-medium disabled:opacity-40"
    >
      {icon}
      {label}
    </motion.button>
  );
}
