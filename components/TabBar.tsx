"use client";

import { AnimatePresence, motion } from "motion/react";
import { ChartPie, House, Plus, Users, Wallet } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { useData } from "@/lib/data";
import { categoryUsage } from "@/lib/suggest";
import { openOverlay, setTab, ui, type Tab } from "@/lib/ui";
import { cx, spring } from "./ui";

const TABS: { id: Tab; label: string; icon: typeof House }[] = [
  { id: "home", label: "Home", icon: House },
  { id: "insights", label: "Insights", icon: ChartPie },
  { id: "people", label: "People", icon: Users },
  { id: "wallet", label: "Wallet", icon: Wallet },
];

export function TabBar() {
  const tab = ui.use((s) => s.tab);
  const { expenses, categories } = useData();
  const [radial, setRadial] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const longPressed = useRef(false);

  const top3 = useMemo(
    () => categoryUsage(expenses, categories.filter((c) => c.kind === "expense")).slice(0, 3),
    [expenses, categories],
  );

  const start = () => {
    longPressed.current = false;
    timer.current = setTimeout(() => {
      longPressed.current = true;
      setRadial(true);
    }, 420);
  };

  const end = () => {
    clearTimeout(timer.current);
    if (!longPressed.current) openOverlay({ kind: "add" });
  };

  const tabButton = (t: (typeof TABS)[number]) => {
    const Icon = t.icon;
    const active = tab === t.id;
    return (
      <button key={t.id} type="button" onClick={() => setTab(t.id)} className="relative flex h-14 flex-1 flex-col items-center justify-center gap-0.5" aria-current={active ? "page" : undefined}>
        <Icon size={22} strokeWidth={active ? 2.2 : 1.8} className={active ? "text-fg" : "text-faint"} />
        <span className={cx("text-[11px]", active ? "font-medium text-fg" : "text-faint")}>{t.label}</span>
      </button>
    );
  };

  return (
    <>
      <AnimatePresence>
        {radial && (
          <motion.div className="fixed inset-0 z-[60]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setRadial(false)}>
            <div className="absolute inset-0 bg-[var(--scrim)]" />
            <div className="absolute inset-x-0 flex justify-center" style={{ bottom: "calc(env(safe-area-inset-bottom) + 60px)" }}>
              <div className="relative h-0 w-0">
                {top3.map((c, i) => {
                  const angle = (-150 + i * 60) * (Math.PI / 180);
                  const r = 112;
                  return (
                    <motion.button
                      key={c.id}
                      type="button"
                      initial={{ x: 0, y: 0, scale: 0.4, opacity: 0 }}
                      animate={{ x: Math.cos(angle) * r, y: Math.sin(angle) * r, scale: 1, opacity: 1 }}
                      exit={{ x: 0, y: 0, scale: 0.4, opacity: 0 }}
                      transition={{ ...spring, delay: i * 0.03 }}
                      onClick={(e) => {
                        e.stopPropagation();
                        setRadial(false);
                        openOverlay({ kind: "add", preset: { categoryId: c.id, quick: true } });
                      }}
                      className="absolute -left-9 -top-9 flex h-[72px] w-[72px] flex-col items-center justify-center rounded-full bg-surface shadow-soft hairline"
                    >
                      <span className="text-2xl">{c.emoji}</span>
                      <span className="text-[11px] text-muted">{c.name}</span>
                    </motion.button>
                  );
                })}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <nav className="relative z-[61] shrink-0 border-t border-line bg-bg/90 backdrop-blur-xl" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
        <div className="flex items-center px-2">
          {TABS.slice(0, 2).map(tabButton)}
          <div className="flex w-20 justify-center">
            <motion.button
              type="button"
              aria-label="Add expense, hold for quick categories"
              whileTap={{ scale: 0.9 }}
              transition={spring}
              onPointerDown={start}
              onPointerUp={end}
              onPointerLeave={() => clearTimeout(timer.current)}
              onContextMenu={(e) => e.preventDefault()}
              className="-mt-5 flex h-14 w-14 items-center justify-center rounded-full bg-accent text-accent-fg shadow-soft"
            >
              <motion.span animate={{ rotate: radial ? 45 : 0 }} transition={spring} className="flex">
                <Plus size={28} strokeWidth={2.2} />
              </motion.span>
            </motion.button>
          </div>
          {TABS.slice(2).map(tabButton)}
        </div>
      </nav>
    </>
  );
}
