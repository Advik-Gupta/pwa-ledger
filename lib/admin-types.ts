export type AdminCollection = { name: string; count: number; size: number; storage: number; indexes: number; avg: number };

export type AdminUser = {
  userId: string;
  name: string;
  username: string;
  phone?: string;
  email?: string;
  age?: number;
  color: string;
  createdAt: number;
  lastSeenAt?: number;
  docs: number;
  friends: number;
  push: boolean;
  admin: boolean;
};

export type AdminDay = { day: string; signups: number; active: number; syncs: number; pushes: number };

export type AdminReport = {
  generatedAt: number;
  users: { total: number; new1: number; new7: number; new30: number; withEmail: number; withAge: number; active1: number; active7: number; active30: number; liveSessions: number };
  series: AdminDay[];
  usage: { syncs7: number; pushes7: number; reminders7: number; logins7: number; contactImports30: number; activity7: number; pushUsers: number; pushSubs: number };
  content: {
    kinds: { kind: string; live: number; deleted: number }[];
    expenses: number;
    sharedExpenses: number;
    trackedPaise: number;
    trips: number;
    friendships: number;
    pendingRequests: number;
  };
  ages: { bucket: string; n: number }[];
  storage: {
    dataSize: number;
    storageSize: number;
    indexSize: number;
    totalSize: number;
    objects: number;
    limitBytes: number;
    collections: AdminCollection[];
  };
  list: AdminUser[];
  server: { node: string; region: string; database: string; pushReady: boolean; cronReady: boolean };
};
