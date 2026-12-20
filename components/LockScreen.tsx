"use client";

import { motion, useAnimate } from "motion/react";
import { Delete, Lock } from "lucide-react";
import { useState } from "react";
import { useData } from "@/lib/data";
import { verifyPin } from "@/lib/pin";
import { ui } from "@/lib/ui";
import { cx } from "./ui";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "back"];

export function LockScreen() {
  const { settings } = useData();
  const length = settings.pinLength ?? 4;
  const [pin, setPin] = useState("");
  const [checking, setChecking] = useState(false);
  const [scope, animate] = useAnimate();

  const press = async (k: string) => {
    if (checking) return;
    if (k === "back") return setPin((p) => p.slice(0, -1));
    const next = (pin + k).slice(0, 6);
    setPin(next);
    if (next.length === length) {
      setChecking(true);
      const ok = await verifyPin(next);
      setChecking(false);
      if (ok) {
        ui.set({ unlocked: true });
        return;
      }
      await animate(scope.current, { x: [0, -14, 12, -8, 6, 0] }, { duration: 0.4 });
      setPin("");
    }
  };

  return (
    <div className="fixed inset-0 z-[300] flex justify-center bg-bg" style={{ paddingTop: "env(safe-area-inset-top)", paddingBottom: "env(safe-area-inset-bottom)" }}>
      <div className="flex w-full max-w-[430px] flex-col items-center justify-center px-10">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-surface-2 text-muted">
          <Lock size={24} />
        </span>
        <p className="mt-4 text-[19px] font-semibold">Enter your PIN</p>
        <div ref={scope} className="mt-6 flex gap-3">
          {Array.from({ length }, (_, i) => (
            <span key={i} className={cx("h-3.5 w-3.5 rounded-full transition-colors", i < pin.length ? "bg-fg" : "bg-line")} />
          ))}
        </div>
        <div className="mt-10 grid w-full max-w-[300px] grid-cols-3 gap-3">
          {KEYS.map((k, i) =>
            k === "" ? (
              <span key={i} />
            ) : (
              <motion.button
                key={i}
                type="button"
                whileTap={{ scale: 0.9 }}
                onClick={() => press(k)}
                aria-label={k === "back" ? "Backspace" : k}
                className="flex h-[72px] items-center justify-center rounded-full bg-surface-2 text-[28px] font-medium tabular"
              >
                {k === "back" ? <Delete size={24} /> : k}
              </motion.button>
            ),
          )}
        </div>
        <p className="mt-8 text-center text-[13px] text-muted">Forgot it? The PIN cannot be recovered. Reinstalling erases this phone&apos;s data, so keep backups.</p>
      </div>
    </div>
  );
}
