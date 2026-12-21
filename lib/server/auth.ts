import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { after } from "next/server";
import { DEFAULT_PREFS, type Me, type PublicUser } from "../sync-types";
import { HttpError } from "./http";
import type { UserDoc } from "./models";
import { collections } from "./mongo";
import { isAdmin, markSeen } from "./usage";

const COOKIE = "pl_session";
const SESSION_DAYS = 365;

function scryptAsync(password: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password.normalize("NFKC"), salt, 64, { N: 16384, r: 8, p: 1 }, (error, key) => (error ? reject(error) : resolve(key)));
  });
}

export async function hashPassword(password: string): Promise<{ passHash: string; passSalt: string }> {
  const passSalt = randomBytes(16).toString("hex");
  const key = await scryptAsync(password, passSalt);
  return { passHash: key.toString("hex"), passSalt };
}

export async function checkPassword(password: string, user: UserDoc): Promise<boolean> {
  const key = await scryptAsync(password, user.passSalt);
  const expected = Buffer.from(user.passHash, "hex");
  return expected.length === key.length && timingSafeEqual(expected, key);
}

function tokenId(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function startSession(userId: string): Promise<void> {
  const token = randomBytes(32).toString("base64url");
  const { sessions } = await collections();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400000);
  await sessions.insertOne({ _id: tokenId(token), userId, createdAt: Date.now(), expiresAt });
  const store = await cookies();
  store.set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function endSession(): Promise<void> {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  if (token) {
    const { sessions } = await collections();
    await sessions.deleteOne({ _id: tokenId(token) });
  }
  store.delete(COOKIE);
}

export async function currentUser(): Promise<UserDoc | null> {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  if (!token) return null;
  const { sessions, users } = await collections();
  const session = await sessions.findOne({ _id: tokenId(token) });
  if (!session || session.expiresAt.getTime() < Date.now()) return null;
  return users.findOne({ _id: session.userId });
}

export async function requireUser(): Promise<UserDoc> {
  const user = await currentUser();
  if (!user) throw new HttpError(401, "Please sign in again");
  after(() => markSeen(user).catch(() => undefined));
  return user;
}

export function publicUser(user: UserDoc): PublicUser {
  return { userId: user._id, username: user.username, name: user.name, color: user.color };
}

export function meOf(user: UserDoc): Me {
  return {
    ...publicUser(user),
    prefs: { ...DEFAULT_PREFS, ...user.prefs },
    payIds: user.payIds ?? [],
    phone: user.phone,
    email: user.email,
    age: user.age,
    findable: user.findable !== false,
    admin: isAdmin(user),
  };
}
