import { account } from "./account";
import { db } from "./db";
import { syncNow } from "./sync";
import { ME } from "./types";
import { openOverlay, setTab } from "./ui";

export async function handleOpen(target: string): Promise<void> {
  if (account.get().user && navigator.onLine) await syncNow().catch(() => undefined);
  const split = target.indexOf(":");
  const kind = split === -1 ? target : target.slice(0, split);
  const id = split === -1 ? "" : target.slice(split + 1);
  if (kind === "expense" && (await db.expenses.get(id))) return openOverlay({ kind: "expense", id });
  if (kind === "group" && (await db.groups.get(id))) {
    setTab("people");
    return openOverlay({ kind: "group", id });
  }
  if (kind === "settlement") {
    const s = await db.settlements.get(id);
    const other = s ? (s.fromId === ME ? s.toId : s.fromId) : undefined;
    if (other && other !== ME) {
      setTab("people");
      return openOverlay({ kind: "person", id: other });
    }
  }
  if (kind === "user") {
    const person = await db.people.where("userId").equals(id).first();
    setTab("people");
    if (person) return openOverlay({ kind: "person", id: person.id });
    return openOverlay({ kind: "friends" });
  }
  openOverlay({ kind: "activity" });
}
