export type Key = "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" | "." | "+" | "-" | "back";

const isOp = (c: string) => c === "+" || c === "-";

export function pressKey(expr: string, key: Key): string {
  if (key === "back") return expr.slice(0, -1);
  const last = expr.slice(-1);
  const current = expr.split(/[+-]/).pop() ?? "";
  if (isOp(key)) {
    if (expr === "") return expr;
    if (isOp(last)) return expr.slice(0, -1) + key;
    if (last === ".") return expr.slice(0, -1) + key;
    return expr + key;
  }
  if (key === ".") {
    if (current.includes(".")) return expr;
    return expr + (current === "" ? "0." : ".");
  }
  if (current.includes(".") && current.split(".")[1].length >= 2) return expr;
  if (current.replace(".", "").length >= 8) return expr;
  if (current === "0") return expr.slice(0, -1) + key;
  return expr + key;
}

export function evaluate(expr: string): number {
  const matches = expr.match(/[+-]?[^+-]+/g) ?? [];
  let total = 0;
  for (const part of matches) {
    const sign = part.startsWith("-") ? -1 : 1;
    const body = part.replace(/^[+-]/, "");
    if (body === "" || body === ".") continue;
    const [whole, frac = ""] = body.split(".");
    total += sign * (Number(whole || "0") * 100 + Number((frac + "00").slice(0, 2)));
  }
  return total;
}

export function hasOperator(expr: string): boolean {
  return /\d[+-]/.test(expr);
}

export function fromPaise(paise: number): string {
  if (paise <= 0) return "";
  return paise % 100 === 0 ? String(paise / 100) : (paise / 100).toFixed(2);
}
