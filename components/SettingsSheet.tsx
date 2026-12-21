"use client";

import { Archive, ChevronRight, Download, Lock, Repeat, Target, Trash2, Upload, X } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { exportBackup, importBackup, readBackup, wipeEverything } from "@/lib/backup";
import { useData } from "@/lib/data";
import { daysBetween, shortDate, toISO, todayISO } from "@/lib/dates";
import { db, PERSON_COLORS, uid, updateSettings } from "@/lib/db";
import { formatINR } from "@/lib/money";
import { clearPin, isValidPin, setPin } from "@/lib/pin";
import { shareFile } from "@/lib/share";
import { getTheme, setTheme, type Theme } from "@/lib/theme";
import { toast } from "@/lib/toast";
import { openOverlay, ui } from "@/lib/ui";
import { account, setUser } from "@/lib/account";
import { api } from "@/lib/api";
import type { Me } from "@/lib/sync-types";
import { AccountSection, NotificationSection } from "./AccountSettings";
import { Sheet } from "./Sheet";
import { Button, Segmented } from "./ui";

const fieldClass = "h-12 w-full rounded-2xl bg-surface px-4 text-[16px]";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="px-1 pb-2 pt-6 text-[13px] font-medium uppercase tracking-wide text-muted">{title}</h3>
      <div className="divide-y divide-line overflow-hidden rounded-[20px] bg-surface-2">{children}</div>
    </section>
  );
}

function LinkRow({ icon, label, detail, onClick }: { icon: ReactNode; label: string; detail?: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex min-h-14 w-full items-center gap-3 px-4 text-left">
      <span className="text-muted">{icon}</span>
      <span className="flex-1 text-[15px]">{label}</span>
      {detail && <span className="text-[13px] text-muted">{detail}</span>}
      <ChevronRight size={18} className="text-faint" />
    </button>
  );
}

export function SettingsSheet({ z, onClose }: { z: number; onClose: () => void }) {
  const { settings, categories, recurring, archives } = useData();
  const [theme, setThemeState] = useState<Theme>(() => getTheme());
  const [name, setName] = useState(settings.myName ?? "");
  const [pinMode, setPinMode] = useState(false);
  const [pin1, setPin1] = useState("");
  const [pin2, setPin2] = useState("");
  const [importing, setImporting] = useState<Awaited<ReturnType<typeof readBackup>> | null>(null);
  const [erase, setErase] = useState(0);
  const [eraseText, setEraseText] = useState("");
  const [newCat, setNewCat] = useState({ name: "", emoji: "" });
  const fileRef = useRef<HTMLInputElement>(null);

  const lastBackup = settings.lastBackupAt ? shortDate(toISO(new Date(settings.lastBackupAt))) : "never";

  const doExport = async () => {
    const { blob, filename } = await exportBackup();
    await shareFile(blob, filename);
  };

  const savePin = async () => {
    if (!isValidPin(pin1) || pin1 !== pin2) return;
    ui.set({ unlocked: true });
    await setPin(pin1);
    setPinMode(false);
    setPin1("");
    setPin2("");
    toast("App lock is on");
  };

  return (
    <Sheet z={z} onClose={onClose} full title="Settings">
      <div className="px-4 pb-10">
        <AccountSection />
        <NotificationSection />
        <Section title="You">
          <div className="px-4 py-3">
            <label className="mb-1 block text-[13px] text-muted">Your name, shown to friends and in UPI pay links</label>
            <input value={name} onChange={(e) => setName(e.target.value)} onBlur={async () => {
                await updateSettings({ myName: name.trim() || undefined });
                const user = account.get().user;
                if (user && name.trim() && name.trim() !== user.name) setUser(await api<Me>("/api/me", { method: "PATCH", body: { name: name.trim() } }).catch(() => user));
              }} placeholder="Your name" className={fieldClass} />
          </div>
        </Section>

        <Section title="Month and defaults">
          <div className="flex min-h-14 items-center gap-3 px-4">
            <span className="flex-1 text-[15px]">Month starts on day</span>
            <select
              value={settings.monthStartDay}
              onChange={(e) => updateSettings({ monthStartDay: Number(e.target.value) })}
              className="h-10 rounded-xl bg-surface px-3 tabular"
              aria-label="Month start day"
            >
              {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
          <div className="flex min-h-14 items-center gap-3 px-4">
            <span className="flex-1 text-[15px]">Default category</span>
            <select
              value={settings.defaultCategoryId ?? ""}
              onChange={(e) => updateSettings({ defaultCategoryId: e.target.value || undefined })}
              className="h-10 max-w-40 rounded-xl bg-surface px-3"
              aria-label="Default category"
            >
              <option value="">Last used</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.emoji} {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="px-4 py-3">
            <div className="mb-2 text-[15px]">Theme</div>
            <Segmented
              id="theme"
              value={theme}
              onChange={(t) => {
                setThemeState(t);
                setTheme(t);
              }}
              options={[
                { value: "system", label: "System" },
                { value: "light", label: "Light" },
                { value: "dark", label: "Dark" },
              ]}
            />
          </div>
        </Section>

        <Section title="Planning">
          <LinkRow icon={<Target size={18} />} label="Budgets" onClick={() => openOverlay({ kind: "budgets" })} />
          <LinkRow icon={<Repeat size={18} />} label="Recurring" detail={recurring.length ? String(recurring.length) : undefined} onClick={() => openOverlay({ kind: "recurring" })} />
          <LinkRow icon={<Archive size={18} />} label="Past months" detail={archives.length ? String(archives.length) : undefined} onClick={() => openOverlay({ kind: "archive" })} />
        </Section>

        <Section title="Quick add">
          {settings.templates.length === 0 && <p className="px-4 py-3 text-[14px] text-muted">Open an expense and tap Quick add to pin it here.</p>}
          {settings.templates.map((t) => (
            <div key={t.id} className="flex min-h-12 items-center gap-3 px-4">
              <span className="flex-1 text-[15px]">
                {categories.find((c) => c.id === t.categoryId)?.emoji} {t.title}
              </span>
              <span className="text-[14px] text-muted tabular">{formatINR(t.amountPaise)}</span>
              <button
                type="button"
                aria-label={`Remove ${t.title}`}
                onClick={() => updateSettings({ templates: settings.templates.filter((x) => x.id !== t.id) })}
                className="flex h-10 w-10 items-center justify-center text-muted"
              >
                <X size={18} />
              </button>
            </div>
          ))}
        </Section>

        <Section title="Categories">
          <div className="flex flex-wrap gap-2 px-4 py-3">
            {categories.map((c) => (
              <span key={c.id} className="inline-flex h-9 items-center gap-1 rounded-full bg-surface px-3 text-[14px]">
                {c.emoji} {c.name}
              </span>
            ))}
          </div>
          <form
            className="flex gap-2 px-4 py-3"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!newCat.name.trim()) return;
              await db.categories.add({
                id: uid(),
                name: newCat.name.trim(),
                emoji: newCat.emoji.trim() || "•",
                color: PERSON_COLORS[categories.length % PERSON_COLORS.length],
                kind: "expense",
                sortOrder: 50 + categories.length,
              });
              setNewCat({ name: "", emoji: "" });
            }}
          >
            <input value={newCat.emoji} onChange={(e) => setNewCat({ ...newCat, emoji: e.target.value })} placeholder="🙂" className="h-11 w-14 rounded-xl bg-surface text-center" aria-label="Emoji" />
            <input value={newCat.name} onChange={(e) => setNewCat({ ...newCat, name: e.target.value })} placeholder="New category" className="h-11 min-w-0 flex-1 rounded-xl bg-surface px-3" />
            <Button size="sm" variant="primary" type="submit">
              Add
            </Button>
          </form>
        </Section>

        <Section title="App lock">
          {settings.pinHash ? (
            <>
              <div className="flex min-h-14 items-center gap-3 px-4">
                <span className="flex-1 text-[15px]">Lock after</span>
                <select value={settings.lockAfterMin} onChange={(e) => updateSettings({ lockAfterMin: Number(e.target.value) })} className="h-10 rounded-xl bg-surface px-3" aria-label="Lock after">
                  <option value={0}>Immediately</option>
                  <option value={1}>1 minute</option>
                  <option value={5}>5 minutes</option>
                  <option value={15}>15 minutes</option>
                </select>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await clearPin();
                  toast("App lock is off");
                }}
                className="flex min-h-14 w-full items-center gap-3 px-4 text-left text-[15px] text-neg"
              >
                <Lock size={18} /> Turn off PIN
              </button>
            </>
          ) : pinMode ? (
            <div className="space-y-2 px-4 py-3">
              <input type="password" inputMode="numeric" autoComplete="new-password" maxLength={6} value={pin1} onChange={(e) => setPin1(e.target.value.replace(/\D/g, ""))} placeholder="New PIN, 4 to 6 digits" className={fieldClass} />
              <input type="password" inputMode="numeric" autoComplete="new-password" maxLength={6} value={pin2} onChange={(e) => setPin2(e.target.value.replace(/\D/g, ""))} placeholder="Repeat PIN" className={fieldClass} />
              {pin2.length >= 4 && pin1 !== pin2 && <p className="px-1 text-[13px] text-neg">PINs do not match</p>}
              <Button variant="primary" block disabled={!isValidPin(pin1) || pin1 !== pin2} onClick={savePin}>
                Turn on
              </Button>
            </div>
          ) : (
            <button type="button" onClick={() => setPinMode(true)} className="flex min-h-14 w-full items-center gap-3 px-4 text-left text-[15px]">
              <Lock size={18} className="text-muted" /> Set a PIN
            </button>
          )}
          <p className="px-4 py-3 text-[13px] text-muted">The PIN is stored as a salted hash on this phone. Face ID is not available to web apps.</p>
        </Section>

        <Section title="Backup">
          <LinkRow icon={<Download size={18} />} label="Export everything" detail={`last: ${lastBackup}`} onClick={doExport} />
          <LinkRow icon={<Upload size={18} />} label="Import a backup" onClick={() => fileRef.current?.click()} />
          {importing && (
            <div className="space-y-2 px-4 py-3">
              <p className="text-[14px] text-muted">
                Backup from {shortDate(toISO(new Date(importing.exportedAt)))}. Merge keeps what is on this phone and adds the backup. Replace makes this phone match the backup exactly.
              </p>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  onClick={async () => {
                    const n = await importBackup(importing, "merge");
                    setImporting(null);
                    toast(`Merged ${n} records`);
                  }}
                >
                  Merge
                </Button>
                <Button
                  variant="danger"
                  onClick={async () => {
                    const n = await importBackup(importing, "replace");
                    setImporting(null);
                    toast(`Restored ${n} records`);
                  }}
                >
                  Replace
                </Button>
              </div>
            </div>
          )}
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              try {
                setImporting(await readBackup(file));
              } catch {
                toast("That file is not a Pocket Ledger backup");
              }
            }}
          />
          <p className="px-4 py-3 text-[13px] text-muted">
            Everything lives only on this phone. Save a backup to Files or AirDrop it now and then.
            {settings.lastBackupAt ? ` Last one was ${daysBetween(toISO(new Date(settings.lastBackupAt)), todayISO())} days ago.` : ""}
          </p>
        </Section>

        <Section title="Danger zone">
          {erase === 0 ? (
            <button type="button" onClick={() => setErase(1)} className="flex min-h-14 w-full items-center gap-3 px-4 text-left text-[15px] text-neg">
              <Trash2 size={18} /> Erase all data
            </button>
          ) : (
            <div className="space-y-2 px-4 py-3">
              <p className="text-[14px]">This deletes every expense, person, receipt and QR on this phone. It cannot be undone. Type ERASE to confirm.</p>
              <input value={eraseText} onChange={(e) => setEraseText(e.target.value)} autoCapitalize="characters" className={fieldClass} />
              <div className="grid grid-cols-2 gap-2">
                <Button onClick={() => setErase(0)}>Cancel</Button>
                <Button
                  variant="danger"
                  disabled={eraseText.trim().toUpperCase() !== "ERASE"}
                  onClick={async () => {
                    await wipeEverything();
                    window.location.replace("/");
                  }}
                >
                  Erase forever
                </Button>
              </div>
            </div>
          )}
        </Section>
        <p className="pt-6 text-center text-[12px] text-faint">Pocket Ledger · works offline · no accounts, no tracking</p>
      </div>
    </Sheet>
  );
}
