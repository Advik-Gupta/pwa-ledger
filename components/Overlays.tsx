"use client";

import { AnimatePresence } from "motion/react";
import { closeOverlay, ui, type OverlayEntry } from "@/lib/ui";
import { AuthScreen } from "./AuthScreen";
import { ContactsSheet } from "./ContactsSheet";
import { ProfileSheet } from "./ProfileSheet";
import { ActivitySheet } from "./ActivitySheet";
import { AddSheet } from "./AddSheet";
import { FriendsSheet } from "./FriendsSheet";
import { LinkFriendSheet } from "./LinkFriendSheet";
import { ArchiveSheet } from "./ArchiveSheet";
import { CompareSheet } from "./CompareSheet";
import { MonthSummary } from "./MonthSummary";
import { MonthViewSheet } from "./MonthViewSheet";
import { SettingsSheet } from "./SettingsSheet";
import { BudgetsSheet } from "./BudgetsSheet";
import { ExpenseSheet } from "./ExpenseSheet";
import { GroupForm } from "./GroupForm";
import { GroupSheet } from "./GroupSheet";
import { PaymentForm } from "./PaymentForm";
import { PersonForm } from "./PersonForm";
import { PersonSheet } from "./PersonSheet";
import { RecurringSheet } from "./RecurringSheet";
import { ScanSheet } from "./ScanSheet";
import { SearchSheet } from "./SearchSheet";
import { SettleSheet } from "./SettleSheet";
import { WalletShow } from "./WalletShow";

function OverlayView({ entry, z }: { entry: OverlayEntry; z: number }) {
  const close = () => closeOverlay(entry.key);
  const o = entry.overlay;
  const common = { entryKey: entry.key, z, onClose: close };
  switch (o.kind) {
    case "add":
      return <AddSheet {...common} editId={o.editId} preset={o.preset} />;
    case "expense":
      return <ExpenseSheet {...common} id={o.id} />;
    case "person":
      return <PersonSheet {...common} id={o.id} />;
    case "group":
      return <GroupSheet {...common} id={o.id} />;
    case "newPerson":
      return <PersonForm {...common} editId={o.editId} />;
    case "newGroup":
      return <GroupForm {...common} editId={o.editId} />;
    case "settle":
      return <SettleSheet {...common} kind="settle" personId={o.personId} groupId={o.groupId} direction={o.direction} amountPaise={o.amountPaise} fromId={o.fromId} toId={o.toId} />;
    case "loan":
      return <SettleSheet {...common} kind="loan" personId={o.personId} direction="out" />;
    case "paymentEdit":
      return <PaymentForm {...common} editId={o.editId} />;
    case "walletShow":
      return <WalletShow {...common} index={o.index} />;
    case "budgets":
      return <BudgetsSheet {...common} />;
    case "recurring":
      return <RecurringSheet {...common} fromExpenseId={o.fromExpenseId} />;
    case "search":
      return <SearchSheet {...common} categoryId={o.categoryId} />;
    case "scan":
      return <ScanSheet {...common} />;
    case "settings":
      return <SettingsSheet z={z} onClose={close} />;
    case "archive":
      return <ArchiveSheet z={z} onClose={close} />;
    case "summary":
      return <MonthSummary z={z} onClose={close} month={o.month} />;
    case "monthView":
      return <MonthViewSheet z={z} onClose={close} month={o.month} />;
    case "compare":
      return <CompareSheet z={z} onClose={close} />;
    case "account":
      return <AuthScreen z={z} onClose={close} mode={o.mode} firstRun={o.firstRun} />;
    case "contacts":
      return <ContactsSheet z={z} onClose={close} />;
    case "profile":
      return <ProfileSheet z={z} onClose={close} />;
    case "friends":
      return <FriendsSheet z={z} onClose={close} query={o.query} />;
    case "linkFriend":
      return <LinkFriendSheet {...common} userId={o.userId} />;
    case "activity":
      return <ActivitySheet z={z} onClose={close} />;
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
