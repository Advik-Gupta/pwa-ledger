import type { Metadata } from "next";
import { Landing } from "@/components/Landing";

export const metadata: Metadata = {
  title: "Pocket Ledger · Split trips, track spending, settle in fewer payments",
  description: "A free money app for you and your friends. Split expenses, scan bills, keep trips separate, track your own budget and settle up in the fewest payments. Works offline.",
  openGraph: {
    title: "Pocket Ledger",
    description: "Split trips, track spending and settle in fewer payments. Free, no ads, works offline.",
    images: [{ url: "/icons/icon-512.png", width: 512, height: 512 }],
  },
};

export default function WelcomePage() {
  return <Landing />;
}
