"use client";

import { Archive } from "lucide-react";
import { useState } from "react";
import { useData } from "@/lib/data";
import { db, uid } from "@/lib/db";
import { toast } from "@/lib/toast";
import { PeoplePicker } from "./PeoplePicker";
import { Sheet } from "./Sheet";
import { Button, cx, Field, inputClass } from "./ui";

const EMOJIS = ["✈️", "🏠", "🍽️", "🏖️", "🎉", "🚗", "⛰️", "🎓", "💼", "🛒"];

export function GroupForm({ z, onClose, editId }: { z: number; onClose: () => void; editId?: string }) {
  const { groupById } = useData();
  const existing = editId ? groupById.get(editId) : undefined;
  const [name, setName] = useState(existing?.name ?? "");
  const [emoji, setEmoji] = useState(existing?.emoji ?? EMOJIS[0]);
  const [members, setMembers] = useState<string[]>(existing?.memberIds ?? []);

  const save = async () => {
    if (existing) await db.groups.put({ ...existing, name: name.trim(), emoji, memberIds: members });
    else await db.groups.add({ id: uid(), name: name.trim(), emoji, memberIds: members, createdAt: Date.now(), archived: false });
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
        <Field label="Name">
          <input autoFocus={!existing} value={name} onChange={(e) => setName(e.target.value)} placeholder="Goa trip" className={inputClass} />
        </Field>
        <div className="flex flex-wrap gap-2">
          {EMOJIS.map((e) => (
            <button key={e} type="button" onClick={() => setEmoji(e)} className={cx("flex h-12 w-12 items-center justify-center rounded-full text-[22px]", emoji === e ? "bg-fg" : "bg-surface-2")}>
              {e}
            </button>
          ))}
        </div>
        <div>
          <div className="mb-2 px-1 text-[13px] text-muted">Members (you are always in)</div>
          <PeoplePicker selected={members} onChange={setMembers} includeMe={false} />
        </div>
        {existing && (
          <Button
            block
            onClick={async () => {
              await db.groups.put({ ...existing, archived: true });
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
