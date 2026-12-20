"use client";

import { AnimatePresence, motion, type PanInfo } from "motion/react";
import { Copy, IndianRupee, Share2, X } from "lucide-react";
import { useState } from "react";
import { useData } from "@/lib/data";
import { formatINR } from "@/lib/money";
import { copyText, shareFile, shareText } from "@/lib/share";
import type { PaymentId } from "@/lib/types";
import { qrBlob, upiLink } from "@/lib/upi";
import { QrImage, useQrSrc } from "./QrImage";
import { spring } from "./ui";

export function WalletShow({ index, z, onClose }: { index: number; z: number; onClose: () => void }) {
  const { paymentIds, settings } = useData();
  const sorted = [...paymentIds].sort((a, b) => Number(b.isDefault) - Number(a.isDefault) || a.sortOrder - b.sortOrder);
  const [[current, direction], setCurrent] = useState<[number, number]>([Math.min(index, Math.max(0, sorted.length - 1)), 0]);
  const [amountText, setAmountText] = useState("");
  const [editingAmount, setEditingAmount] = useState(false);
  const payment = sorted[current];
  const amountPaise = Math.round((Number(amountText) || 0) * 100);

  const go = (delta: number) => {
    const next = current + delta;
    if (next < 0 || next >= sorted.length) return;
    setCurrent([next, delta]);
  };

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.x < -70 || info.velocity.x < -500) go(1);
    else if (info.offset.x > 70 || info.velocity.x > 500) go(-1);
    else if (info.offset.y > 120 || info.velocity.y > 700) onClose();
  };

  return (
    <motion.div
      className="fixed inset-0 flex justify-center bg-white text-[#111]"
      style={{ zIndex: z, colorScheme: "light" }}
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.98 }}
      transition={{ duration: 0.22 }}
    >
      <div className="relative flex h-full w-full max-w-[430px] flex-col" style={{ paddingTop: "env(safe-area-inset-top)", paddingBottom: "env(safe-area-inset-bottom)" }}>
        <div className="flex items-center justify-between px-4 pt-3">
          <button type="button" onClick={onClose} aria-label="Close" className="flex h-11 w-11 items-center justify-center rounded-full bg-[#f2f1ee]">
            <X size={20} />
          </button>
          <div className="flex gap-1.5">
            {sorted.map((p, i) => (
              <span key={p.id} className={`h-1.5 rounded-full transition-all ${i === current ? "w-5 bg-[#111]" : "w-1.5 bg-[#d6d5d1]"}`} />
            ))}
          </div>
          <div className="w-11" />
        </div>

        {!payment ? (
          <p className="m-auto text-[17px] text-[#6b6a66]">Add a payment ID first.</p>
        ) : (
          <div className="relative flex-1 overflow-hidden">
            <AnimatePresence initial={false} custom={direction} mode="popLayout">
              <motion.div
                key={payment.id}
                custom={direction}
                variants={{
                  enter: (d: number) => ({ x: d > 0 ? 320 : d < 0 ? -320 : 0, opacity: 0 }),
                  center: { x: 0, opacity: 1 },
                  exit: (d: number) => ({ x: d > 0 ? -320 : 320, opacity: 0 }),
                }}
                initial="enter"
                animate="center"
                exit="exit"
                transition={spring}
                drag
                dragConstraints={{ left: 0, right: 0, top: 0, bottom: 0 }}
                dragElastic={0.35}
                onDragEnd={onDragEnd}
                className="flex h-full flex-col items-center justify-center px-8"
              >
                <div className="text-[20px] font-semibold">{payment.label}</div>
                {payment.bankLabel && <div className="text-[15px] text-[#6b6a66]">{payment.bankLabel}</div>}
                <QrImage payment={payment} amountPaise={payment.upiId ? amountPaise : 0} className="mt-6 aspect-square w-full max-w-[320px] rounded-[28px] p-3 shadow-[0_8px_40px_rgba(0,0,0,0.08)]" />
                {amountPaise > 0 && payment.upiId && <div className="mt-4 text-[28px] font-semibold tabular">{formatINR(amountPaise)}</div>}
                {payment.upiId && (
                  <button
                    type="button"
                    onClick={() => copyText(payment.upiId, "UPI ID copied")}
                    className="mt-5 flex min-h-16 w-full max-w-[320px] items-center justify-center gap-2 rounded-2xl bg-[#f2f1ee] px-4 text-[19px] font-medium"
                  >
                    <span className="truncate">{payment.upiId}</span>
                    <Copy size={18} className="shrink-0 text-[#6b6a66]" />
                  </button>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        )}

        {payment && (
          <div className="space-y-3 px-6 pb-4">
            {payment.upiId &&
              (editingAmount ? (
                <div className="flex h-14 items-center gap-2 rounded-2xl bg-[#f2f1ee] px-4">
                  <IndianRupee size={18} className="text-[#6b6a66]" />
                  <input
                    autoFocus
                    inputMode="decimal"
                    value={amountText}
                    onChange={(e) => setAmountText(e.target.value.replace(/[^0-9.]/g, ""))}
                    placeholder="Amount"
                    className="h-full flex-1 text-[18px] tabular"
                  />
                  <button type="button" onClick={() => setEditingAmount(false)} className="h-10 px-2 text-[15px] font-medium">
                    Done
                  </button>
                </div>
              ) : (
                <button type="button" onClick={() => setEditingAmount(true)} className="h-12 w-full rounded-2xl text-[15px] font-medium text-[#4b4fc4]">
                  {amountPaise > 0 ? "Change amount" : "Ask for a specific amount"}
                </button>
              ))}
            <ShareButton payment={payment} amountPaise={amountPaise} myName={settings.myName} />
          </div>
        )}
      </div>
    </motion.div>
  );
}

function ShareButton({ payment, amountPaise, myName }: { payment: PaymentId; amountPaise: number; myName?: string }) {
  const src = useQrSrc(payment, payment.upiId ? amountPaise : 0);
  const share = async () => {
    const text = [payment.upiId && `Pay me on UPI: ${payment.upiId}`, amountPaise > 0 && `Amount: ${formatINR(amountPaise)}`, payment.upiId && upiLink({ pa: payment.upiId, pn: myName, am: amountPaise })]
      .filter(Boolean)
      .join("\n");
    const blob = amountPaise > 0 || !payment.qrImageBlob ? (payment.upiId ? await qrBlob(upiLink({ pa: payment.upiId, pn: myName, am: amountPaise }), 900) : undefined) : payment.qrImageBlob;
    if (blob) await shareFile(blob, `upi-${payment.label.toLowerCase()}.png`, text);
    else await shareText(text);
  };
  return (
    <button type="button" onClick={share} disabled={!src} className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-[#111] text-[17px] font-semibold text-white disabled:opacity-40">
      <Share2 size={18} /> Share QR
    </button>
  );
}
