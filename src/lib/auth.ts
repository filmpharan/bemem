import crypto from "crypto";
import { cookies } from "next/headers";
import { parseAvatarConfig, type AvatarConfig } from "@/lib/fan-pass";
import { prisma } from "@/lib/prisma";

const SESSION_COOKIE_NAME = "bemem_session";
const ADMIN_COOKIE_NAME = "bemem_admin";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 14; // 14 days
const ADMIN_MAX_AGE_SECONDS = 60 * 60 * 12; // 12 hours

const FALLBACK_AUTH_SECRET = "bemem-local-dev-secret-change-in-prod";

export interface SafeUser {
  id: string;
  username: string;
  displayName: string;
  role: string;
  bio: string;
  avatarColor: string;
  avatarConfig: AvatarConfig;
  createdAt: string;
}

function getAuthSecret(): string {
  return process.env.AUTH_SECRET?.trim() || FALLBACK_AUTH_SECRET;
}

export function getAdminPasscode(): string {
  return process.env.ADMIN_PASSCODE?.trim() || "websound2026";
}

/**
 * Hashes a plaintext password using Node's built-in crypto.scryptSync with a random 16-byte salt.
 */
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

/**
 * Verifies a plaintext password against a stored `salt:hash` string using timingSafeEqual.
 */
export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;

  try {
    const keyBuf = Buffer.from(keyHex, "hex");
    const derivedBuf = crypto.scryptSync(password, salt, 64);
    if (keyBuf.length !== derivedBuf.length) return false;
    return crypto.timingSafeEqual(keyBuf, derivedBuf);
  } catch {
    return false;
  }
}

function signPayload(payload: Record<string, unknown>): string {
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sig = crypto
    .createHmac("sha256", getAuthSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

function verifySignedToken<T extends { exp?: number }>(
  token: string | undefined
): T | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac("sha256", getAuthSecret())
    .update(encoded)
    .digest("base64url");

  try {
    const sigBuf = Buffer.from(sig, "utf8");
    const expectedBuf = Buffer.from(expectedSig, "utf8");
    if (sigBuf.length !== expectedBuf.length) return null;
    if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as T;

    if (typeof parsed.exp === "number" && Date.now() > parsed.exp) {
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}

export async function setSessionCookie(userId: string): Promise<void> {
  const cookieStore = await cookies();
  const token = signPayload({
    userId,
    exp: Date.now() + SESSION_MAX_AGE_SECONDS * 1000,
  });

  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function setAdminCookie(): Promise<void> {
  const cookieStore = await cookies();
  const token = signPayload({
    unlocked: true,
    exp: Date.now() + ADMIN_MAX_AGE_SECONDS * 1000,
  });

  cookieStore.set(ADMIN_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: ADMIN_MAX_AGE_SECONDS,
  });
}

export async function clearAdminCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(ADMIN_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function getCurrentUser(): Promise<SafeUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const payload = verifySignedToken<{ userId?: string; exp?: number }>(token);
  if (!payload?.userId) return null;

  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    select: {
      id: true,
      username: true,
      displayName: true,
      role: true,
      bio: true,
      avatarColor: true,
      avatarConfig: true,
      createdAt: true,
    },
  });

  if (!user) return null;

  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    role: user.role,
    bio: user.bio,
    avatarColor: user.avatarColor,
    avatarConfig: parseAvatarConfig(user.avatarConfig, user.avatarColor),
    createdAt: user.createdAt.toISOString(),
  };
}

export async function isAdminAuthorized(): Promise<boolean> {
  const cookieStore = await cookies();
  const adminToken = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  const adminPayload = verifySignedToken<{ unlocked?: boolean; exp?: number }>(
    adminToken
  );

  if (adminPayload?.unlocked === true) {
    return true;
  }

  const user = await getCurrentUser();
  return user?.role === "ADMIN";
}
