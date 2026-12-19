import crypto from "node:crypto";
import type { AdminRole } from "./types";

const DEVICE_COOKIE_PREFIX = "atelier_device_";
export const ADMIN_COOKIE_NAME = "atelier_admin_session";

const DEFAULT_DEV_SECRET = "atelier-invite-local-dev-secret-change-in-production";

function getSessionSecret(): string {
  return process.env.ADMIN_SESSION_SECRET?.trim() || DEFAULT_DEV_SECRET;
}

export function getDeviceCookieName(inviteToken: string): string {
  const safe = inviteToken.replace(/[^a-zA-Z0-9_-]/g, "");
  return `${DEVICE_COOKIE_PREFIX}${safe}`;
}

export function generateDeviceToken(): string {
  return crypto.randomBytes(24).toString("hex");
}

export function generateInviteToken(prefix = "tamu"): string {
  const cleanPrefix = prefix
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .slice(0, 10) || "tamu";
  const rand = crypto.randomBytes(4).toString("hex");
  return `${cleanPrefix}-${rand}`.slice(0, 32);
}

/**
 * Generates a short human-readable manual check-in code derived from the token
 * for backup reception desk verification when camera permissions are blocked.
 */
export function getManualCheckinCode(inviteToken: string): string {
  return crypto
    .createHash("sha256")
    .update(`manual:${inviteToken}`)
    .digest("hex")
    .slice(0, 6)
    .toUpperCase();
}

/**
 * Lightweight deterministic device fingerprint combining HttpOnly device token
 * and normalized user-agent family.
 */
export function hashDeviceToken(rawToken: string, userAgent?: string | null): string {
  const uaBucket = (userAgent || "unknown").slice(0, 120).trim();
  return crypto
    .createHash("sha256")
    .update(`${rawToken}:${uaBucket}`)
    .digest("hex");
}

/**
 * Constant-time string comparison for device hashes and secrets.
 */
export function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function getExpectedAdminPin(role: AdminRole): string {
  if (role === "HOST") {
    return process.env.ADMIN_ACCESS_PIN?.trim() || "123456";
  }
  return process.env.COMMITTEE_ACCESS_PIN?.trim() || "654321";
}

export function isUsingDefaultPins(): boolean {
  return !process.env.ADMIN_ACCESS_PIN?.trim() && !process.env.COMMITTEE_ACCESS_PIN?.trim();
}

export interface AdminSessionPayload {
  role: AdminRole;
  name: string;
  exp: number;
}

export function createAdminSession(role: AdminRole): string {
  const payload: AdminSessionPayload = {
    role,
    name: role === "HOST" ? "Mempelai (Host)" : "Panitia Meja Tamu",
    exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24, // 24 hours
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifyAdminSession(cookieValue?: string | null): AdminSessionPayload | null {
  if (!cookieValue) return null;
  const parts = cookieValue.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(encoded)
    .digest("base64url");
  if (!safeEqual(sig, expectedSig)) return null;
  try {
    const payload = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as AdminSessionPayload;
    if (!payload.role || (payload.role !== "HOST" && payload.role !== "COMMITTEE")) {
      return null;
    }
    if (typeof payload.exp !== "number" || payload.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

// Lightweight sliding-window in-memory rate limiter for RSVP and check-in endpoints
const rateBuckets = new Map<string, number[]>();

export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const cutoff = now - windowMs;
  const hits = (rateBuckets.get(key) ?? []).filter((ts) => ts > cutoff);

  if (hits.length >= limit) {
    const oldest = hits[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    rateBuckets.set(key, hits);
    return { allowed: false, retryAfterSec };
  }

  hits.push(now);
  rateBuckets.set(key, hits);

  // Prevent unbounded growth on long-running servers
  if (rateBuckets.size > 5000) {
    for (const [bucketKey, timestamps] of rateBuckets.entries()) {
      if (timestamps.every((ts) => ts <= cutoff)) {
        rateBuckets.delete(bucketKey);
      }
    }
  }

  return { allowed: true, retryAfterSec: 0 };
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  return request.headers.get("x-real-ip")?.trim() || "local";
}
