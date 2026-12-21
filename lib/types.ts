export const ME = "me";

export type SplitType = "none" | "equal" | "exact" | "percent" | "shares" | "itemized";

export type Split = { personId: string; sharePaise: number };

export type Item = {
  id: string;
  name: string;
  qty: number;
  pricePaise: number;
  weights: Record<string, number>;
  flagged?: boolean;
};

export type Expense = {
  id: string;
  amountPaise: number;
  title: string;
  categoryId: string;
  date: string;
  note: string;
  paidBy: string;
  splitType: SplitType;
  splits: Split[];
  splitInput?: Record<string, number>;
  groupId?: string;
  receiptImageId?: string;
  items?: Item[];
  chargesEqual?: boolean;
  recurringId?: string;
  addedBy?: string;
  createdAt: number;
  updatedAt: number;
};

export type SettlementKind = "settle" | "loan";

export type Settlement = {
  id: string;
  fromId: string;
  toId: string;
  amountPaise: number;
  date: string;
  note: string;
  groupId?: string;
  kind: SettlementKind;
  createdAt: number;
};

export type Person = {
  id: string;
  name: string;
  color: string;
  upiId?: string;
  phone?: string;
  userId?: string;
  username?: string;
  ref?: string;
  guest?: boolean;
  createdAt: number;
  archived: boolean;
};

export type GroupKind = "trip" | "home" | "other";

export type Group = {
  id: string;
  name: string;
  emoji: string;
  memberIds: string[];
  kind?: GroupKind;
  separate?: boolean;
  simplify?: boolean;
  startDate?: string;
  endDate?: string;
  createdAt: number;
  archived: boolean;
};

export type CategoryKind = "expense" | "income";

export type Category = {
  id: string;
  name: string;
  emoji: string;
  color: string;
  kind: CategoryKind;
  sortOrder: number;
};

export type PaymentId = {
  id: string;
  label: string;
  upiId: string;
  bankLabel: string;
  qrImageBlob?: Blob;
  isDefault: boolean;
  shared?: boolean;
  sortOrder: number;
};

export type Budget = {
  id: string;
  categoryId: string;
  monthlyLimitPaise: number;
};

export type ExpenseTemplate = Omit<Expense, "id" | "date" | "createdAt" | "updatedAt" | "recurringId" | "receiptImageId">;

export type RecurringInterval = "weekly" | "monthly";

export type Recurring = {
  id: string;
  template: ExpenseTemplate;
  interval: RecurringInterval;
  nextDueDate: string;
  anchorDay: number;
};

export type CategoryTotal = { categoryId: string; paise: number };

export type MonthSnapshot = {
  periodStart: string;
  periodEnd: string;
  spentPaise: number;
  incomePaise: number;
  previousSpentPaise: number;
  count: number;
  categories: CategoryTotal[];
  topTitles: { title: string; paise: number; count: number }[];
  topItems: { name: string; paise: number }[];
  daily: number[];
  biggest: { title: string; paise: number; date: string } | null;
  busiestDay: { date: string; paise: number } | null;
  budgets: { categoryId: string; limitPaise: number; spentPaise: number }[];
  paidForOthersPaise: number;
  netOwedStartPaise: number;
  netOwedEndPaise: number;
  settledPaise: number;
};

export type MonthArchive = {
  id: string;
  closedAt: number;
  seen: boolean;
  snapshot: MonthSnapshot;
};

export type ImageRecord = {
  id: string;
  blob: Blob;
  createdAt: number;
};

export type QuickTemplate = {
  id: string;
  title: string;
  amountPaise: number;
  categoryId: string;
};

export type Settings = {
  id: "app";
  monthStartDay: number;
  pinHash?: string;
  pinSalt?: string;
  pinLength?: number;
  lockAfterMin: number;
  lastBackupAt?: number;
  lastCategoryId?: string;
  lastSplitType?: SplitType;
  defaultCategoryId?: string;
  myName?: string;
  templates: QuickTemplate[];
  hintDismissed?: boolean;
  activeTripId?: string;
  installedAt: number;
};
