import { describe, expect, it } from "vitest";
import { fromWire, toWire, type Ctx } from "@/lib/wire";
import { ME, type Expense, type Group, type Person } from "@/lib/types";

const advik = "user-advik";
const rahul = "user-rahul";

function person(id: string, name: string, extra: Partial<Person> = {}): Person {
  return { id, name, color: "#ccc", createdAt: 1, archived: false, ...extra };
}

const expense: Expense = {
  id: "e1",
  amountPaise: 90000,
  title: "Dinner",
  categoryId: "food",
  date: "2026-12-20",
  note: "",
  paidBy: ME,
  splitType: "exact",
  splits: [
    { personId: ME, sharePaise: 30000 },
    { personId: "p-rahul", sharePaise: 40000 },
    { personId: "p-priya", sharePaise: 20000 },
  ],
  splitInput: { [ME]: 300, "p-rahul": 400, "p-priya": 200 },
  groupId: "g1",
  createdAt: 1,
  updatedAt: 2,
};

const group: Group = { id: "g1", name: "Goa", emoji: "🏖️", memberIds: ["p-rahul", "p-priya"], kind: "trip", separate: true, createdAt: 1, archived: false };

function advikCtx(): Ctx {
  return {
    me: advik,
    myName: "Advik",
    people: [person("p-rahul", "Rahul", { userId: rahul }), person("p-priya", "Priya")],
    groups: [group],
    categories: [{ id: "food", name: "Food", emoji: "🍛", color: "#fff", kind: "expense", sortOrder: 0 }],
  };
}

describe("wire", () => {
  it("maps people to refs and members to linked users", () => {
    const doc = toWire("expense", expense, "e1", advikCtx());
    expect(doc.members.sort()).toEqual([advik, rahul].sort());
    expect(doc.data?.paidBy).toBe(`u:${advik}`);
    expect(doc.names[`g:${advik}:p-priya`]).toBe("Priya");
  });

  it("round trips on the same account", () => {
    const ctx = advikCtx();
    const back = fromWire(toWire("expense", expense, "e1", ctx), advikCtx());
    expect(back.record).toMatchObject({ paidBy: ME, splits: expense.splits, splitInput: expense.splitInput, groupId: "g1" });
    expect(back.newPeople).toHaveLength(0);
  });

  it("turns the other side into the friend's perspective", () => {
    const doc = toWire("expense", expense, "e1", advikCtx());
    const rahulCtx: Ctx = { me: rahul, myName: "Rahul", people: [], groups: [], categories: [] };
    const back = fromWire(doc, rahulCtx);
    const record = back.record as unknown as Expense;
    expect(record.splits.find((s) => s.personId === ME)?.sharePaise).toBe(40000);
    expect(record.paidBy).toBe(`u:${advik}`);
    expect(back.newPeople.map((p) => p.name).sort()).toEqual(["Advik", "Priya"]);
    expect(back.newPeople.find((p) => p.name === "Priya")?.guest).toBe(true);
    expect(back.newCategories).toHaveLength(1);
    const again = fromWire(doc, rahulCtx);
    expect(again.newPeople).toHaveLength(0);
  });

  it("keeps groups from each member's point of view", () => {
    const doc = toWire("group", group, "g1", advikCtx());
    expect(doc.members.sort()).toEqual([advik, rahul].sort());
    const rahulCtx: Ctx = { me: rahul, myName: "Rahul", people: [], groups: [], categories: [] };
    const back = fromWire(doc, rahulCtx).record as unknown as Group;
    expect(back.memberIds).toContain(`u:${advik}`);
    expect(back.memberIds).not.toContain(ME);
    expect(back.memberIds).toHaveLength(2);
    expect(back.separate).toBe(true);
  });

  it("deletes when removed from members", () => {
    const doc = { ...toWire("expense", expense, "e1", advikCtx()), members: [advik] };
    expect(fromWire(doc, { me: rahul, myName: "Rahul", people: [], groups: [], categories: [] }).record).toBeNull();
  });
});
