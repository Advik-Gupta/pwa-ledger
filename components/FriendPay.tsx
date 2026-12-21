"use client";

import { Copy, Download, ExternalLink } from "lucide-react";
import { useEffect, useState } from "react";
import { formatINR } from "@/lib/money";
import { copyText, shareFile } from "@/lib/share";
import type { FriendInfo } from "@/lib/sync-types";
import { qrBlob, qrDataUrl, upiLink } from "@/lib/upi";
import { cx, IconButton } from "./ui";

export function FriendPay({ friend, amountPaise }: { friend: FriendInfo; amountPaise: number }) {
  const [index, setIndex] = useState(0);
  const pay = friend.payIds[Math.min(index, friend.payIds.length - 1)];
  const link = pay ? upiLink({ pa: pay.upiId, pn: friend.name, am: amountPaise, tn: "Pocket Ledger" }) : "";
  const [qr, setQr] = useState<{ link: string; src: string }>();

  useEffect(() => {
    if (!link) return;
    let alive = true;
    qrDataUrl(link).then((src) => alive && setQr({ link, src }));
    return () => {
      alive = false;
    };
  }, [link]);

  if (!pay) return null;
  const first = friend.name.split(" ")[0];

  return (
    <div className="mt-3 rounded-[20px] bg-surface-2 p-4">
      <div className="flex items-center justify-between">
        <h3 className="text-[15px] font-semibold">Pay {first}</h3>
        {amountPaise > 0 && <span className="text-[14px] font-medium text-neg tabular">{formatINR(amountPaise)}</span>}
      </div>
      {friend.payIds.length > 1 && (
        <div className="no-scrollbar -mx-1 mt-2 flex gap-1.5 overflow-x-auto px-1">
          {friend.payIds.map((p, i) => (
            <button
              key={p.upiId}
              type="button"
              onClick={() => setIndex(i)}
              className={cx("h-8 shrink-0 rounded-full px-3 text-[13px] font-medium", i === index ? "bg-fg text-bg" : "bg-surface text-muted")}
            >
              {p.label || p.bankLabel || "UPI"}
            </button>
          ))}
        </div>
      )}
      <div className="mt-3 flex gap-4">
        <div className="h-32 w-32 shrink-0 overflow-hidden rounded-2xl bg-white p-2">{qr?.link === link && <img src={qr.src} alt={`UPI QR code for ${pay.upiId}`} className="h-full w-full" />}</div>
        <div className="flex min-w-0 flex-1 flex-col justify-between">
          <div>
            <div className="truncate text-[15px] font-medium">{pay.upiId}</div>
            <div className="truncate text-[13px] text-muted">{[pay.label, pay.bankLabel].filter(Boolean).join(" · ")}</div>
          </div>
          <div className="flex gap-2">
            <IconButton label="Copy UPI ID" onClick={() => copyText(pay.upiId, "UPI ID copied")} className="bg-surface">
              <Copy size={18} />
            </IconButton>
            <IconButton label="Save QR image" onClick={async () => shareFile(await qrBlob(link), `${friend.username}-upi-qr.png`)} className="bg-surface">
              <Download size={18} />
            </IconButton>
          </div>
        </div>
      </div>
      <a href={link} className="mt-3 flex h-12 items-center justify-center gap-2 rounded-2xl bg-accent text-[15px] font-medium text-accent-fg">
        {amountPaise > 0 ? `Pay ${formatINR(amountPaise)} in a UPI app` : "Open in a UPI app"} <ExternalLink size={16} />
      </a>
      <p className="mt-2 text-[12px] text-muted">After paying, tap Mark paid so {first} sees it too.</p>
    </div>
  );
}
