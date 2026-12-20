"use client";

import { ChartPie } from "lucide-react";
import { Empty, ScreenHeader } from "./ui";

export function InsightsTab() {
  return (
    <div>
      <ScreenHeader title="Insights" />
      <Empty icon={<ChartPie size={24} />} title="No insights yet" text="Charts appear once you add a few expenses." />
    </div>
  );
}
