import QRCode from "qrcode";
import { rupeesString } from "./money";

export function upiLink({ pa, pn, am, tn }: { pa: string; pn?: string; am?: number; tn?: string }): string {
  const params = new URLSearchParams({ pa });
  if (pn) params.set("pn", pn);
  if (am && am > 0) params.set("am", rupeesString(am));
  params.set("cu", "INR");
  if (tn) params.set("tn", tn.slice(0, 50));
  return `upi://pay?${params.toString().replace(/\+/g, "%20")}`;
}

export function isValidUpi(id: string): boolean {
  return /^[\w.\-]{2,256}@[a-zA-Z][a-zA-Z0-9.\-]{1,64}$/.test(id.trim());
}

export async function qrDataUrl(text: string, size = 720): Promise<string> {
  return QRCode.toDataURL(text, { width: size, margin: 1, errorCorrectionLevel: "M", color: { dark: "#111111", light: "#ffffff" } });
}

export async function qrBlob(text: string, size = 720): Promise<Blob> {
  const res = await fetch(await qrDataUrl(text, size));
  return res.blob();
}
