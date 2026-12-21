"use client";

import { Link2, UserPlus } from "lucide-react";
import { useMemo, useState } from "react";
import { createPerson } from "@/lib/actions";
import { useData } from "@/lib/data";
import { linkPerson } from "@/lib/sync";
import { toast } from "@/lib/toast";
import { replaceOverlay } from "@/lib/ui";
import { PERSON_COLORS } from "@/lib/db";
import { balanceText } from "./PeopleTab";
import { Sheet } from "./Sheet";
import { Avatar, Button, cx } from "./ui";

function similarity(a: string, b: string): number {
  const x = a.toLowerCase().split(/\s+/)[0] ?? "";
  const y = b.toLowerCase().split(/\s+/)[0] ?? "";
  if (x === y) return 3;
  if (x.startsWith(y) || y.startsWith(x)) return 2;
  return x[0] === y[0] ? 1 : 0;
}

export function LinkFriendSheet({ entryKey, z, onClose, userId }: { entryKey: string; z: number; onClose: () => void; userId: string }) {
  const { friendByUser, people, balances } = useData();
  const friend = friendByUser.get(userId);
  const [busy, setBusy] = useState(false);
  const candidates = useMemo(
    () =>
      people
        .filter((p) => !p.userId && !p.guest)
        .map((p) => ({ person: p, score: friend ? similarity(p.name, friend.name) : 0 }))
        .sort((a, b) => b.score - a.score || a.person.name.localeCompare(b.person.name)),
    [people, friend],
  );

  if (!friend) {
    return (
      <Sheet z={z} onClose={onClose} title="Friend">
        <p className="px-5 pb-8 text-muted">This friend is not on your list any more.</p>
      </Sheet>
    );
  }

  const first = friend.name.split(" ")[0];

  const linkTo = async (personId: string) => {
    setBusy(true);
    await linkPerson(personId, friend);
    toast(`Linked. ${first} now sees what you share.`);
    replaceOverlay(entryKey, { kind: "person", id: personId });
  };

  const addNew = async () => {
    setBusy(true);
    const person = await createPerson(friend.name, { userId: friend.userId, username: friend.username, color: friend.color || PERSON_COLORS[0] });
    toast(`${first} added to your people`);
    replaceOverlay(entryKey, { kind: "person", id: person.id });
  };

  return (
    <Sheet z={z} onClose={onClose} title={`Who is ${first}?`}>
      <div className="px-4 pb-6">
        <div className="flex items-center gap-3 rounded-[20px] bg-surface-2 p-4">
          <Avatar name={friend.name} color={friend.color} size={44} />
          <div>
            <div className="text-[16px] font-medium">{friend.name}</div>
            <div className="text-[13px] text-muted">@{friend.username}</div>
          </div>
        </div>
        {candidates.length > 0 && (
          <>
            <p className="px-1 pb-2 pt-5 text-[14px] text-muted">If you already track {first} here, link them so your past splits move over and stay in sync.</p>
            <div className="overflow-hidden rounded-[20px] bg-surface-2">
              {candidates.map(({ person, score }) => (
                <button
                  key={person.id}
                  type="button"
                  disabled={busy}
                  onClick={() => linkTo(person.id)}
                  className={cx("flex w-full items-center gap-3 px-4 py-3 text-left", score >= 2 && "bg-accent-soft")}
                >
                  <Avatar name={person.name} color={person.color} size={38} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[15px] font-medium">{person.name}</div>
                    <div className="text-[13px] text-muted">{balanceText(balances.get(person.id) ?? 0)}</div>
                  </div>
                  <Link2 size={18} className="text-muted" />
                </button>
              ))}
            </div>
          </>
        )}
        <Button variant={candidates.length ? "secondary" : "primary"} block className="mt-4" disabled={busy} onClick={addNew}>
          <UserPlus size={18} /> Add {first} as a new person
        </Button>
      </div>
    </Sheet>
  );
}
