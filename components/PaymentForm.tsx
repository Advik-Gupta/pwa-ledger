"use client";

import { ImagePlus, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { useData } from "@/lib/data";
import { db, uid } from "@/lib/db";
import { toast } from "@/lib/toast";
import type { PaymentId } from "@/lib/types";
import { useBlobUrl } from "@/lib/useImage";
import { isValidUpi } from "@/lib/upi";
import { QrImage } from "./QrImage";
import { Sheet } from "./Sheet";
import { Button, Chip, Field, inputClass } from "./ui";

const LABELS = ["GPay", "PhonePe", "Paytm", "BHIM", "Bank"];

async function shrinkImage(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b ?? file), "image/png"));
}

export function PaymentForm({ z, onClose, editId }: { z: number; onClose: () => void; editId?: string }) {
  const { paymentIds } = useData();
  const existing = editId ? paymentIds.find((p) => p.id === editId) : undefined;
  const [label, setLabel] = useState(existing?.label ?? "GPay");
  const [upiId, setUpiId] = useState(existing?.upiId ?? "");
  const [bankLabel, setBankLabel] = useState(existing?.bankLabel ?? "");
  const [blob, setBlob] = useState<Blob | undefined>(existing?.qrImageBlob);
  const [isDefault, setIsDefault] = useState(existing?.isDefault ?? paymentIds.length === 0);
  const [shared, setShared] = useState(existing?.shared ?? true);
  const fileRef = useRef<HTMLInputElement>(null);
  const preview = useBlobUrl(blob);
  const upiError = upiId.trim() && !isValidUpi(upiId) ? "UPI IDs look like name@bank" : "";
  const canSave = Boolean(label.trim()) && (Boolean(upiId.trim()) || Boolean(blob)) && !upiError;

  const draft: PaymentId = { id: existing?.id ?? "draft", label, upiId: upiId.trim(), bankLabel, qrImageBlob: blob, isDefault, shared, sortOrder: existing?.sortOrder ?? paymentIds.length };

  const save = async () => {
    const record: PaymentId = { ...draft, id: existing?.id ?? uid(), label: label.trim(), bankLabel: bankLabel.trim() };
    await db.transaction("rw", db.paymentIds, async () => {
      if (record.isDefault) {
        for (const p of paymentIds) if (p.id !== record.id && p.isDefault) await db.paymentIds.put({ ...p, isDefault: false });
      }
      await db.paymentIds.put(record);
    });
    onClose();
  };

  return (
    <Sheet
      z={z}
      onClose={onClose}
      title={existing ? "Edit payment ID" : "Add payment ID"}
      footer={
        <Button variant="primary" size="lg" block disabled={!canSave} onClick={save}>
          Save
        </Button>
      }
    >
      <div className="space-y-4 px-4 pb-4">
        <div className="flex flex-wrap gap-2">
          {LABELS.map((l) => (
            <Chip key={l} active={label === l} onClick={() => setLabel(l)}>
              {l}
            </Chip>
          ))}
        </div>
        <Field label="Label">
          <input value={label} onChange={(e) => setLabel(e.target.value)} className={inputClass} />
        </Field>
        <Field label="UPI ID" hint={upiError}>
          <input value={upiId} onChange={(e) => setUpiId(e.target.value)} autoCapitalize="none" autoCorrect="off" placeholder="yourname@okhdfcbank" className={inputClass} />
        </Field>
        <Field label="Bank (optional)">
          <input value={bankLabel} onChange={(e) => setBankLabel(e.target.value)} placeholder="HDFC savings" className={inputClass} />
        </Field>
        <div>
          <div className="mb-1.5 px-1 text-[13px] text-muted">QR code</div>
          <div className="flex items-center gap-3">
            {preview || upiId ? <QrImage payment={draft} className="h-24 w-24 overflow-hidden rounded-xl p-1.5 hairline" /> : <div className="h-24 w-24 rounded-xl bg-surface-2" />}
            <div className="flex flex-col gap-2">
              <Button size="sm" onClick={() => fileRef.current?.click()}>
                <ImagePlus size={16} /> {blob ? "Replace QR" : "Upload QR"}
              </Button>
              {blob && (
                <Button size="sm" variant="ghost" onClick={() => setBlob(undefined)}>
                  Use generated QR
                </Button>
              )}
            </div>
          </div>
          <p className="mt-2 px-1 text-[13px] text-muted">{blob ? "Showing your uploaded QR." : "No upload needed. A QR is made from your UPI ID on this phone."}</p>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            hidden
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (file) setBlob(await shrinkImage(file));
              e.target.value = "";
            }}
          />
        </div>
        <label className="flex min-h-12 items-center justify-between rounded-2xl bg-surface-2 px-4">
          <span>
            <span className="block text-[15px]">Show to friends</span>
            <span className="block text-[12px] text-muted">Friends on Pocket Ledger see this UPI ID and its QR</span>
          </span>
          <input type="checkbox" checked={shared} onChange={(e) => setShared(e.target.checked)} className="h-5 w-5 accent-[var(--accent)]" />
        </label>
        <label className="flex min-h-12 items-center justify-between rounded-2xl bg-surface-2 px-4">
          <span className="text-[15px]">Default for reminders</span>
          <input type="checkbox" checked={isDefault} onChange={(e) => setIsDefault(e.target.checked)} className="h-5 w-5 accent-[var(--accent)]" />
        </label>
        {existing && (
          <Button
            variant="danger"
            block
            onClick={async () => {
              await db.paymentIds.delete(existing.id);
              toast(`Removed ${existing.label}`, () => db.paymentIds.put(existing));
              onClose();
            }}
          >
            <Trash2 size={18} /> Delete
          </Button>
        )}
      </div>
    </Sheet>
  );
}
