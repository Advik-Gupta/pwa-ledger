"use client";

import { Search, SlidersHorizontal } from "lucide-react";
import { useDeferredValue, useMemo, useState } from "react";
import { useData } from "@/lib/data";
import { formatINR } from "@/lib/money";
import { spent } from "@/lib/stats";
import { ME } from "@/lib/types";
import { ExpenseRow } from "./ExpenseRow";
import { PersonAvatar } from "./PeoplePicker";
import { Sheet } from "./Sheet";
import { Chip, cx, inputClass } from "./ui";

export function SearchSheet({ z, onClose, categoryId }: { z: number; onClose: () => void; categoryId?: string }) {
  const { expenses, categories, people, categoryById, personById, groupById } = useData();
  const [query, setQuery] = useState("");
  const [showFilters, setShowFilters] = useState(Boolean(categoryId));
  const [category, setCategory] = useState<string | undefined>(categoryId);
  const [person, setPerson] = useState<string>();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [min, setMin] = useState("");
  const [max, setMax] = useState("");
  const q = useDeferredValue(query.trim().toLowerCase());

  const results = useMemo(() => {
    const minP = min ? Math.round(Number(min) * 100) : undefined;
    const maxP = max ? Math.round(Number(max) * 100) : undefined;
    return expenses
      .filter((e) => {
        if (category && e.categoryId !== category) return false;
        if (person && e.paidBy !== person && !e.splits.some((s) => s.personId === person)) return false;
        if (from && e.date < from) return false;
        if (to && e.date > to) return false;
        if (minP !== undefined && e.amountPaise < minP) return false;
        if (maxP !== undefined && e.amountPaise > maxP) return false;
        if (!q) return true;
        const haystack = [
          e.title,
          e.note,
          categoryById.get(e.categoryId)?.name,
          e.groupId ? groupById.get(e.groupId)?.name : "",
          ...e.splits.map((s) => (s.personId === ME ? "" : personById.get(s.personId)?.name)),
          ...(e.items ?? []).map((i) => i.name),
          String(e.amountPaise / 100),
        ]
          .join(" ")
          .toLowerCase();
        return haystack.includes(q);
      })
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt)
      .slice(0, 200);
  }, [expenses, q, category, person, from, to, min, max, categoryById, personById, groupById]);

  const active = [category, person, from, to, min, max].filter(Boolean).length;
  const searching = Boolean(q) || active > 0;

  return (
    <Sheet z={z} onClose={onClose} full title="Search">
      <div className="px-4 pb-8">
        <div className="flex gap-2">
          <label className="flex h-12 flex-1 items-center gap-2 rounded-2xl bg-surface-2 px-4">
            <Search size={18} className="text-muted" />
            <input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Titles, people, items, notes" className="h-full flex-1" enterKeyHint="search" />
          </label>
          <button
            type="button"
            aria-label="Filters"
            onClick={() => setShowFilters((s) => !s)}
            className={cx("relative flex h-12 w-12 items-center justify-center rounded-2xl", showFilters ? "bg-fg text-bg" : "bg-surface-2")}
          >
            <SlidersHorizontal size={18} />
            {active > 0 && <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-accent text-[11px] text-accent-fg">{active}</span>}
          </button>
        </div>

        {showFilters && (
          <div className="mt-4 space-y-4">
            <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
              {categories.map((c) => (
                <Chip key={c.id} active={category === c.id} onClick={() => setCategory(category === c.id ? undefined : c.id)}>
                  {c.emoji} {c.name}
                </Chip>
              ))}
            </div>
            {people.length > 0 && (
              <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
                {people.map((p) => (
                  <Chip key={p.id} active={person === p.id} onClick={() => setPerson(person === p.id ? undefined : p.id)}>
                    <PersonAvatar id={p.id} size={24} /> {p.name}
                  </Chip>
                ))}
              </div>
            )}
            <div className="grid grid-cols-2 gap-2">
              <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From date" className={inputClass} />
              <input type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="To date" className={inputClass} />
              <input inputMode="decimal" value={min} onChange={(e) => setMin(e.target.value.replace(/[^0-9.]/g, ""))} placeholder="Min ₹" className={inputClass} />
              <input inputMode="decimal" value={max} onChange={(e) => setMax(e.target.value.replace(/[^0-9.]/g, ""))} placeholder="Max ₹" className={inputClass} />
            </div>
            {active > 0 && (
              <button
                type="button"
                onClick={() => {
                  setCategory(undefined);
                  setPerson(undefined);
                  setFrom("");
                  setTo("");
                  setMin("");
                  setMax("");
                }}
                className="h-10 px-1 text-[14px] text-accent"
              >
                Clear filters
              </button>
            )}
          </div>
        )}

        {searching && (
          <p className="mt-4 px-1 text-[13px] text-muted tabular">
            {results.length} {results.length === 1 ? "result" : "results"} · your share {formatINR(spent(results, categoryById))}
          </p>
        )}
        <div className="-mx-1 mt-2">
          {(searching ? results : results.slice(0, 20)).map((e) => (
            <ExpenseRow key={e.id} expense={e} />
          ))}
        </div>
      </div>
    </Sheet>
  );
}
