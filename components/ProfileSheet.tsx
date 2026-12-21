"use client";

import { useState } from "react";
import { account, setUser } from "@/lib/account";
import { api } from "@/lib/api";
import { updateSettings } from "@/lib/db";
import { cleanEmail, formatPhone, normalizePhone } from "@/lib/phone";
import type { Me } from "@/lib/sync-types";
import { toast } from "@/lib/toast";
import { Sheet } from "./Sheet";
import { Button, Field, inputClass, SwitchRow } from "./ui";

export function ProfileSheet({ z, onClose }: { z: number; onClose: () => void }) {
  const user = account.use((s) => s.user);
  const [name, setName] = useState(user?.name ?? "");
  const [phone, setPhone] = useState(formatPhone(user?.phone));
  const [email, setEmail] = useState(user?.email ?? "");
  const [age, setAge] = useState(user?.age ? String(user.age) : "");
  const [findable, setFindable] = useState(user?.findable ?? true);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [busy, setBusy] = useState(false);

  if (!user) return null;

  const phoneOk = Boolean(normalizePhone(phone));
  const emailOk = !email.trim() || Boolean(cleanEmail(email));
  const ageNum = age ? Number(age) : null;
  const ageOk = ageNum === null || (ageNum >= 13 && ageNum <= 110);
  const ready = name.trim() && phoneOk && emailOk && ageOk;

  const save = async () => {
    if (!ready) return;
    setBusy(true);
    try {
      const me = await api<Me>("/api/me", { method: "PATCH", body: { name: name.trim(), phone, email: email.trim(), age: ageNum ?? "", findable } });
      setUser(me);
      await updateSettings({ myName: me.name });
      toast("Profile saved");
      onClose();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Could not save");
    } finally {
      setBusy(false);
    }
  };

  const changePassword = async () => {
    setBusy(true);
    try {
      await api<Me>("/api/me", { method: "PATCH", body: { currentPassword: current, newPassword: next } });
      setCurrent("");
      setNext("");
      toast("Password changed");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Could not change the password");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      z={z}
      onClose={onClose}
      full
      title="Profile"
      footer={
        <Button variant="primary" size="lg" block disabled={!ready || busy} onClick={save}>
          Save
        </Button>
      }
    >
      <div className="space-y-4 px-4 pb-6">
        <div className="rounded-[20px] bg-surface-2 px-4 py-3 text-[14px] text-muted">
          Signed in as <span className="font-medium text-fg">@{user.username}</span>
        </div>
        <Field label="Full name">
          <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" className={inputClass} />
        </Field>
        <Field label="Mobile number" hint={phoneOk ? undefined : "Enter a valid mobile number"}>
          <input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" autoComplete="tel" className={inputClass} />
        </Field>
        <div className="grid grid-cols-[96px_1fr] gap-3">
          <Field label="Age" hint={ageOk ? undefined : "13 to 110"}>
            <input value={age} onChange={(e) => setAge(e.target.value.replace(/\D/g, "").slice(0, 3))} inputMode="numeric" className={inputClass} />
          </Field>
          <Field label="Email (optional)" hint={emailOk ? undefined : "That email does not look right"}>
            <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" inputMode="email" autoCapitalize="none" className={inputClass} />
          </Field>
        </div>
        <div className="overflow-hidden rounded-[20px] bg-surface-2">
          <SwitchRow title="Let friends find me by my number" sub="When they import contacts or search your number" checked={findable} onChange={setFindable} />
        </div>

        <section className="space-y-3 pt-4">
          <h3 className="px-1 text-[13px] font-medium uppercase tracking-wide text-muted">Change password</h3>
          <input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} placeholder="Current password" autoComplete="current-password" className={inputClass} />
          <input type="password" value={next} onChange={(e) => setNext(e.target.value)} placeholder="New password, at least 8 characters" autoComplete="new-password" className={inputClass} />
          <Button block disabled={busy || !current || next.length < 8} onClick={changePassword}>
            Change password
          </Button>
        </section>
      </div>
    </Sheet>
  );
}
