import type { Metadata } from "next";
import { AdminDashboard } from "@/components/AdminDashboard";

export const metadata: Metadata = { title: "Admin · Pocket Ledger", robots: { index: false, follow: false } };

export default function AdminPage() {
  return (
    <div className="fixed inset-0 overflow-y-auto bg-bg">
      <AdminDashboard />
    </div>
  );
}
