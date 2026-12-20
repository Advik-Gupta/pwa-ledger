"use client";

import { Users } from "lucide-react";
import { Empty, ScreenHeader } from "./ui";

export function PeopleTab() {
  return (
    <div>
      <ScreenHeader title="People" />
      <Empty icon={<Users size={24} />} title="No one here yet" text="Split a bill with someone and they show up here." />
    </div>
  );
}
