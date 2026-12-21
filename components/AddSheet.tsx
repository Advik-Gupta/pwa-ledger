"use client";

import { AnimatePresence, motion } from "motion/react";
import { Check, Repeat, ScanLine, StickyNote } from "lucide-react";
import { useMemo, useState } from "react";
import { duplicateExpense, saveExpense } from "@/lib/actions";
import { evaluate, fromPaise, hasOperator, pressKey, type Key } from "@/lib/calc";
import { useData } from "@/lib/data";
import { addDays, shortDate, todayISO } from "@/lib/dates";
import { uid } from "@/lib/db";
import { formatINR } from "@/lib/money";
import { buildSplits } from "@/lib/splits";
import { categoryUsage, normalizeTitle, suggestCategory } from "@/lib/suggest";
import { ME, type Expense, type SplitType } from "@/lib/types";
import { replaceOverlay, type AddPreset } from "@/lib/ui";
import { Numpad } from "./Numpad";
import { PeoplePicker, PersonAvatar, usePersonName } from "./PeoplePicker";
import { Sheet } from "./Sheet";
import { Chip, cx, IconButton, Segmented, spring } from "./ui";

const SPLIT_TYPES: { value: Exclude<SplitType, "none" | "itemized">; label: string }[] = [
  { value: "equal", label: "Equal" },
  { value: "exact", label: "Exact" },
  { value: "percent", label: "%" },
  { value: "shares", label: "Shares" },
];

type Props = { entryKey: string; z: number; onClose: () => void; editId?: string; preset?: AddPreset };

export function AddSheet({ entryKey, z, onClose, editId, preset }: Props) {
  const { expenses, categories, groups, settings, categoryById, groupById } = useData();
  const nameOf = usePersonName();
  const editing = editId ? expenses.find((e) => e.id === editId) : undefined;
  const locked = editing?.splitType === "itemized";

  const [ordered] = useState(() => categoryUsage(expenses, categories, settings.lastCategoryId));
  const presetGroup = preset?.groupId ? groupById.get(preset.groupId) : undefined;
  const activeTrip = settings.activeTripId ? groupById.get(settings.activeTripId) : undefined;
  const tripDefault = !editing && !preset?.groupId && activeTrip && !activeTrip.archived ? activeTrip : undefined;

  const [expr, setExpr] = useState(editing ? fromPaise(editing.amountPaise) : fromPaise(preset?.amountPaise ?? 0));
  const [categoryId, setCategoryId] = useState(editing?.categoryId ?? preset?.categoryId ?? settings.lastCategoryId ?? settings.defaultCategoryId ?? "food");
  const [categoryTouched, setCategoryTouched] = useState(Boolean(editing || preset?.categoryId));
  const [mode, setMode] = useState<"me" | "split">(
    editing ? (editing.splitType === "none" ? "me" : "split") : preset?.personIds?.length || presetGroup ? "split" : "me",
  );
  const [modeTouched, setModeTouched] = useState(Boolean(editing || preset?.personIds || presetGroup));
  const [participants, setParticipants] = useState<string[]>(() => {
    if (editing && editing.splitType !== "none") return [...new Set(editing.splits.map((s) => s.personId))];
    if (presetGroup) return [ME, ...presetGroup.memberIds];
    return [ME, ...(preset?.personIds ?? [])];
  });
  const [paidBy, setPaidBy] = useState(editing?.paidBy ?? ME);
  const [splitType, setSplitType] = useState<SplitType>(
    editing && editing.splitType !== "none" ? editing.splitType : (preset?.splitType ?? (settings.lastSplitType && settings.lastSplitType !== "none" && settings.lastSplitType !== "itemized" ? settings.lastSplitType : "equal")),
  );
  const [splitInput, setSplitInput] = useState<Record<string, number>>(editing?.splitInput ?? {});
  const [title, setTitle] = useState(editing?.title ?? preset?.title ?? "");
  const [date, setDate] = useState(editing?.date ?? todayISO());
  const [note, setNote] = useState(editing?.note ?? "");
  const [showNote, setShowNote] = useState(Boolean(editing?.note));
  const [groupId, setGroupId] = useState<string | undefined>(editing?.groupId ?? preset?.groupId ?? tripDefault?.id);
  const [typing, setTyping] = useState(false);
  const [done, setDone] = useState(false);

  const amount = locked && editing ? editing.amountPaise : evaluate(expr);
  const isIncome = categoryById.get(categoryId)?.kind === "income";
  const splitting = mode === "split" && !isIncome;
  const payerOptions = [...new Set([ME, ...participants])];

  const splitResult = useMemo(() => {
    if (!splitting) return buildSplits("none", amount, []);
    if (locked && editing) return { splits: editing.splits };
    return buildSplits(splitType, amount, participants, splitInput, paidBy);
  }, [splitting, splitType, amount, participants, splitInput, locked, editing, paidBy]);

  const onlyPayer = splitting && splitResult.splits.length > 0 && splitResult.splits.every((s) => s.personId === paidBy);
  const error = amount <= 0 ? "" : (splitResult.error ?? (onlyPayer ? "Add someone else to split with" : ""));
  const canSave = amount > 0 && !error && !done;

  const last = useMemo(() => [...expenses].sort((a, b) => b.createdAt - a.createdAt)[0], [expenses]);
  const showShortcuts = !editing && expr === "" && !preset?.quick;

  const onTitle = (value: string) => {
    setTitle(value);
    if (!categoryTouched) {
      const suggested = suggestCategory(value, expenses, categories);
      if (suggested) setCategoryId(suggested);
    }
    if (!modeTouched) {
      const t = normalizeTitle(value);
      const past = t.length > 1 ? [...expenses].sort((a, b) => b.createdAt - a.createdAt).find((e) => normalizeTitle(e.title) === t && e.splitType !== "none" && e.splitType !== "itemized") : undefined;
      if (past) {
        setMode("split");
        setParticipants([...new Set(past.splits.map((s) => s.personId))]);
        setSplitType(past.splitType);
        setGroupId(past.groupId);
      }
    }
  };

  const pickGroup = (id: string | undefined) => {
    setGroupId(id);
    if (id) {
      const g = groupById.get(id);
      if (g) setParticipants([ME, ...g.memberIds]);
    }
  };

  const save = async () => {
    if (!canSave) return;
    const now = Date.now();
    const expense: Expense = {
      id: editing?.id ?? uid(),
      amountPaise: amount,
      title: title.trim(),
      categoryId,
      date,
      note: note.trim(),
      paidBy: splitting ? paidBy : ME,
      splitType: splitting ? (locked ? "itemized" : splitType) : "none",
      splits: splitResult.splits,
      splitInput: splitting && !locked && splitType !== "equal" ? splitInput : undefined,
      groupId: splitting || (groupId && groupById.get(groupId)?.kind === "trip") ? groupId : undefined,
      receiptImageId: editing?.receiptImageId,
      items: editing?.items,
      chargesEqual: editing?.chargesEqual,
      recurringId: editing?.recurringId,
      createdAt: editing?.createdAt ?? now,
      updatedAt: now,
    };
    setDone(true);
    await saveExpense(expense, editing);
    setTimeout(onClose, 340);
  };

  const footer = (
    <div>
      {!typing && !locked && (
        <div className="pb-3">
          <Numpad onKey={(k: Key) => setExpr((e) => pressKey(e, k))} />
        </div>
      )}
      <motion.button
        type="button"
        onClick={save}
        disabled={!canSave && !done}
        whileTap={{ scale: 0.97 }}
        transition={spring}
        className={cx(
          "relative flex h-14 w-full items-center justify-center overflow-hidden rounded-2xl text-[17px] font-semibold transition-colors duration-200",
          done ? "bg-pos text-white" : "bg-accent text-accent-fg disabled:opacity-40",
        )}
      >
        <AnimatePresence mode="popLayout" initial={false}>
          {done ? (
            <motion.span key="done" initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={spring} className="flex">
              <Check size={26} strokeWidth={3} />
            </motion.span>
          ) : (
            <motion.span key="save" exit={{ opacity: 0 }} className="tabular">
              {editing ? "Save changes" : amount > 0 ? `Save ${formatINR(amount)}` : "Save"}
            </motion.span>
          )}
        </AnimatePresence>
      </motion.button>
    </div>
  );

  return (
    <Sheet
      z={z}
      onClose={onClose}
      title={editing ? "Edit expense" : isIncome ? "Add income" : "Add expense"}
      action={
        !editing && (
          <IconButton label="Scan a bill" onClick={() => replaceOverlay(entryKey, { kind: "scan" })}>
            <ScanLine size={20} />
          </IconButton>
        )
      }
      footer={footer}
    >
      <div className="px-4 pb-2">
        <div className="flex flex-col items-center py-3">
          <div className={cx("tabular text-[52px] font-semibold leading-none tracking-tight", amount <= 0 && "text-faint")}>
            {locked ? formatINR(amount) : expr ? `₹${expr}` : "₹0"}
          </div>
          <div className="mt-1 h-5 text-[15px] text-muted tabular">{hasOperator(expr) ? `= ${formatINR(amount)}` : locked ? "Itemized bill, amount fixed" : ""}</div>
        </div>

        {showShortcuts && (last || settings.templates.length > 0) && (
          <div className="no-scrollbar -mx-4 mb-3 flex gap-2 overflow-x-auto px-4">
            {last && (
              <Chip
                onClick={async () => {
                  await duplicateExpense(last);
                  onClose();
                }}
              >
                <Repeat size={15} />
                <span className="max-w-32 truncate">{last.title || categoryById.get(last.categoryId)?.name}</span>
                <span className="text-muted tabular">{formatINR(last.amountPaise)}</span>
              </Chip>
            )}
            {settings.templates.map((t) => (
              <Chip
                key={t.id}
                onClick={() => {
                  setExpr(fromPaise(t.amountPaise));
                  setTitle(t.title);
                  setCategoryId(t.categoryId);
                  setCategoryTouched(true);
                }}
              >
                {categoryById.get(t.categoryId)?.emoji} {t.title} <span className="text-muted tabular">{formatINR(t.amountPaise)}</span>
              </Chip>
            ))}
          </div>
        )}

        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          {ordered.map((c) => (
            <Chip
              key={c.id}
              active={c.id === categoryId}
              onClick={() => {
                setCategoryId(c.id);
                setCategoryTouched(true);
              }}
            >
              <span>{c.emoji}</span>
              {c.name}
            </Chip>
          ))}
        </div>

        {!splitting && groupId && groupById.get(groupId)?.kind === "trip" && (
          <div className="mt-3 flex items-center gap-2 rounded-full bg-accent-soft py-1 pl-4 pr-1 text-[14px]">
            <span className="min-w-0 flex-1 truncate">
              Part of {groupById.get(groupId)?.emoji} {groupById.get(groupId)?.name}
            </span>
            <button type="button" onClick={() => setGroupId(undefined)} className="h-8 rounded-full bg-surface px-3 text-[13px] font-medium">
              Not this trip
            </button>
          </div>
        )}

        {!isIncome && !locked && (
          <div className="mt-4">
            <Segmented
              id={`mode-${entryKey}`}
              value={mode}
              onChange={(v) => {
                setMode(v);
                setModeTouched(true);
                const g = groupId ? groupById.get(groupId) : undefined;
                if (v === "split" && g && participants.length <= 1) setParticipants([ME, ...g.memberIds]);
              }}
              options={[
                { value: "me", label: "Just me" },
                { value: "split", label: "Split" },
              ]}
            />
          </div>
        )}

        {splitting && (
          <div className="mt-4 space-y-4">
            {!locked && groups.filter((g) => !g.archived).length > 0 && (
              <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
                <Chip active={!groupId} onClick={() => pickGroup(undefined)}>
                  No group
                </Chip>
                {groups
                  .filter((g) => !g.archived)
                  .map((g) => (
                    <Chip key={g.id} active={groupId === g.id} onClick={() => pickGroup(g.id)}>
                      {g.emoji} {g.name}
                    </Chip>
                  ))}
              </div>
            )}

            {!locked && <PeoplePicker selected={participants} onChange={setParticipants} />}

            <div>
              <div className="mb-2 px-1 text-[13px] text-muted">Paid by</div>
              <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
                {payerOptions.map((id) => (
                  <Chip key={id} active={paidBy === id} onClick={() => setPaidBy(id)}>
                    <PersonAvatar id={id} size={24} />
                    {nameOf(id)}
                  </Chip>
                ))}
              </div>
            </div>

            {!locked && (
              <div>
                <div className="mb-2 px-1 text-[13px] text-muted">Split</div>
                <Segmented id={`type-${entryKey}`} value={splitType as (typeof SPLIT_TYPES)[number]["value"]} onChange={(v) => {
                    setSplitType(v);
                    setSplitInput({});
                  }}
                  options={SPLIT_TYPES}
                />
                <SplitInputs
                  key={splitType}
                  type={splitType}
                  participants={participants}
                  input={splitInput}
                  onInput={setSplitInput}
                  shares={splitResult.splits}
                  amount={amount}
                  onTyping={setTyping}
                />
              </div>
            )}
            {error && <p className="px-1 text-[14px] text-neg">{error}</p>}
          </div>
        )}

        <div className="mt-4 space-y-3">
          <input
            value={title}
            onChange={(e) => onTitle(e.target.value)}
            onFocus={() => setTyping(true)}
            onBlur={() => setTyping(false)}
            placeholder="What was it for? (optional)"
            enterKeyHint="done"
            onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
            className="h-12 w-full rounded-2xl bg-surface-2 px-4"
          />
          <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
            <Chip active={date === todayISO()} onClick={() => setDate(todayISO())}>
              Today
            </Chip>
            <Chip active={date === addDays(todayISO(), -1)} onClick={() => setDate(addDays(todayISO(), -1))}>
              Yesterday
            </Chip>
            <label className={cx("relative inline-flex h-11 shrink-0 items-center rounded-full px-4 text-[15px]", date < addDays(todayISO(), -1) || date > todayISO() ? "bg-fg text-bg" : "bg-surface-2")}>
              {date < addDays(todayISO(), -1) || date > todayISO() ? shortDate(date) : "Pick date"}
              <input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} className="absolute inset-0 opacity-0" aria-label="Pick date" />
            </label>
            {!showNote && (
              <Chip onClick={() => setShowNote(true)}>
                <StickyNote size={15} /> Note
              </Chip>
            )}
          </div>
          {showNote && (
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              onFocus={() => setTyping(true)}
              onBlur={() => setTyping(false)}
              placeholder="Note"
              rows={2}
              className="w-full resize-none rounded-2xl bg-surface-2 px-4 py-3"
            />
          )}
        </div>
      </div>
    </Sheet>
  );
}

function SplitInputs({
  type,
  participants,
  input,
  onInput,
  shares,
  amount,
  onTyping,
}: {
  type: SplitType;
  participants: string[];
  input: Record<string, number>;
  onInput: (v: Record<string, number>) => void;
  shares: { personId: string; sharePaise: number }[];
  amount: number;
  onTyping: (v: boolean) => void;
}) {
  const nameOf = usePersonName();
  const [raw, setRaw] = useState<Record<string, string>>(() =>
    Object.fromEntries(Object.entries(input).map(([k, v]) => [k, type === "exact" ? String(v / 100) : String(v)])),
  );
  const shareOf = (id: string) => shares.find((s) => s.personId === id)?.sharePaise ?? 0;

  if (type === "equal") {
    if (participants.length === 0 || amount <= 0) return null;
    return <p className="mt-2 px-1 text-[14px] text-muted tabular">{formatINR(shareOf(participants[0]))} each across {participants.length}</p>;
  }

  return (
    <div className="mt-3 divide-y divide-line rounded-2xl bg-surface-2">
      {participants.map((id) => (
        <div key={id} className="flex items-center gap-3 px-3 py-2">
          <PersonAvatar id={id} size={32} />
          <div className="min-w-0 flex-1">
            <div className="truncate text-[15px]">{nameOf(id)}</div>
            {type !== "exact" && <div className="text-[13px] text-muted tabular">{formatINR(shareOf(id))}</div>}
          </div>
          <div className="flex items-center gap-1 rounded-xl bg-surface px-3">
            {type === "exact" && <span className="text-muted">₹</span>}
            <input
              inputMode="decimal"
              value={raw[id] ?? ""}
              placeholder="0"
              onFocus={() => onTyping(true)}
              onBlur={() => onTyping(false)}
              onChange={(e) => {
                const text = e.target.value.replace(/[^0-9.]/g, "");
                const n = Number(text);
                setRaw({ ...raw, [id]: text });
                onInput({ ...input, [id]: Number.isFinite(n) ? (type === "exact" ? Math.round(n * 100) : n) : 0 });
              }}
              className="h-10 w-20 text-right tabular"
            />
            {type === "percent" && <span className="text-muted">%</span>}
            {type === "shares" && <span className="text-[13px] text-muted">×</span>}
          </div>
        </div>
      ))}
    </div>
  );
}
