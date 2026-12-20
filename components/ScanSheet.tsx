"use client";

import { motion } from "motion/react";
import { Camera, ChevronLeft, Images, PencilLine, Share2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { saveExpense } from "@/lib/actions";
import { renderCard } from "@/lib/card";
import { useData } from "@/lib/data";
import { shortDate, todayISO } from "@/lib/dates";
import { db, uid } from "@/lib/db";
import { itemizedBreakdown, buildItemizedSplits } from "@/lib/splits";
import { formatINR } from "@/lib/money";
import { recognize, stopOcr } from "@/lib/ocr";
import { defaultPaymentId } from "@/lib/people";
import { parseReceipt } from "@/lib/receipt";
import { detectQuad, fileToCanvas, preprocess, toJpeg, warp, type Quad } from "@/lib/scan";
import { shareFile } from "@/lib/share";
import { toast } from "@/lib/toast";
import { ME, type Expense } from "@/lib/types";
import { ScanCrop } from "./ScanCrop";
import { draftComputed, ScanReview, type ScanDraft } from "./ScanReview";
import { ScanSplit } from "./ScanSplit";
import { PersonAvatar, usePersonName } from "./PeoplePicker";
import { Sheet } from "./Sheet";
import { Button, IconButton, Money } from "./ui";

type Step = "pick" | "crop" | "reading" | "review" | "split" | "confirm";

function emptyDraft(categoryId: string): ScanDraft {
  return { title: "", date: todayISO(), categoryId, note: "", items: [], charges: [], totalPaise: 0, rawText: "" };
}

export function ScanSheet({ z, onClose }: { entryKey: string; z: number; onClose: () => void }) {
  const { settings, paymentIds } = useData();
  const nameOf = usePersonName();
  const [step, setStep] = useState<Step>("pick");
  const [photo, setPhoto] = useState<HTMLCanvasElement | null>(null);
  const [quad, setQuad] = useState<Quad | null>(null);
  const [cropped, setCropped] = useState<HTMLCanvasElement | null>(null);
  const [progress, setProgress] = useState({ value: 0, label: "" });
  const [draft, setDraft] = useState<ScanDraft>(() => emptyDraft(settings.defaultCategoryId ?? "food"));
  const [participants, setParticipants] = useState<string[]>([ME]);
  const [paidBy, setPaidBy] = useState(ME);
  const [chargesEqual, setChargesEqual] = useState(false);
  const [saving, setSaving] = useState(false);
  const camera = useRef<HTMLInputElement>(null);
  const gallery = useRef<HTMLInputElement>(null);

  useEffect(() => () => void stopOcr(), []);

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const canvas = await fileToCanvas(file);
      setPhoto(canvas);
      setQuad(detectQuad(canvas));
      setStep("crop");
    } catch {
      toast("Could not open that photo");
    }
  };

  const read = async (q: Quad) => {
    if (!photo) return;
    setStep("reading");
    setProgress({ value: 0, label: "Straightening the bill" });
    try {
      await new Promise((r) => requestAnimationFrame(() => r(null)));
      const flat = warp(photo, q);
      setCropped(flat);
      const clean = preprocess(flat);
      const { text, lines } = await recognize(clean, (value, label) => setProgress({ value, label }));
      const parsed = parseReceipt(lines);
      const items = parsed.items.map((i) => ({ id: uid(), name: i.name, qty: i.qty, pricePaise: i.totalPaise, weights: {}, flagged: i.flagged }));
      const charges = parsed.charges.map((c) => ({ id: uid(), label: c.label, paise: c.paise }));
      const date = parsed.date && parsed.date <= todayISO() ? parsed.date : todayISO();
      setDraft({
        title: parsed.merchant ?? "",
        date,
        categoryId: draft.categoryId,
        note: parsed.billNo ? `Bill ${parsed.billNo}` : "",
        items,
        charges,
        totalPaise: parsed.grandTotalPaise ?? parsed.computedTotalPaise,
        rawText: text.trim(),
      });
      if (items.length === 0) toast("Could not find items. Add them below or copy from the raw text.");
    } catch {
      toast("Reading failed. You can enter the items yourself.");
    }
    setStep("review");
  };

  const total = draft.totalPaise || draftComputed(draft);
  const breakdown = itemizedBreakdown(draft.items, participants, total, chargesEqual);
  const solo = participants.length <= 1 && participants.every((p) => p === ME);
  const upi = defaultPaymentId(paymentIds)?.upiId;

  const save = async () => {
    if (total <= 0 || saving) return;
    setSaving(true);
    let receiptImageId: string | undefined;
    if (cropped) {
      receiptImageId = uid();
      await db.images.add({ id: receiptImageId, blob: await toJpeg(cropped), createdAt: Date.now() });
    }
    const now = Date.now();
    const items = draft.items.map((i) => ({ ...i, weights: Object.fromEntries(Object.entries(i.weights).filter(([p, w]) => participants.includes(p) && w > 0)) }));
    const expense: Expense = {
      id: uid(),
      amountPaise: total,
      title: draft.title.trim() || "Bill",
      categoryId: draft.categoryId,
      date: draft.date,
      note: draft.note,
      paidBy: solo ? ME : paidBy,
      splitType: solo ? "none" : "itemized",
      splits: solo ? [{ personId: ME, sharePaise: total }] : buildItemizedSplits(items, participants, total, chargesEqual),
      items,
      chargesEqual,
      receiptImageId,
      createdAt: now,
      updatedAt: now,
    };
    await saveExpense(expense);
    onClose();
  };

  const shareBreakdown = async () => {
    const text = [
      `${draft.title || "Bill"} · ${formatINR(total)}`,
      ...breakdown.map((b) => `${nameOf(b.personId)}: ${formatINR(b.sharePaise)}`),
      `Paid by ${nameOf(paidBy)}`,
      ...(paidBy === ME && upi ? [`Pay me on UPI: ${upi}`] : []),
    ].join("\n");
    const blob = await renderCard({
      title: draft.title || "Bill split",
      subtitle: `${shortDate(draft.date)} · ${formatINR(total)} · paid by ${nameOf(paidBy)}`,
      rows: breakdown.map((b) => ({ label: nameOf(b.personId), value: formatINR(b.sharePaise), tone: b.personId === paidBy ? "muted" : undefined })),
      footer: paidBy === ME && upi ? [`Pay me on UPI: ${upi}`] : [],
    });
    await shareFile(blob, "bill-split.png", text);
  };

  const back: Partial<Record<Step, Step>> = { crop: "pick", review: photo ? "crop" : "pick", split: "review", confirm: "split" };
  const title: Record<Step, string> = { pick: "Scan a bill", crop: "Crop", reading: "Reading", review: "Check the bill", split: "Split it", confirm: "Looks right?" };

  const footer =
    step === "review" ? (
      <div className="grid grid-cols-2 gap-2">
        <Button
          size="lg"
          disabled={total <= 0}
          onClick={() => {
            setParticipants([ME]);
            setStep("confirm");
          }}
        >
          Just mine
        </Button>
        <Button variant="primary" size="lg" disabled={total <= 0} onClick={() => setStep("split")}>
          Split it
        </Button>
      </div>
    ) : step === "split" ? (
      <Button variant="primary" size="lg" block disabled={participants.length === 0} onClick={() => setStep("confirm")}>
        Review split
      </Button>
    ) : step === "confirm" ? (
      <div className="grid grid-cols-[auto_1fr] gap-2">
        {!solo && (
          <IconButton label="Share breakdown" onClick={shareBreakdown} className="h-14 w-14">
            <Share2 size={20} />
          </IconButton>
        )}
        <Button variant="primary" size="lg" block disabled={saving} onClick={save} className={solo ? "col-span-2" : ""}>
          Save {formatINR(total)}
        </Button>
      </div>
    ) : undefined;

  return (
    <Sheet
      z={z}
      onClose={onClose}
      full
      title={
        <span className="flex items-center gap-1">
          {back[step] && (
            <button type="button" aria-label="Back" onClick={() => setStep(back[step] as Step)} className="-ml-2 flex h-11 w-9 items-center justify-center">
              <ChevronLeft size={22} />
            </button>
          )}
          {title[step]}
        </span>
      }
      footer={footer}
    >
      {step === "pick" && (
        <div className="space-y-3 px-4 pb-6 pt-2">
          <p className="px-1 pb-2 text-[15px] text-muted">Lay the bill flat, fill the frame, and avoid shadows. Everything is read on your phone, nothing leaves it.</p>
          <BigOption icon={<Camera size={24} />} title="Take a photo" text="Opens the camera" onClick={() => camera.current?.click()} />
          <BigOption icon={<Images size={24} />} title="Choose from photos" text="Use a bill you already shot" onClick={() => gallery.current?.click()} />
          <BigOption
            icon={<PencilLine size={24} />}
            title="Type it in"
            text="Enter items by hand"
            onClick={() => {
              setDraft({ ...emptyDraft(draft.categoryId), items: [{ id: uid(), name: "", qty: 1, pricePaise: 0, weights: {} }] });
              setStep("review");
            }}
          />
          <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={(e) => onFile(e.target.files?.[0])} />
          <input ref={gallery} type="file" accept="image/*" hidden onChange={(e) => onFile(e.target.files?.[0])} />
        </div>
      )}

      {step === "crop" && photo && (
        <div className="h-full">
          <ScanCrop canvas={photo} initial={quad} onConfirm={read} onRetake={() => setStep("pick")} />
        </div>
      )}

      {step === "reading" && (
        <div className="flex h-full flex-col items-center justify-center px-8 pb-16 text-center">
          <p className="text-[17px] font-medium">{progress.label}</p>
          <div className="mt-4 h-2 w-full max-w-[280px] overflow-hidden rounded-full bg-surface-2">
            <motion.div className="h-full w-full origin-left rounded-full bg-accent" animate={{ scaleX: Math.max(0.03, progress.value) }} transition={{ type: "spring", stiffness: 120, damping: 24 }} />
          </div>
          <p className="mt-3 text-[13px] text-muted">The first scan takes a little longer while the reader warms up.</p>
        </div>
      )}

      {step === "review" && <ScanReview draft={draft} onChange={setDraft} />}

      {step === "split" && (
        <div className="h-full">
          <ScanSplit
            items={draft.items}
            totalPaise={total}
            participants={participants}
            paidBy={participants.includes(paidBy) ? paidBy : (participants[0] ?? ME)}
            chargesEqual={chargesEqual}
            onItems={(items) => setDraft({ ...draft, items })}
            onParticipants={(ids) => {
              setParticipants(ids);
              if (!ids.includes(paidBy)) setPaidBy(ids.includes(ME) ? ME : (ids[0] ?? ME));
            }}
            onPaidBy={setPaidBy}
            onChargesEqual={setChargesEqual}
          />
        </div>
      )}

      {step === "confirm" && (
        <div className="px-4 pb-6">
          <div className="flex flex-col items-center py-4 text-center">
            <p className="text-[15px] text-muted">{draft.title || "Bill"}</p>
            <Money paise={total} className="text-[40px] font-semibold tracking-tight" />
            <p className="text-[14px] text-muted">
              {shortDate(draft.date)} · {draft.items.length} items{!solo ? ` · paid by ${nameOf(paidBy)}` : ""}
            </p>
          </div>
          {!solo && (
            <div className="rounded-[20px] bg-surface-2">
              {breakdown.map((b) => (
                <div key={b.personId} className="flex items-center gap-3 px-4 py-3">
                  <PersonAvatar id={b.personId} size={36} />
                  <div className="min-w-0 flex-1">
                    <div className="text-[15px] font-medium">{nameOf(b.personId)}</div>
                    <div className="text-[13px] text-muted tabular">
                      items {formatINR(b.itemsPaise)}
                      {b.chargesPaise !== 0 ? ` · extras ${formatINR(b.chargesPaise)}` : ""}
                    </div>
                  </div>
                  <Money paise={b.sharePaise} className="text-[16px] font-semibold" />
                </div>
              ))}
            </div>
          )}
          {solo && <p className="text-center text-[15px] text-muted">Saved as your own expense with all items attached.</p>}
          {cropped && <p className="mt-4 text-center text-[13px] text-muted">The bill photo is saved with the expense.</p>}
        </div>
      )}
    </Sheet>
  );
}

function BigOption({ icon, title, text, onClick }: { icon: React.ReactNode; title: string; text: string; onClick: () => void }) {
  return (
    <motion.button type="button" whileTap={{ scale: 0.98 }} onClick={onClick} className="flex w-full items-center gap-4 rounded-[24px] bg-surface-2 p-4 text-left">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-surface text-accent">{icon}</span>
      <span>
        <span className="block text-[17px] font-medium">{title}</span>
        <span className="block text-[14px] text-muted">{text}</span>
      </span>
    </motion.button>
  );
}
