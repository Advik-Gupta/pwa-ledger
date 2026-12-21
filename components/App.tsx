"use client";

import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { useEffect } from "react";
import { useData } from "@/lib/data";
import { applyTheme } from "@/lib/theme";
import { account } from "@/lib/account";
import { boot } from "@/lib/boot";
import { handleOpen } from "@/lib/open";
import { DataProvider } from "@/lib/data";
import { openOverlay, setTab, ui, type Tab } from "@/lib/ui";
import { LockScreen } from "./LockScreen";
import { Overlays } from "./Overlays";
import { TabBar } from "./TabBar";
import { Toaster } from "./Toaster";
import { HomeTab } from "./HomeTab";
import { InsightsTab } from "./InsightsTab";
import { PeopleTab } from "./PeopleTab";
import { WalletTab } from "./WalletTab";

const SCREENS: Record<Tab, () => React.JSX.Element> = {
  home: HomeTab,
  insights: InsightsTab,
  people: PeopleTab,
  wallet: WalletTab,
};

function useVisualViewport() {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const root = document.documentElement;
    const update = () => {
      root.style.setProperty("--vvh", `${vv.height}px`);
      root.style.setProperty("--vvt", `${vv.offsetTop}px`);
    };
    update();
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    return () => {
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
    };
  }, []);
}

function useLaunchAction() {
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const action = params.get("action");
    const open = params.get("open");
    const add = params.get("add");
    const auth = params.get("auth");
    if (!action && !open && !add && !auth && !params.has("local")) return;
    window.history.replaceState(null, "", "/");
    if (open) void handleOpen(open);
    if (auth === "signup" || auth === "login") {
      localStorage.setItem("auth-seen", "1");
      if (!account.get().user) openOverlay({ kind: "account", mode: auth });
    }
    if (add) {
      setTab("people");
      openOverlay(account.get().user ? { kind: "friends", query: add } : { kind: "account", mode: "signup" });
    }
    if (action === "add") openOverlay({ kind: "add" });
    if (action === "scan") openOverlay({ kind: "scan" });
    if (action === "wallet") {
      setTab("wallet");
      openOverlay({ kind: "walletShow", index: 0 });
    }
  }, []);
}

function useThemeSync() {
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const update = () => applyTheme();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
}

function useAutoLock(enabled: boolean, afterMin: number) {
  useEffect(() => {
    if (!enabled) return;
    let hiddenAt = 0;
    const onChange = () => {
      if (document.visibilityState === "hidden") hiddenAt = Date.now();
      else if (hiddenAt && Date.now() - hiddenAt >= afterMin * 60000) ui.set({ unlocked: false });
    };
    document.addEventListener("visibilitychange", onChange);
    return () => document.removeEventListener("visibilitychange", onChange);
  }, [enabled, afterMin]);
}

function Gate() {
  const { settings } = useData();
  const unlocked = ui.use((s) => s.unlocked);
  const locked = Boolean(settings.pinHash) && !unlocked;
  useAutoLock(Boolean(settings.pinHash), settings.lockAfterMin);
  return (
    <>
      <Shell />
      <AnimatePresence>{locked && <LockScreen key="lock" />}</AnimatePresence>
    </>
  );
}

const launchedWithParams = typeof window !== "undefined" && window.location.search.length > 1;

function useFirstRun() {
  const { expenses, people } = useData();
  const empty = expenses.length === 0 && people.length === 0;
  useEffect(() => {
    if (account.get().user || localStorage.getItem("auth-seen") || !empty) return;
    if (launchedWithParams) return;
    localStorage.setItem("auth-seen", "1");
    openOverlay({ kind: "account", mode: "signup", firstRun: true });
  }, [empty]);
}

function Shell() {
  const tab = ui.use((s) => s.tab);
  const Screen = SCREENS[tab];
  useLaunchAction();
  useFirstRun();
  return (
    <>
      <div className="relative min-h-0 flex-1">
        <AnimatePresence initial={false}>
          <motion.main
            key={tab}
            className="scroll-y absolute inset-0 pb-6"
            style={{ paddingTop: "env(safe-area-inset-top)" }}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
          >
            <Screen />
          </motion.main>
        </AnimatePresence>
      </div>
      <TabBar />
      <Overlays />
      <Toaster />
    </>
  );
}

function BootFrame() {
  return (
    <>
      <div className="flex-1" />
      <div className="h-14 shrink-0 border-t border-line" style={{ boxSizing: "content-box", paddingBottom: "env(safe-area-inset-bottom)" }} />
    </>
  );
}

export function App() {
  useVisualViewport();
  useThemeSync();
  useEffect(() => {
    localStorage.setItem("visited", "1");
    boot();
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <div className="fixed inset-0 flex justify-center bg-bg">
        <div className="relative flex h-full w-full max-w-[430px] flex-col">
          <DataProvider fallback={<BootFrame />}>
            <Gate />
          </DataProvider>
        </div>
      </div>
    </MotionConfig>
  );
}
