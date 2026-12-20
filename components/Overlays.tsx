"use client";

import { AnimatePresence } from "motion/react";
import { closeOverlay, ui, type OverlayEntry } from "@/lib/ui";
import { AddSheet } from "./AddSheet";
import { ExpenseSheet } from "./ExpenseSheet";

function OverlayView({ entry, z }: { entry: OverlayEntry; z: number }) {
  const close = () => closeOverlay(entry.key);
  const o = entry.overlay;
  const common = { entryKey: entry.key, z, onClose: close };
  switch (o.kind) {
    case "add":
      return <AddSheet {...common} editId={o.editId} preset={o.preset} />;
    case "expense":
      return <ExpenseSheet {...common} id={o.id} />;
    default:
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
