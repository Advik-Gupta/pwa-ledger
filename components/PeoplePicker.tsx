"use client";

import { motion } from "motion/react";
import { Check, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { createPerson } from "@/lib/actions";
import { useData } from "@/lib/data";
import { peopleByRecency } from "@/lib/suggest";
import { ME } from "@/lib/types";
import { Avatar, cx, MeAvatar, spring } from "./ui";

export function PersonAvatar({ id, size = 40, ring }: { id: string; size?: number; ring?: boolean }) {
  const { personById } = useData();
  if (id === ME) return <MeAvatar size={size} ring={ring} />;
  const p = personById.get(id);
  return <Avatar name={p?.name ?? "?"} color={p?.color ?? "#ccc"} size={size} ring={ring} />;
}

export function usePersonName() {
  const { personById } = useData();
  return (id: string) => (id === ME ? "You" : (personById.get(id)?.name ?? "Someone"));
}

export function PeoplePicker({ selected, onChange, includeMe = true }: { selected: string[]; onChange: (ids: string[]) => void; includeMe?: boolean }) {
  const { people, expenses } = useData();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const name0 = usePersonName();

  const ordered = useMemo(() => {
    const active = people.filter((p) => !p.archived).map((p) => p.id);
    return peopleByRecency(expenses, active);
  }, [people, expenses]);

  const ids = includeMe ? [ME, ...ordered] : ordered;

  const toggle = (id: string) => onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);

  const submit = async () => {
    const trimmed = name.trim();
    setAdding(false);
    setName("");
    if (!trimmed) return;
    const person = await createPerson(trimmed);
    onChange([...selected, person.id]);
  };

  return (
    <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 py-1">
      {ids.map((id) => {
        const on = selected.includes(id);
        return (
          <motion.button key={id} type="button" whileTap={{ scale: 0.92 }} transition={spring} onClick={() => toggle(id)} className="flex w-16 shrink-0 flex-col items-center gap-1">
            <span className="relative">
              <span className={cx("block transition-opacity", !on && "opacity-45")}>
                <PersonAvatar id={id} size={48} />
              </span>
              {on && (
                <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={spring} className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-accent text-accent-fg ring-2 ring-surface">
                  <Check size={12} strokeWidth={3} />
                </motion.span>
              )}
            </span>
            <span className={cx("w-full truncate text-center text-[12px]", on ? "text-fg" : "text-muted")}>{name0(id)}</span>
          </motion.button>
        );
      })}
      {adding ? (
        <form
          className="flex shrink-0 items-start"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={submit}
            placeholder="Name"
            enterKeyHint="done"
            className="h-12 w-36 rounded-full bg-surface-2 px-4"
          />
        </form>
      ) : (
        <button type="button" onClick={() => setAdding(true)} className="flex w-16 shrink-0 flex-col items-center gap-1">
          <span className="flex h-12 w-12 items-center justify-center rounded-full border border-dashed border-faint text-muted">
            <Plus size={20} />
          </span>
          <span className="text-[12px] text-muted">New</span>
        </button>
      )}
    </div>
  );
}
