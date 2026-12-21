export function normalizePhone(raw: string): string | null {
  const text = raw.trim();
  let digits = text.replace(/\D/g, "");
  if (text.startsWith("+") || text.startsWith("00")) {
    if (text.startsWith("00")) digits = digits.slice(2);
    if (digits.startsWith("91") && digits.length !== 12) return null;
    return digits.length >= 8 && digits.length <= 15 ? `+${digits}` : null;
  }
  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  if (digits.length === 10 && /^[6-9]/.test(digits)) return `+91${digits}`;
  return null;
}

export function looksLikePhone(raw: string): boolean {
  return /^[+\d][\d\s()-]{7,}$/.test(raw.trim()) && raw.replace(/\D/g, "").length >= 10;
}

export function formatPhone(e164: string | undefined): string {
  if (!e164) return "";
  if (e164.startsWith("+91") && e164.length === 13) return `+91 ${e164.slice(3, 8)} ${e164.slice(8)}`;
  return e164;
}

export const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,24}$/i;

export function cleanEmail(raw: string): string | null {
  const email = raw.trim().toLowerCase();
  return EMAIL_RE.test(email) ? email : null;
}

export function parseVCard(text: string): { name: string; phones: string[] }[] {
  const out: { name: string; phones: string[] }[] = [];
  const unfolded = text.replace(/\r\n/g, "\n").replace(/\n[ \t]/g, "");
  for (const block of unfolded.split(/BEGIN:VCARD/i).slice(1)) {
    let name = "";
    let fallback = "";
    const phones: string[] = [];
    for (const line of block.split("\n")) {
      const at = line.indexOf(":");
      if (at < 0) continue;
      const key = line.slice(0, at).split(";")[0].toUpperCase().replace(/^ITEM\d+\./, "");
      const value = line.slice(at + 1).trim();
      if (key === "FN") name = value.replace(/\\,/g, ",").replace(/\\;/g, ";");
      if (key === "N" && !fallback) fallback = value.split(";").filter(Boolean).reverse().join(" ");
      if (key === "TEL" && value) phones.push(value.replace(/^tel:/i, ""));
    }
    if (phones.length) out.push({ name: name || fallback || phones[0], phones });
  }
  return out;
}
