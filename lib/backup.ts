import { ALL_TABLES, db, defaultSettings, updateSettings } from "./db";
import { todayISO } from "./dates";
import type { Settings } from "./types";

type Row = Record<string, unknown>;
type Backup = { app: "pocket-ledger"; version: 1; exportedAt: number; tables: Record<string, Row[]> };

async function blobToDataUrl(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return `data:${blob.type || "application/octet-stream"};base64,${btoa(binary)}`;
}

async function dataUrlToBlob(url: string): Promise<Blob> {
  const [head, body] = url.split(",");
  const mime = head.match(/data:([^;]+)/)?.[1] ?? "application/octet-stream";
  const bytes = Uint8Array.from(atob(body), (c) => c.charCodeAt(0));
  return new Blob([bytes], { type: mime });
}

async function encode(row: Row): Promise<Row> {
  const out: Row = {};
  for (const [k, v] of Object.entries(row)) out[k] = v instanceof Blob ? { __blob: await blobToDataUrl(v) } : v;
  return out;
}

async function decode(row: Row): Promise<Row> {
  const out: Row = {};
  for (const [k, v] of Object.entries(row)) {
    const blob = v && typeof v === "object" && "__blob" in v ? (v as { __blob: unknown }).__blob : undefined;
    out[k] = typeof blob === "string" ? await dataUrlToBlob(blob) : v;
  }
  return out;
}

export async function exportBackup(): Promise<{ blob: Blob; filename: string }> {
  await updateSettings({ lastBackupAt: Date.now() });
  const tables: Record<string, Row[]> = {};
  for (const name of ALL_TABLES) {
    const rows = (await db.table(name).toArray()) as Row[];
    tables[name] = await Promise.all(rows.map(encode));
  }
  const backup: Backup = { app: "pocket-ledger", version: 1, exportedAt: Date.now(), tables };
  return { blob: new Blob([JSON.stringify(backup)], { type: "application/json" }), filename: `pocket-ledger-${todayISO()}.json` };
}

export async function readBackup(file: Blob): Promise<Backup> {
  const parsed = JSON.parse(await file.text()) as Partial<Backup>;
  if (parsed.app !== "pocket-ledger" || !parsed.tables || typeof parsed.tables !== "object") throw new Error("This is not a Pocket Ledger backup");
  return parsed as Backup;
}

export async function importBackup(backup: Backup, mode: "merge" | "replace"): Promise<number> {
  const decoded: Record<string, Row[]> = {};
  for (const name of ALL_TABLES) decoded[name] = await Promise.all((backup.tables[name] ?? []).map(decode));
  let count = 0;
  await db.transaction("rw", ALL_TABLES.map((n) => db.table(n)), async () => {
    for (const name of ALL_TABLES) {
      const table = db.table(name);
      const rows = decoded[name];
      if (mode === "replace") await table.clear();
      if (name === "settings") {
        const incoming = rows[0] as Settings | undefined;
        if (mode === "replace") await table.put(incoming ?? defaultSettings());
        else if (!(await table.get("app")) && incoming) await table.put(incoming);
        continue;
      }
      await table.bulkPut(rows);
      count += rows.length;
    }
  });
  return count;
}

export async function wipeEverything(): Promise<void> {
  await db.delete();
  localStorage.clear();
}
