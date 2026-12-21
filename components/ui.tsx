"use client";

import { motion } from "motion/react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { formatINR } from "@/lib/money";

export const spring = { type: "spring" as const, stiffness: 420, damping: 38, mass: 0.9 };
export const softSpring = { type: "spring" as const, stiffness: 260, damping: 30 };

export function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(" ");
}

type Tone = "pos" | "neg" | "muted" | "plain";

export function toneFor(paise: number): Tone {
  if (paise > 0) return "pos";
  if (paise < 0) return "neg";
  return "muted";
}

const toneClass: Record<Tone, string> = {
  pos: "text-pos",
  neg: "text-neg",
  muted: "text-muted",
  plain: "",
};

export function Money({ paise, tone = "plain", className, abs }: { paise: number; tone?: Tone; className?: string; abs?: boolean }) {
  return <span className={cx("tabular", toneClass[tone], className)}>{formatINR(abs ? Math.abs(paise) : paise)}</span>;
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase() || "?";
}

export function Avatar({ name, color, size = 40, ring }: { name: string; color: string; size?: number; ring?: boolean }) {
  return (
    <span
      className={cx("inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-[#111]", ring && "ring-2 ring-accent ring-offset-2 ring-offset-surface")}
      style={{ width: size, height: size, background: color, fontSize: size * 0.38 }}
      aria-hidden
    >
      {initials(name)}
    </span>
  );
}

export function MeAvatar({ size = 40, ring }: { size?: number; ring?: boolean }) {
  return (
    <span
      className={cx("inline-flex shrink-0 items-center justify-center rounded-full bg-fg font-semibold text-bg", ring && "ring-2 ring-accent ring-offset-2 ring-offset-surface")}
      style={{ width: size, height: size, fontSize: size * 0.34 }}
      aria-hidden
    >
      Me
    </span>
  );
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "md" | "lg" | "sm";
  block?: boolean;
};

export function Button({ variant = "secondary", size = "md", block, className, children, ...rest }: ButtonProps) {
  return (
    <motion.button
      whileTap={{ scale: 0.97 }}
      transition={spring}
      className={cx(
        "inline-flex items-center justify-center gap-2 rounded-2xl font-medium transition-colors disabled:opacity-40",
        size === "lg" && "h-14 px-6 text-[17px]",
        size === "md" && "h-12 px-5 text-[15px]",
        size === "sm" && "h-10 px-4 text-sm",
        variant === "primary" && "bg-accent text-accent-fg",
        variant === "secondary" && "bg-surface-2 text-fg",
        variant === "ghost" && "text-fg",
        variant === "danger" && "bg-neg-soft text-neg",
        block && "w-full",
        className,
      )}
      {...(rest as object)}
    >
      {children}
    </motion.button>
  );
}

export function Chip({ active, onClick, children, className }: { active?: boolean; onClick?: () => void; children: ReactNode; className?: string }) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.95 }}
      transition={spring}
      onClick={onClick}
      className={cx(
        "inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full px-4 text-[15px] transition-colors",
        active ? "bg-fg text-bg" : "bg-surface-2 text-fg",
        className,
      )}
    >
      {children}
    </motion.button>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  id,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  id: string;
}) {
  return (
    <div className="flex rounded-2xl bg-surface-2 p-1">
      {options.map((o) => (
        <button key={o.value} type="button" onClick={() => onChange(o.value)} className="relative h-10 flex-1 rounded-xl text-[15px] font-medium">
          {value === o.value && <motion.span layoutId={`seg-${id}`} transition={spring} className="absolute inset-0 rounded-xl bg-surface shadow-soft" />}
          <span className={cx("relative", value === o.value ? "text-fg" : "text-muted")}>{o.label}</span>
        </button>
      ))}
    </div>
  );
}

export function Card({ children, className, onClick }: { children: ReactNode; className?: string; onClick?: () => void }) {
  if (onClick) {
    return (
      <motion.button type="button" whileTap={{ scale: 0.985 }} transition={spring} onClick={onClick} className={cx("block w-full rounded-[24px] bg-surface p-4 text-left hairline", className)}>
        {children}
      </motion.button>
    );
  }
  return <div className={cx("rounded-[24px] bg-surface p-4 hairline", className)}>{children}</div>;
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-center justify-between px-1 pb-2 pt-6">
      <h2 className="text-[13px] font-medium uppercase tracking-wide text-muted">{children}</h2>
      {action}
    </div>
  );
}

export function Empty({ icon, title, text, action }: { icon: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-8 py-12 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-surface-2 text-muted">{icon}</div>
      <p className="text-[17px] font-medium">{title}</p>
      {text && <p className="mt-1 text-[15px] text-muted">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block px-1 text-[13px] text-muted">{label}</span>
      {children}
      {hint && <span className="mt-1 block px-1 text-[13px] text-muted">{hint}</span>}
    </label>
  );
}

export const inputClass = "h-12 w-full rounded-2xl bg-surface-2 px-4 text-[16px]";

export function IconButton({ label, onClick, children, className }: { label: string; onClick: () => void; children: ReactNode; className?: string }) {
  return (
    <motion.button
      type="button"
      aria-label={label}
      whileTap={{ scale: 0.92 }}
      transition={spring}
      onClick={onClick}
      className={cx("inline-flex h-11 min-w-11 items-center justify-center rounded-full bg-surface-2 text-fg", className)}
    >
      {children}
    </motion.button>
  );
}

export function Row({ children, onClick, className }: { children: ReactNode; onClick?: () => void; className?: string }) {
  return (
    <motion.button type="button" whileTap={{ scale: 0.985 }} transition={spring} onClick={onClick} className={cx("flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left", className)}>
      {children}
    </motion.button>
  );
}

export function CategoryDot({ color, emoji, size = 40 }: { color: string; emoji: string; size?: number }) {
  return (
    <span className="inline-flex shrink-0 items-center justify-center rounded-full" style={{ width: size, height: size, background: `${color}55` }} aria-hidden>
      <span style={{ fontSize: size * 0.45 }}>{emoji}</span>
    </span>
  );
}

export function ScreenHeader({ title, right, sub }: { title: ReactNode; right?: ReactNode; sub?: ReactNode }) {
  return (
    <header className="flex items-end gap-3 px-5 pb-2 pt-5">
      <div className="min-w-0 flex-1">
        <h1 className="text-[28px] font-semibold tracking-tight">{title}</h1>
        {sub && <div className="text-[15px] text-muted">{sub}</div>}
      </div>
      {right}
    </header>
  );
}

export function Toggle({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cx("relative h-[31px] w-[51px] shrink-0 rounded-full transition-colors disabled:opacity-40", checked ? "bg-pos" : "bg-line")}
    >
      <motion.span layout transition={spring} className="absolute top-[2px] h-[27px] w-[27px] rounded-full bg-white shadow" style={{ left: checked ? 22 : 2 }} />
    </button>
  );
}

export function SwitchRow({ title, sub, checked, onChange, disabled }: { title: string; sub?: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <div className="flex min-h-14 items-center gap-3 px-4 py-2.5">
      <div className="min-w-0 flex-1">
        <div className="text-[15px]">{title}</div>
        {sub && <div className="text-[13px] text-muted">{sub}</div>}
      </div>
      <Toggle checked={checked} onChange={onChange} label={title} disabled={disabled} />
    </div>
  );
}
