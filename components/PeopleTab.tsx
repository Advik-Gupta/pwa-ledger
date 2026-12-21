"use client";

import { motion } from "motion/react";
import { HandCoins, Search, UserPlus, Users } from "lucide-react";
import { useEffect, useMemo } from "react";
import { account } from "@/lib/account";
import { refreshFriends } from "@/lib/sync";
import { useData } from "@/lib/data";
import { totals } from "@/lib/ledger";
import { formatINR } from "@/lib/money";
import { ME } from "@/lib/types";
import { groupBalances } from "@/lib/people";
import { openOverlay } from "@/lib/ui";
import { Avatar, Button, Card, Empty, IconButton, Money, ScreenHeader, SectionTitle, spring } from "./ui";

export function balanceText(balance: number, name?: string): string {
  if (balance > 0) return `${name ? `${name} owes` : "owes"} you ${formatINR(balance)}`;
  if (balance < 0) return `you owe ${formatINR(-balance)}`;
  return "settled up";
}

export function PeopleTab() {
  const { people, groups, balances, expenses, settlements, friends } = useData();
  const user = account.use((s) => s.user);
  const requests = friends.filter((f) => f.status === "incoming");

  useEffect(() => {
    refreshFriends().catch(() => undefined);
  }, []);

  const personRows = useMemo(
    () =>
      people
        .filter((p) => !p.archived || (balances.get(p.id) ?? 0) !== 0)
        .map((p) => ({ person: p, balance: balances.get(p.id) ?? 0 }))
        .sort((a, b) => Math.abs(b.balance) - Math.abs(a.balance) || a.person.name.localeCompare(b.person.name)),
    [people, balances],
  );

  const groupRows = useMemo(
    () =>
      groups
        .filter((g) => !g.archived)
        .map((g) => ({ group: g, net: groupBalances(g.id, expenses, settlements).nets.get(ME) ?? 0 }))
        .sort((a, b) => Math.abs(b.net) - Math.abs(a.net)),
    [groups, expenses, settlements],
  );

  const { owedToMe, iOwe } = totals(balances);

  return (
    <div className="px-4">
      <ScreenHeader
        title="People"
        right={
          <div className="flex gap-2">
            <IconButton label="Find friends" onClick={() => openOverlay(user ? { kind: "friends" } : { kind: "account", mode: "signup" })}>
              <Search size={20} />
            </IconButton>
            <IconButton label="Record a loan" onClick={() => openOverlay({ kind: "loan" })}>
              <HandCoins size={20} />
            </IconButton>
            <IconButton label="Add person" onClick={() => openOverlay({ kind: "newPerson" })}>
              <UserPlus size={20} />
            </IconButton>
          </div>
        }
      />

      {requests.length > 0 && (
        <Card onClick={() => openOverlay({ kind: "friends" })} className="mt-2 flex items-center gap-3 bg-accent-soft">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-accent text-accent-fg">
            <UserPlus size={18} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-[15px] font-medium">{requests.length === 1 ? `${requests[0].name} wants to add you` : `${requests.length} friend requests`}</div>
            <div className="text-[13px] text-muted">Tap to accept and start splitting</div>
          </div>
        </Card>
      )}

      {!user && people.length > 0 && (
        <Card onClick={() => openOverlay({ kind: "account", mode: "signup" })} className="mt-2">
          <div className="text-[15px] font-medium">Share with friends automatically</div>
          <div className="text-[13px] text-muted">Create an account so expenses you add show up for them, with reminders and their UPI QR one tap away.</div>
        </Card>
      )}

      {(owedToMe > 0 || iOwe > 0) && (
        <div className="mt-2 grid grid-cols-2 gap-3">
          <Card>
            <div className="text-[13px] text-muted">Owed to you</div>
            <Money paise={owedToMe} tone={owedToMe ? "pos" : "muted"} className="text-[20px] font-semibold" />
          </Card>
          <Card>
            <div className="text-[13px] text-muted">You owe</div>
            <Money paise={iOwe} tone={iOwe ? "neg" : "muted"} className="text-[20px] font-semibold" />
          </Card>
        </div>
      )}

      <SectionTitle
        action={
          <button type="button" onClick={() => openOverlay({ kind: "newGroup" })} className="h-9 px-2 text-[14px] font-medium text-accent">
            New group
          </button>
        }
      >
        Groups
      </SectionTitle>
      {groupRows.length === 0 ? (
        <Card onClick={() => openOverlay({ kind: "newGroup" })} className="text-[15px] text-muted">
          Make a group for a trip, your flat or a dinner club.
        </Card>
      ) : (
        <div className="overflow-hidden rounded-[24px] bg-surface hairline">
          {groupRows.map(({ group, net }) => (
            <motion.button
              key={group.id}
              type="button"
              layout
              transition={spring}
              whileTap={{ scale: 0.985 }}
              onClick={() => openOverlay({ kind: "group", id: group.id })}
              className="flex w-full items-center gap-3 border-b border-line px-4 py-3 text-left last:border-0"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-surface-2 text-[22px]">{group.emoji}</span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[16px] font-medium">{group.name}</div>
                <div className="text-[13px] text-muted">
                  {group.kind === "trip" ? "Trip · " : ""}
                  {group.memberIds.length + 1} people
                </div>
              </div>
              <div className="text-right">
                <Money paise={Math.abs(net)} tone={net > 0 ? "pos" : net < 0 ? "neg" : "muted"} className="text-[15px] font-medium" />
                <div className="text-[12px] text-muted">{net > 0 ? "you get back" : net < 0 ? "you owe" : "settled"}</div>
              </div>
            </motion.button>
          ))}
        </div>
      )}

      <SectionTitle>People</SectionTitle>
      {personRows.length === 0 ? (
        <Empty
          icon={<Users size={24} />}
          title="No one here yet"
          text="Split an expense or add a friend to keep track of who owes what."
          action={
            <Button variant="primary" onClick={() => openOverlay({ kind: "newPerson" })}>
              <UserPlus size={18} /> Add person
            </Button>
          }
        />
      ) : (
        <div className="overflow-hidden rounded-[24px] bg-surface hairline">
          {personRows.map(({ person, balance }) => (
            <motion.button
              key={person.id}
              type="button"
              layout
              transition={spring}
              whileTap={{ scale: 0.985 }}
              onClick={() => openOverlay({ kind: "person", id: person.id })}
              className="flex w-full items-center gap-3 border-b border-line px-4 py-3 text-left last:border-0"
            >
              <Avatar name={person.name} color={person.color} size={44} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 truncate text-[16px] font-medium">
                  {person.name}
                  {person.userId && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent" aria-label="On Pocket Ledger" />}
                </div>
                <div className={balance > 0 ? "text-[13px] text-pos" : balance < 0 ? "text-[13px] text-neg" : "text-[13px] text-muted"}>{balanceText(balance)}</div>
              </div>
              <Money paise={Math.abs(balance)} tone={balance > 0 ? "pos" : balance < 0 ? "neg" : "muted"} className="text-[16px] font-medium" />
            </motion.button>
          ))}
        </div>
      )}
    </div>
  );
}
