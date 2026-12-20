"use client";

import { AnimatePresence, motion } from "motion/react";
import { ChevronDown, CircleAlert, CircleCheck, Copy, Plus, X } from "lucide-react";
import { useState } from "react";
import { useData } from "@/lib/data";
import { uid } from "@/lib/db";
import { formatINR } from "@/lib/money";
import { copyText } from "@/lib/share";
import type { Item } from "@/lib/types";
import { Chip, cx, spring } from "./ui";

export type ChargeRow = { id: string; label: string; paise: number };

export type ScanDraft = {
  title: string;
  date: string;
  categoryId: string;
  note: string;
  items: Item[];
  charges: ChargeRow[];
  totalPaise: number;
  rawText: string;
};

export function MoneyInput({ paise, onChange, className, placeholder = "0" }: { paise: number; onChange: (p: number) => void; className?: string; placeholder?: string }) {
  const [text, setText] = useState(paise ? String(paise / 100) : "");
  return (
    <input
      inputMode="decimal"
      value={text}
      placeholder={placeholder}
      onChange={(e) => {
        const cleaned = e.target.value.replace(/[^0-9.-]/g, "");
        setText(cleaned);
        const n = Number(cleaned);
        onChange(Number.isFinite(n) ? Math.round(n * 100) : 0);
      }}
      className={cx("tabular", className)}
    />
  );
}

export function draftComputed(d: ScanDraft): number {
  return d.items.reduce((s, i) => s + i.pricePaise, 0) + d.charges.reduce((s, c) => s + c.paise, 0);
}

export function ScanReview({ draft, onChange }: { draft: ScanDraft; onChange: (d: ScanDraft) => void }) {
  const { categories } = useData();
  const [showRaw, setShowRaw] = useState(draft.items.length === 0 && draft.rawText.length > 0);
  const [totalKey, setTotalKey] = useState(0);
  const computed = draftComputed(draft);
  const diff = draft.totalPaise - computed;
  const matches = draft.items.length > 0 && Math.abs(diff) <= 200;

  const setItem = (id: string, patch: Partial<Item>) => onChange({ ...draft, items: draft.items.map((i) => (i.id === id ? { ...i, ...patch, flagged: false } : i)) });
  const setCharge = (id: string, patch: Partial<ChargeRow>) => onChange({ ...draft, charges: draft.charges.map((c) => (c.id === id ? { ...c, ...patch } : c)) });

  return (
    <div className="space-y-5 px-4 pb-6">
      <div className="space-y-3">
        <input value={draft.title} onChange={(e) => onChange({ ...draft, title: e.target.value })} placeholder="Where was this?" className="h-12 w-full rounded-2xl bg-surface-2 px-4 text-[17px] font-medium" />
        <div className="flex gap-2">
          <input type="date" value={draft.date} onChange={(e) => e.target.value && onChange({ ...draft, date: e.target.value })} className="h-12 flex-1 rounded-2xl bg-surface-2 px-4" aria-label="Bill date" />
        </div>
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
          {categories
            .filter((c) => c.kind === "expense")
            .map((c) => (
              <Chip key={c.id} active={draft.categoryId === c.id} onClick={() => onChange({ ...draft, categoryId: c.id })}>
                {c.emoji} {c.name}
              </Chip>
            ))}
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between px-1 pb-2">
          <h3 className="text-[13px] font-medium uppercase tracking-wide text-muted">Items</h3>
          <span className="text-[13px] text-muted">name · qty · price</span>
        </div>
        <div className="space-y-2">
          <AnimatePresence initial={false}>
            {draft.items.map((item) => (
              <motion.div
                key={item.id}
                layout
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: -40 }}
                transition={spring}
                className={cx("flex items-center gap-2 rounded-2xl p-1.5 pl-3", item.flagged ? "bg-warn-soft" : "bg-surface-2")}
              >
                <input value={item.name} onChange={(e) => setItem(item.id, { name: e.target.value })} placeholder="Item" className="h-11 min-w-0 flex-1" />
                <input
                  inputMode="numeric"
                  value={item.qty || ""}
                  onChange={(e) => setItem(item.id, { qty: Math.max(0, Math.round(Number(e.target.value.replace(/\D/g, "")) || 0)) })}
                  aria-label="Quantity"
                  className="h-11 w-10 rounded-xl bg-surface text-center tabular"
                />
                <div className="flex h-11 items-center rounded-xl bg-surface px-2">
                  <span className="text-muted">₹</span>
                  <MoneyInput paise={item.pricePaise} onChange={(p) => setItem(item.id, { pricePaise: p })} className="w-16 text-right" />
                </div>
                <button type="button" aria-label="Remove item" onClick={() => onChange({ ...draft, items: draft.items.filter((i) => i.id !== item.id) })} className="flex h-11 w-9 items-center justify-center text-muted">
                  <X size={18} />
                </button>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
        {draft.items.some((i) => i.flagged) && <p className="mt-2 px-1 text-[13px] text-warn">Highlighted lines looked uncertain. Give them a quick check.</p>}
        <button
          type="button"
          onClick={() => onChange({ ...draft, items: [...draft.items, { id: uid(), name: "", qty: 1, pricePaise: 0, weights: {} }] })}
          className="mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-faint text-[15px] text-muted"
        >
          <Plus size={18} /> Add item
        </button>
      </div>

      <div>
        <h3 className="px-1 pb-2 text-[13px] font-medium uppercase tracking-wide text-muted">Tax, service, discount</h3>
        <div className="space-y-2">
          {draft.charges.map((c) => (
            <div key={c.id} className="flex items-center gap-2 rounded-2xl bg-surface-2 p-1.5 pl-3">
              <input value={c.label} onChange={(e) => setCharge(c.id, { label: e.target.value })} className="h-11 min-w-0 flex-1" />
              <div className="flex h-11 items-center rounded-xl bg-surface px-2">
                <span className="text-muted">₹</span>
                <MoneyInput paise={c.paise} onChange={(p) => setCharge(c.id, { paise: p })} className="w-20 text-right" />
              </div>
              <button type="button" aria-label="Remove charge" onClick={() => onChange({ ...draft, charges: draft.charges.filter((x) => x.id !== c.id) })} className="flex h-11 w-9 items-center justify-center text-muted">
                <X size={18} />
              </button>
            </div>
          ))}
        </div>
        <div className="mt-2 flex gap-2">
          {["GST", "Service charge", "Discount"].map((label) => (
            <Chip key={label} onClick={() => onChange({ ...draft, charges: [...draft.charges, { id: uid(), label, paise: 0 }] })}>
              <Plus size={14} /> {label}
            </Chip>
          ))}
        </div>
        <p className="mt-2 px-1 text-[13px] text-muted">Enter discounts as a minus amount.</p>
      </div>

      <div className={cx("rounded-[20px] p-4", matches ? "bg-pos-soft" : "bg-warn-soft")}>
        <div className="flex items-center gap-3">
          <span className="flex-1 text-[16px] font-medium">Bill total</span>
          <div className="flex h-11 items-center rounded-xl bg-surface px-3">
            <span className="text-muted">₹</span>
            <MoneyInput key={totalKey} paise={draft.totalPaise} onChange={(p) => onChange({ ...draft, totalPaise: p })} className="w-24 text-right text-[17px] font-semibold" />
          </div>
        </div>
        <div className={cx("mt-2 flex items-start gap-2 text-[14px]", matches ? "text-pos" : "text-warn")}>
          {matches ? <CircleCheck size={18} className="mt-0.5 shrink-0" /> : <CircleAlert size={18} className="mt-0.5 shrink-0" />}
          <span className="tabular">
            {matches
              ? `Items and charges add up to ${formatINR(computed)}. Matches.`
              : draft.items.length === 0
                ? "Add the items to split, or just set the total."
                : `Items and charges add up to ${formatINR(computed)}, ${formatINR(Math.abs(diff))} ${diff > 0 ? "short of" : "over"} the total. Check totals.`}
          </span>
        </div>
        {!matches && computed > 0 && (
          <button type="button" onClick={() => {
              onChange({ ...draft, totalPaise: computed });
              setTotalKey((k) => k + 1);
            }} className="mt-2 h-10 px-1 text-[14px] font-medium text-accent">
            Use {formatINR(computed)} as total
          </button>
        )}
      </div>

      {draft.rawText && (
        <div className="rounded-[20px] bg-surface-2">
          <button type="button" onClick={() => setShowRaw((s) => !s)} className="flex h-12 w-full items-center gap-2 px-4 text-[15px]">
            <span className="flex-1 text-left">Raw text from the photo</span>
            <ChevronDown size={18} className={cx("transition-transform", showRaw && "rotate-180")} />
          </button>
          {showRaw && (
            <div className="px-4 pb-4">
              <pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded-xl bg-surface p-3 text-[13px] text-muted" style={{ userSelect: "text" }}>
                {draft.rawText}
              </pre>
              <button type="button" onClick={() => copyText(draft.rawText)} className="mt-2 flex h-10 items-center gap-1.5 text-[14px] text-accent">
                <Copy size={15} /> Copy text
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
