"use client";

import { Plus, Receipt } from "lucide-react";
import { openOverlay } from "@/lib/ui";
import { Button, Empty, ScreenHeader } from "./ui";

export function HomeTab() {
  return (
    <div>
      <ScreenHeader title="This month" />
      <Empty
        icon={<Receipt size={24} />}
        title="Nothing spent yet"
        text="Tap + to add your first expense. It takes a few seconds."
        action={
          <Button variant="primary" onClick={() => openOverlay({ kind: "add" })}>
            <Plus size={18} /> Add expense
          </Button>
        }
      />
    </div>
  );
}
