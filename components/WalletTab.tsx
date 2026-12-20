"use client";

import { motion } from "motion/react";
import { Plus, Star, Wallet } from "lucide-react";
import { useData } from "@/lib/data";
import { openOverlay } from "@/lib/ui";
import { QrImage } from "./QrImage";
import { Button, Empty, IconButton, ScreenHeader, spring } from "./ui";

export function WalletTab() {
  const { paymentIds } = useData();
  const sorted = [...paymentIds].sort((a, b) => Number(b.isDefault) - Number(a.isDefault) || a.sortOrder - b.sortOrder);

  return (
    <div className="px-4">
      <ScreenHeader
        title="Wallet"
        sub="Your UPI IDs, ready to show or share"
        right={
          sorted.length > 0 && (
            <IconButton label="Add payment ID" onClick={() => openOverlay({ kind: "paymentEdit" })}>
              <Plus size={20} />
            </IconButton>
          )
        }
      />
      {sorted.length === 0 ? (
        <Empty
          icon={<Wallet size={24} />}
          title="Add your UPI ID"
          text="Upload your QR or just type your UPI ID. We make the QR on your phone."
          action={
            <Button variant="primary" onClick={() => openOverlay({ kind: "paymentEdit" })}>
              <Plus size={18} /> Add payment ID
            </Button>
          }
        />
      ) : (
        <div className="mt-3 space-y-3">
          {sorted.map((p, i) => (
            <motion.div key={p.id} layout transition={spring} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0, transition: { ...spring, delay: i * 0.04 } }}>
              <motion.button
                type="button"
                whileTap={{ scale: 0.985 }}
                transition={spring}
                onClick={() => openOverlay({ kind: "walletShow", index: i })}
                className="flex w-full items-center gap-4 rounded-[24px] bg-surface p-4 text-left hairline"
              >
                <QrImage payment={p} className="h-20 w-20 shrink-0 overflow-hidden rounded-xl p-1.5" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-[17px] font-semibold">{p.label}</span>
                    {p.isDefault && <Star size={14} className="shrink-0 fill-accent text-accent" aria-label="Default" />}
                  </div>
                  {p.bankLabel && <div className="truncate text-[13px] text-muted">{p.bankLabel}</div>}
                  <div className="mt-1 truncate text-[15px] tabular">{p.upiId || "QR only"}</div>
                </div>
              </motion.button>
              <div className="flex justify-end px-2 pt-1">
                <button type="button" onClick={() => openOverlay({ kind: "paymentEdit", editId: p.id })} className="h-9 px-2 text-[13px] text-muted">
                  Edit
                </button>
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
