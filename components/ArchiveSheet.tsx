"use client";

import { Archive, GitCompareArrows } from "lucide-react";
import { useData } from "@/lib/data";
import { periodLabel } from "@/lib/dates";
import { formatINR } from "@/lib/money";
import { openOverlay } from "@/lib/ui";
import { Sheet } from "./Sheet";
import { Button, Empty, Money, Row } from "./ui";

export function ArchiveSheet({ z, onClose }: { z: number; onClose: () => void }) {
  const { archives } = useData();
  return (
    <Sheet z={z} onClose={onClose} full title="Past months">
      <div className="px-4 pb-8">
        {archives.length === 0 ? (
          <Empty icon={<Archive size={24} />} title="No closed months yet" text="Each month is wrapped up and saved here when it ends." />
        ) : (
          <>
            {archives.length > 1 && (
              <Button block onClick={() => openOverlay({ kind: "compare" })} className="mb-4">
                <GitCompareArrows size={18} /> Compare two months
              </Button>
            )}
            <div className="overflow-hidden rounded-[20px] bg-surface-2">
              {archives.map((a) => {
                const s = a.snapshot;
                const change = s.previousSpentPaise > 0 ? Math.round(((s.spentPaise - s.previousSpentPaise) / s.previousSpentPaise) * 100) : null;
                return (
                  <Row key={a.id} onClick={() => openOverlay({ kind: "monthView", month: a.id })} className="border-b border-line last:border-0">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-[16px] font-medium">
                        {periodLabel(a.id)}
                        {!a.seen && <span className="h-2 w-2 rounded-full bg-accent" aria-label="New" />}
                      </div>
                      <div className="text-[13px] text-muted tabular">
                        {s.count} entries{change !== null ? ` · ${change > 0 ? "+" : ""}${change}% vs before` : ""}
                        {s.incomePaise > 0 ? ` · in ${formatINR(s.incomePaise)}` : ""}
                      </div>
                    </div>
                    <Money paise={s.spentPaise} className="text-[16px] font-semibold" />
                  </Row>
                );
              })}
            </div>
          </>
        )}
      </div>
    </Sheet>
  );
}
