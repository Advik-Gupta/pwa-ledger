"use client";

import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { useEffect } from "react";
import { boot } from "@/lib/boot";
import { DataProvider } from "@/lib/data";
import { openOverlay, setTab, ui, type Tab } from "@/lib/ui";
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
    const action = new URLSearchParams(window.location.search).get("action");
    if (!action) return;
    window.history.replaceState(null, "", "/");
    if (action === "add") openOverlay({ kind: "add" });
    if (action === "scan") openOverlay({ kind: "scan" });
    if (action === "wallet") {
      setTab("wallet");
      openOverlay({ kind: "walletShow", index: 0 });
    }
  }, []);
}

function Shell() {
  const tab = ui.use((s) => s.tab);
  const Screen = SCREENS[tab];
  useLaunchAction();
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
  useEffect(() => {
    boot();
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <div className="fixed inset-0 flex justify-center bg-bg">
        <div className="relative flex h-full w-full max-w-[430px] flex-col">
          <DataProvider fallback={<BootFrame />}>
            <Shell />
          </DataProvider>
        </div>
      </div>
    </MotionConfig>
  );
}
