"use client";

import { Cloud, Users, Bell } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useData } from "@/lib/data";
import { signIn } from "@/lib/sync";
import { USERNAME_RE } from "@/lib/sync-types";
import { toast } from "@/lib/toast";
import { Sheet } from "./Sheet";
import { Button, Field, inputClass, Segmented } from "./ui";

function Perk({ icon, title, text }: { icon: ReactNode; title: string; text: string }) {
  return (
    <div className="flex gap-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">{icon}</span>
      <div>
        <div className="text-[15px] font-medium">{title}</div>
        <div className="text-[13px] text-muted">{text}</div>
      </div>
    </div>
  );
}

export function AccountSheet({ z, onClose, mode: initialMode }: { z: number; onClose: () => void; mode?: "login" | "signup" }) {
  const { settings } = useData();
  const [mode, setMode] = useState<"login" | "signup">(initialMode ?? "signup");
  const [name, setName] = useState(settings.myName ?? "");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const handle = username.trim().toLowerCase().replace(/^@/, "");
  const handleError = mode === "signup" && handle && !USERNAME_RE.test(handle) ? "3 to 20 letters, numbers, dots or underscores" : "";
  const ready = handle && password.length >= (mode === "signup" ? 8 : 1) && (mode === "login" || (name.trim() && !handleError));

  const submit = async () => {
    if (!ready || busy) return;
    setBusy(true);
    setError("");
    try {
      await signIn(mode, { username: handle, password, name: name.trim() });
      toast(mode === "signup" ? `Welcome, @${handle}` : "Signed in. Your data is syncing.");
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not sign in");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      z={z}
      onClose={onClose}
      title={mode === "signup" ? "Create your account" : "Sign in"}
      footer={
        <Button variant="primary" size="lg" block disabled={!ready || busy} onClick={submit}>
          {busy ? "One moment…" : mode === "signup" ? "Create account" : "Sign in"}
        </Button>
      }
    >
      <form
        className="space-y-4 px-4 pb-4"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <Segmented
          id="account-mode"
          value={mode}
          onChange={(m) => {
            setMode(m);
            setError("");
          }}
          options={[
            { value: "signup", label: "New here" },
            { value: "login", label: "I have an account" },
          ]}
        />
        {mode === "signup" && (
          <div className="space-y-3 rounded-[20px] bg-surface-2 p-4">
            <Perk icon={<Cloud size={18} />} title="Backed up and synced" text="Your ledger stays on this phone and syncs to the cloud, so a new phone picks up where you left off." />
            <Perk icon={<Users size={18} />} title="Split with friends" text="Find friends by username. Expenses you add show up on their side too." />
            <Perk icon={<Bell size={18} />} title="Gentle nudges" text="Get told when someone adds an expense or pays you. You choose what you hear about." />
          </div>
        )}
        {mode === "signup" && (
          <Field label="Your name">
            <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder="Your full name" className={inputClass} />
          </Field>
        )}
        <Field label="Username" hint={handleError || (mode === "signup" ? "Friends find you with this" : undefined)}>
          <div className="relative">
            <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted">@</span>
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value.replace(/\s/g, ""))}
              autoCapitalize="none"
              autoCorrect="off"
              autoComplete="username"
              placeholder="yourname"
              className={inputClass + " pl-8"}
            />
          </div>
        </Field>
        <Field label="Password" hint={mode === "signup" ? "At least 8 characters. There is no email reset, so keep it safe." : undefined}>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={mode === "signup" ? "new-password" : "current-password"}
            className={inputClass}
          />
        </Field>
        {error && <p className="px-1 text-[14px] text-neg">{error}</p>}
        <button type="submit" hidden />
        <p className="px-1 text-[12px] text-muted">Everything you track on this phone so far gets added to your account.</p>
      </form>
    </Sheet>
  );
}
