"use client";

import { useEffect } from "react";
import { boot } from "@/lib/boot";

export default function Page() {
  useEffect(() => {
    boot();
  }, []);
  return <main className="mx-auto flex h-dvh max-w-[430px] items-center justify-center text-2xl font-semibold">Pocket Ledger</main>;
}
