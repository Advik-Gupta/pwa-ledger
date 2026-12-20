"use client";

import { AnimatePresence } from "motion/react";
import { closeOverlay, ui, type OverlayEntry } from "@/lib/ui";

function OverlayView({ entry, z }: { entry: OverlayEntry; z: number }) {
  const close = () => closeOverlay(entry.key);
  const o = entry.overlay;
  switch (o.kind) {
    default:
      void close;
      return null;
  }
}

export function Overlays() {
  const stack = ui.use((s) => s.stack);
  return (
    <AnimatePresence>
      {stack.map((entry, i) => (
        <OverlayView key={entry.key} entry={entry} z={70 + i * 2} />
      ))}
    </AnimatePresence>
  );
}
