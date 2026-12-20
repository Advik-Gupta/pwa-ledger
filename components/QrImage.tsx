"use client";

import { useEffect, useState } from "react";
import { useData } from "@/lib/data";
import type { PaymentId } from "@/lib/types";
import { useBlobUrl } from "@/lib/useImage";
import { qrDataUrl, upiLink } from "@/lib/upi";

export function useQrSrc(payment: PaymentId, amountPaise = 0): string | undefined {
  const { settings } = useData();
  const blobUrl = useBlobUrl(amountPaise > 0 ? undefined : payment.qrImageBlob);
  const needGenerated = amountPaise > 0 || !payment.qrImageBlob;
  const link = payment.upiId ? upiLink({ pa: payment.upiId, pn: settings.myName, am: amountPaise }) : "";
  const [generated, setGenerated] = useState<{ link: string; src: string }>();

  useEffect(() => {
    if (!needGenerated || !link) return;
    let alive = true;
    qrDataUrl(link).then((src) => alive && setGenerated({ link, src }));
    return () => {
      alive = false;
    };
  }, [needGenerated, link]);

  if (!needGenerated) return blobUrl;
  return generated?.link === link ? generated.src : undefined;
}

export function QrImage({ payment, amountPaise = 0, className }: { payment: PaymentId; amountPaise?: number; className?: string }) {
  const src = useQrSrc(payment, amountPaise);
  return <div className={`bg-white ${className ?? ""}`}>{src && <img src={src} alt={`QR code for ${payment.upiId || payment.label}`} className="h-full w-full object-contain" />}</div>;
}
