"use client";

import { AnimatePresence, motion } from "motion/react";
import { dismissToast, toasts } from "@/lib/toast";
import { spring } from "./ui";

export function Toaster() {
  const current = toasts.use((s) => s.current);
  return (
    <div className="pointer-events-none fixed inset-x-0 z-[90] flex justify-center px-4" style={{ bottom: "calc(env(safe-area-inset-bottom) + 92px)" }}>
      <AnimatePresence>
        {current && (
          <motion.div
            key={current.id}
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={spring}
            className="pointer-events-auto flex w-full max-w-[398px] items-center gap-3 rounded-2xl bg-fg py-2 pl-4 pr-2 text-bg shadow-soft"
            role="status"
          >
            <span className="min-h-10 flex-1 py-2 text-[15px]">{current.message}</span>
            {current.undo && (
              <button
                type="button"
                className="h-10 rounded-xl bg-bg/15 px-4 text-[15px] font-semibold text-bg"
                onClick={async () => {
                  const undo = current.undo;
                  dismissToast();
                  await undo?.();
                }}
              >
                Undo
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
