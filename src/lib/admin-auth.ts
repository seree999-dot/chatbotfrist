import { cookies } from "next/headers";
import { getCloudflareContext } from "@opennextjs/cloudflare";

const COOKIE_NAME = "it_admin_session";
const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours
const PASSWORD_HASH_KEY = "config:admin_password_hash";
const SESSION_SECRET_KEY = "config:session_secret";
const PBKDF2_ITERATIONS = 100_000;

const encoder = new TextEncoder();

interface KVNamespaceLike {
  get(key: string): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
}

async function getKvBinding(): Promise<KVNamespaceLike | null> {
  try {
    const { env } = await getCloudflareContext({ async: true });
    const record = env as Record<string, unknown> | undefined;
    const binding = record?.KNOWLEDGE_KV;
    if (
      binding &&
      typeof binding === "object" &&
      "get" in binding &&
      "put" in binding
    ) {
      return binding as KVNamespaceLike;
    }
    return null;
  } catch {
    return null;
  }
}

function getEnvAdminPassword(): string {
  return process.env.ADMIN_PASSWORD?.trim() || "";
}

function toHex(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function fromHex(hex: string): Uint8Array {
  const clean = hex.trim();
  const bytes = new Uint8Array(Math.floor(clean.length / 2));
  for (let i = 0; i < bytes.length; i += 1) {
    bytes[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

function timingSafeEqualString(a: string, b: string): boolean {
  const aBytes = encoder.encode(a);
  const bBytes = encoder.encode(b);
  const maxLen = Math.max(aBytes.length, bBytes.length);
  let diff = aBytes.length ^ bBytes.length;
  for (let i = 0; i < maxLen; i += 1) {
    diff |= (aBytes[i] ?? 0) ^ (bBytes[i] ?? 0);
  }
  return diff === 0;
}

async function hashPassword(password: string, saltBytes: Uint8Array): Promise<string> {
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const saltCopy = new Uint8Array(saltBytes.byteLength);
  saltCopy.set(saltBytes);
  const derived = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      salt: saltCopy,
      iterations: PBKDF2_ITERATIONS,
    },
    keyMaterial,
    256
  );
  return toHex(derived);
}

async function getStoredPasswordHash(): Promise<string | null> {
  const kv = await getKvBinding();
  if (!kv) return null;
  return kv.get(PASSWORD_HASH_KEY);
}

async function getSigningSecret(): Promise<string | null> {
  const explicit = process.env.ADMIN_SESSION_SECRET?.trim();
  if (explicit) return explicit;

  const envPassword = getEnvAdminPassword();
  if (envPassword) return `it-kb-session:${envPassword}`;

  const kv = await getKvBinding();
  if (!kv) return null;

  const existing = await kv.get(SESSION_SECRET_KEY);
  if (existing) return existing;

  const randomBytes = crypto.getRandomValues(new Uint8Array(32));
  const generated = toHex(randomBytes);
  await kv.put(SESSION_SECRET_KEY, generated);
  return generated;
}

export async function getAdminAuthStatus(): Promise<{
  configured: boolean;
  needsSetup: boolean;
  kvConfigured: boolean;
}> {
  const kv = await getKvBinding();
  const kvConfigured = kv !== null;

  if (getEnvAdminPassword().length > 0) {
    return { configured: true, needsSetup: false, kvConfigured };
  }

  if (!kv) {
    return { configured: false, needsSetup: false, kvConfigured: false };
  }

  const storedHash = await kv.get(PASSWORD_HASH_KEY);
  if (storedHash) {
    return { configured: true, needsSetup: false, kvConfigured: true };
  }

  return { configured: false, needsSetup: true, kvConfigured: true };
}

export async function setupInitialAdminPassword(password: string): Promise<void> {
  if (getEnvAdminPassword().length > 0) {
    throw new Error("ระบบมีการตั้งค่า ADMIN_PASSWORD บนเซิร์ฟเวอร์แล้ว");
  }

  const kv = await getKvBinding();
  if (!kv) {
    throw new Error("ยังไม่ได้เชื่อมต่อ Cloudflare KV binding ชื่อ KNOWLEDGE_KV");
  }

  const existing = await kv.get(PASSWORD_HASH_KEY);
  if (existing) {
    throw new Error("รหัสผ่านผู้ดูแลระบบถูกตั้งค่าไว้แล้ว ไม่สามารถตั้งซ้ำได้");
  }

  const clean = password.trim();
  if (clean.length < 6) {
    throw new Error("รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร");
  }

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await hashPassword(clean, salt);
  await kv.put(PASSWORD_HASH_KEY, `${toHex(salt)}:${hash}`);

  // Ensure a persistent random session signing secret exists.
  const existingSecret = await kv.get(SESSION_SECRET_KEY);
  if (!existingSecret) {
    const secretBytes = crypto.getRandomValues(new Uint8Array(32));
    await kv.put(SESSION_SECRET_KEY, toHex(secretBytes));
  }
}

async function signValue(value: string): Promise<string | null> {
  const secret = await getSigningSecret();
  if (!secret) return null;
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(value));
  return toHex(sig);
}

export async function verifyAdminPassword(input: string): Promise<boolean> {
  const clean = input.trim();
  if (!clean) return false;

  const envPassword = getEnvAdminPassword();
  if (envPassword) {
    return timingSafeEqualString(clean, envPassword);
  }

  const stored = await getStoredPasswordHash();
  if (!stored) return false;

  const parts = stored.split(":");
  if (parts.length !== 2) return false;
  const [saltHex, expectedHash] = parts;
  if (!saltHex || !expectedHash) return false;

  const computedHash = await hashPassword(clean, fromHex(saltHex));
  return timingSafeEqualString(computedHash, expectedHash);
}

export async function createSessionToken(): Promise<{
  token: string;
  maxAgeSeconds: number;
}> {
  const expiresAt = Date.now() + SESSION_TTL_MS;
  const payload = `${expiresAt}`;
  const sig = await signValue(payload);
  if (!sig) {
    throw new Error("ไม่สามารถสร้าง Session Secret ได้");
  }
  return {
    token: `${payload}.${sig}`,
    maxAgeSeconds: Math.floor(SESSION_TTL_MS / 1000),
  };
}

export async function verifySessionToken(token: string | undefined): Promise<boolean> {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [expiresStr, sig] = parts;
  if (!expiresStr || !sig) return false;

  const expiresAt = Number(expiresStr);
  if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) return false;

  const expectedSig = await signValue(expiresStr);
  if (!expectedSig) return false;
  return timingSafeEqualString(sig, expectedSig);
}

export async function isAdminAuthenticated(): Promise<boolean> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(COOKIE_NAME)?.value;
    return verifySessionToken(token);
  } catch {
    return false;
  }
}

export function getSessionCookieConfig(token: string, maxAgeSeconds: number) {
  return {
    name: COOKIE_NAME,
    value: token,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: maxAgeSeconds,
  };
}

export function getClearSessionCookieConfig() {
  return {
    name: COOKIE_NAME,
    value: "",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: 0,
  };
}
