"use client";

import { motion, useDragControls, type PanInfo } from "motion/react";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { cx, IconButton, spring } from "./ui";

type SheetProps = {
  onClose: () => void;
  title?: ReactNode;
  action?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  full?: boolean;
  z: number;
  bare?: boolean;
};

export function Sheet({ onClose, title, action, footer, children, full, z, bare }: SheetProps) {
  const controls = useDragControls();

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.y > 120 || info.velocity.y > 600) onClose();
  };

  return (
    <div className="fixed inset-x-0 flex justify-center" style={{ top: "var(--vvt)", height: "var(--vvh)", zIndex: z }}>
      <motion.div
        className="absolute inset-0 bg-[var(--scrim)]"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        onClick={onClose}
      />
      <motion.div
        role="dialog"
        aria-modal
        className={cx(
          "absolute bottom-0 flex w-full max-w-[430px] flex-col rounded-t-[28px] bg-surface shadow-soft",
          full ? "h-[calc(var(--vvh)-max(env(safe-area-inset-top),12px)-8px)]" : "max-h-[calc(var(--vvh)-max(env(safe-area-inset-top),12px)-8px)]",
        )}
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={spring}
        drag="y"
        dragControls={controls}
        dragListener={false}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0.04, bottom: 0.9 }}
        onDragEnd={onDragEnd}
      >
        <div className="shrink-0 touch-none" onPointerDown={(e) => controls.start(e)}>
          <div className="mx-auto mt-2 h-1.5 w-10 rounded-full bg-line" />
          {!bare && (
            <div className="flex min-h-14 items-center gap-2 px-4 pb-1 pt-2">
              <div className="min-w-0 flex-1 truncate text-[19px] font-semibold">{title}</div>
              {action}
              <IconButton label="Close" onClick={onClose}>
                <X size={20} />
              </IconButton>
            </div>
          )}
        </div>
        <div className="scroll-y min-h-0 flex-1">{children}</div>
        {footer && <div className="shrink-0 px-4 pb-[max(env(safe-area-inset-bottom),12px)] pt-3">{footer}</div>}
        {!footer && <div className="shrink-0 pb-[env(safe-area-inset-bottom)]" />}
      </motion.div>
    </div>
  );
}
