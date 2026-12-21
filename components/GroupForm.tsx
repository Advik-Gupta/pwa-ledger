"use client";

import { Archive } from "lucide-react";
import { useState } from "react";
import { useData } from "@/lib/data";
import { todayISO } from "@/lib/dates";
import { db, uid, updateSettings } from "@/lib/db";
import { touchGroup } from "@/lib/sync";
import { toast } from "@/lib/toast";
import type { Group, GroupKind } from "@/lib/types";
import { PeoplePicker } from "./PeoplePicker";
import { Sheet } from "./Sheet";
import { Button, cx, Field, inputClass, Segmented, SwitchRow } from "./ui";

const EMOJIS: Record<GroupKind, string[]> = {
  trip: ["✈️", "🏖️", "⛰️", "🚗", "🏕️", "🚆", "🌴", "🎒"],
  home: ["🏠", "🛒", "💡", "🧹", "🍳", "📶"],
  other: ["🍽️", "🎉", "🎓", "💼", "⚽", "🎁"],
};

export function GroupForm({ z, onClose, editId }: { z: number; onClose: () => void; editId?: string }) {
  const { groupById, settings } = useData();
  const existing = editId ? groupById.get(editId) : undefined;
  const [kind, setKind] = useState<GroupKind>(existing?.kind ?? "trip");
  const [name, setName] = useState(existing?.name ?? "");
  const [emoji, setEmoji] = useState(existing?.emoji ?? EMOJIS[existing?.kind ?? "trip"][0]);
  const [members, setMembers] = useState<string[]>(existing?.memberIds ?? []);
  const [separate, setSeparate] = useState(existing?.separate ?? true);
  const [simplify, setSimplify] = useState(existing?.simplify ?? true);
  const [startDate, setStartDate] = useState(existing?.startDate ?? (existing ? "" : todayISO()));
  const [endDate, setEndDate] = useState(existing?.endDate ?? "");
  const [tripMode, setTripMode] = useState(existing ? settings.activeTripId === existing.id : true);

  const pickKind = (k: GroupKind) => {
    setKind(k);
    if (!EMOJIS[k].includes(emoji)) setEmoji(EMOJIS[k][0]);
    if (!existing) setSeparate(k === "trip");
  };

  const save = async () => {
    const isTrip = kind === "trip";
    const fields = {
      name: name.trim(),
      emoji,
      memberIds: members,
      kind,
      separate,
      simplify,
      startDate: isTrip && startDate ? startDate : undefined,
      endDate: isTrip && endDate ? endDate : undefined,
    };
    let id = existing?.id;
    if (existing) {
      const next: Group = { ...existing, ...fields };
      await db.groups.put(next);
      if (members.join() !== existing.memberIds.join()) await touchGroup(existing.id);
    } else {
      id = uid();
      await db.groups.add({ id, ...fields, createdAt: Date.now(), archived: false });
    }
    if (isTrip && tripMode && id) await updateSettings({ activeTripId: id });
    else if (id && settings.activeTripId === id) await updateSettings({ activeTripId: undefined });
    onClose();
  };

  return (
    <Sheet
      z={z}
      onClose={onClose}
      title={existing ? "Edit group" : "New group"}
      footer={
        <Button variant="primary" size="lg" block disabled={!name.trim() || members.length === 0} onClick={save}>
          Save
        </Button>
      }
    >
      <div className="space-y-4 px-4 pb-4">
        <Segmented
          id="group-kind"
          value={kind}
          onChange={pickKind}
          options={[
            { value: "trip", label: "Trip" },
            { value: "home", label: "Home" },
            { value: "other", label: "Other" },
          ]}
        />
        <Field label="Name">
          <input
            autoFocus={!existing}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={kind === "trip" ? "Goa, March" : kind === "home" ? "Flat 402" : "Friday dinners"}
            className={inputClass}
          />
        </Field>
        <div className="flex flex-wrap gap-2">
          {EMOJIS[kind].map((e) => (
            <button key={e} type="button" onClick={() => setEmoji(e)} className={cx("flex h-12 w-12 items-center justify-center rounded-full text-[22px]", emoji === e ? "bg-fg" : "bg-surface-2")}>
              {e}
            </button>
          ))}
        </div>
        {kind === "trip" && (
          <div className="grid grid-cols-2 gap-2">
            <Field label="Starts">
              <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className={inputClass} />
            </Field>
            <Field label="Ends (optional)">
              <input type="date" value={endDate} min={startDate || undefined} onChange={(e) => setEndDate(e.target.value)} className={inputClass} />
            </Field>
          </div>
        )}
        <div>
          <div className="mb-2 px-1 text-[13px] text-muted">Members (you are always in)</div>
          <PeoplePicker selected={members} onChange={setMembers} includeMe={false} />
        </div>
        <div className="divide-y divide-line overflow-hidden rounded-[20px] bg-surface-2">
          <SwitchRow
            title="Keep out of monthly spending"
            sub="Shown in the group, not on Home or Insights"
            checked={separate}
            onChange={setSeparate}
          />
          <SwitchRow
            title="Simplify debts"
            sub="Settle with the fewest payments. You may pay someone you never split with directly."
            checked={simplify}
            onChange={setSimplify}
          />
          {kind === "trip" && (
            <SwitchRow title="Trip mode" sub="New expenses go into this trip by default" checked={tripMode} onChange={setTripMode} />
          )}
        </div>
        {existing && (
          <Button
            block
            onClick={async () => {
              await db.groups.put({ ...existing, archived: true });
              if (settings.activeTripId === existing.id) await updateSettings({ activeTripId: undefined });
              toast("Group archived", () => db.groups.put(existing));
              onClose();
            }}
          >
            <Archive size={18} /> Archive group
          </Button>
        )}
      </div>
    </Sheet>
  );
}
