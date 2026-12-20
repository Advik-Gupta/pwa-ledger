"use client";

import { Wallet } from "lucide-react";
import { Empty, ScreenHeader } from "./ui";

export function WalletTab() {
  return (
    <div>
      <ScreenHeader title="Wallet" />
      <Empty icon={<Wallet size={24} />} title="No payment IDs" text="Add your UPI IDs and QR codes to show or share them fast." />
    </div>
  );
}
