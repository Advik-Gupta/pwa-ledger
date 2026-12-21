"use client";

import { useState } from "react";
import { recordSettlements } from "@/lib/actions";
import { evaluate, fromPaise, pressKey } from "@/lib/calc";
import { useData } from "@/lib/data";
import { allocatePayment } from "@/lib/settle";
import { formatINR } from "@/lib/money";
import { ME, type SettlementKind } from "@/lib/types";
import { Numpad } from "./Numpad";
import { PersonAvatar, usePersonName } from "./PeoplePicker";
import { Sheet } from "./Sheet";
import { Button, Chip, cx, Segmented } from "./ui";

const METHODS = ["UPI", "Cash", "Bank transfer"];

type Props = {
  z: number;
  onClose: () => void;
  personId?: string;
  groupId?: string;
  direction: "in" | "out";
  amountPaise?: number;
  kind: SettlementKind;
  fromId?: string;
  toId?: string;
};

export function SettleSheet({ z, onClose, personId, groupId, direction: initialDirection, amountPaise, kind, fromId, toId }: Props) {
  const { people, parts } = useData();
  const nameOf = usePersonName();
  const [expr, setExpr] = useState(fromPaise(amountPaise ?? 0));
  const [method, setMethod] = useState(kind === "settle" ? "UPI" : "");
  const [note, setNote] = useState("");
  const [direction, setDirection] = useState(initialDirection);
  const [who, setWho] = useState(personId);
  const amount = evaluate(expr);

  const from = fromId ?? (direction === "in" ? who : ME);
  const to = toId ?? (direction === "in" ? ME : who);
  const canSave = amount > 0 && Boolean(from) && Boolean(to) && from !== to;

  const save = async () => {
    if (!canSave || !from || !to) return;
    const text = [method, note.trim()].filter(Boolean).join(" · ");
    const label = kind === "loan" ? `Loan of ${formatINR(amount)} recorded` : `${nameOf(from)} paid ${nameOf(to)} ${formatINR(amount)}`;
    const pieces = kind === "settle" && !groupId && personId ? allocatePayment(amount, direction, parts.get(personId)) : [{ groupId, amountPaise: amount }];
    await recordSettlements(
      pieces.map((p) => ({ fromId: from, toId: to, amountPaise: p.amountPaise, note: text, groupId: p.groupId, kind })),
      label,
    );
    onClose();
  };

  const title = kind === "loan" ? "Record a loan" : direction === "in" ? "Record a payment" : "Mark as paid";

  return (
    <Sheet
      z={z}
      onClose={onClose}
      title={title}
      footer={
        <div className="space-y-3">
          <Numpad onKey={(k) => setExpr((e) => pressKey(e, k))} />
          <Button variant="primary" size="lg" block disabled={!canSave} onClick={save}>
            {kind === "loan" ? "Save loan" : "Record"} {amount > 0 ? formatINR(amount) : ""}
          </Button>
        </div>
      }
    >
      <div className="space-y-4 px-4 pb-2">
        {kind === "loan" && (
          <Segmented
            id="loan-dir"
            value={direction}
            onChange={setDirection}
            options={[
              { value: "out", label: "I lent" },
              { value: "in", label: "I borrowed" },
            ]}
          />
        )}
        {!fromId && !personId && (
          <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
            {people
              .filter((p) => !p.archived)
              .map((p) => (
                <Chip key={p.id} active={who === p.id} onClick={() => setWho(p.id)}>
                  <PersonAvatar id={p.id} size={24} /> {p.name}
                </Chip>
              ))}
          </div>
        )}
        <div className="flex flex-col items-center py-2">
          {from && to && (
            <div className="mb-2 flex items-center gap-2 text-[15px] text-muted">
              <PersonAvatar id={from} size={28} /> {nameOf(from)} → {nameOf(to)} <PersonAvatar id={to} size={28} />
            </div>
          )}
          <div className={cx("tabular text-[48px] font-semibold tracking-tight", amount <= 0 && "text-faint")}>{expr ? `₹${expr}` : "₹0"}</div>
          {kind === "loan" && !who && !personId && <p className="text-[14px] text-muted">Pick who it was with. Add people from the People tab.</p>}
        </div>
        {kind === "settle" && (
          <div className="flex flex-wrap gap-2">
            {METHODS.map((m) => (
              <Chip key={m} active={method === m} onClick={() => setMethod(method === m ? "" : m)}>
                {m}
              </Chip>
            ))}
          </div>
        )}
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (optional)" className="h-12 w-full rounded-2xl bg-surface-2 px-4" />
      </div>
    </Sheet>
  );
}
