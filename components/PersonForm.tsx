"use client";

import { Archive, Trash2 } from "lucide-react";
import { useState } from "react";
import { createPerson } from "@/lib/actions";
import { useData } from "@/lib/data";
import { db } from "@/lib/db";
import { involves } from "@/lib/people";
import { toast } from "@/lib/toast";
import { isValidUpi } from "@/lib/upi";
import { Sheet } from "./Sheet";
import { Button, Field, inputClass } from "./ui";

export function PersonForm({ z, onClose, editId }: { z: number; onClose: () => void; editId?: string }) {
  const { personById, expenses, settlements, balances } = useData();
  const existing = editId ? personById.get(editId) : undefined;
  const [name, setName] = useState(existing?.name ?? "");
  const [phone, setPhone] = useState(existing?.phone ?? "");
  const [upi, setUpi] = useState(existing?.upiId ?? "");
  const upiError = upi.trim() && !isValidUpi(upi) ? "That does not look like a UPI ID (name@bank)" : "";
  const hasHistory = editId ? expenses.some((e) => involves(e, editId)) || settlements.some((s) => s.fromId === editId || s.toId === editId) : false;

  const save = async () => {
    const extra = { phone: phone.trim() || undefined, upiId: upi.trim() || undefined };
    if (existing) await db.people.put({ ...existing, name: name.trim(), ...extra });
    else await createPerson(name, extra);
    onClose();
  };

  return (
    <Sheet
      z={z}
      onClose={onClose}
      title={existing ? "Edit person" : "Add person"}
      footer={
        <Button variant="primary" size="lg" block disabled={!name.trim() || Boolean(upiError)} onClick={save}>
          Save
        </Button>
      }
    >
      <div className="space-y-4 px-4 pb-4">
        <Field label="Name">
          <input autoFocus={!existing} value={name} onChange={(e) => setName(e.target.value)} placeholder="Rahul" className={inputClass} />
        </Field>
        <Field label="Phone, for WhatsApp reminders (optional)">
          <input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" placeholder="98765 43210" className={inputClass} />
        </Field>
        <Field label="Their UPI ID, to pay them back (optional)" hint={upiError}>
          <input value={upi} onChange={(e) => setUpi(e.target.value)} autoCapitalize="none" autoCorrect="off" placeholder="rahul@okaxis" className={inputClass} />
        </Field>
        {existing && (
          <div className="grid grid-cols-2 gap-2 pt-2">
            <Button
              onClick={async () => {
                await db.people.put({ ...existing, archived: !existing.archived });
                toast(existing.archived ? "Restored" : "Archived", () => db.people.put(existing));
                onClose();
              }}
            >
              <Archive size={18} /> {existing.archived ? "Unarchive" : "Archive"}
            </Button>
            <Button
              variant="danger"
              disabled={hasHistory}
              onClick={async () => {
                await db.people.delete(existing.id);
                toast(`Removed ${existing.name}`, () => db.people.put(existing));
                onClose();
              }}
            >
              <Trash2 size={18} /> Delete
            </Button>
            {hasHistory && <p className="col-span-2 px-1 text-[13px] text-muted">{(balances.get(existing.id) ?? 0) !== 0 ? "Settle up first. " : ""}People with shared history can be archived, not deleted.</p>}
          </div>
        )}
      </div>
    </Sheet>
  );
}
