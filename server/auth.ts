import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Request, Response, NextFunction } from 'express';

export type SessionRole = 'creator' | 'artist' | 'admin' | 'social';

export interface SessionPayload {
  sub: string;
  role: SessionRole;
  email: string;
  name: string;
  ver?: number;
  iat?: number;
  exp: number;
}

export interface AuthenticatedRequest extends Request {
  auth?: SessionPayload;
}

type SessionValidator = (payload: SessionPayload) => Promise<boolean>;

let registeredValidator: SessionValidator | null = null;
let cachedSessionSecret: string | null = null;

export function registerSessionValidator(validator: SessionValidator): void {
  registeredValidator = validator;
}

function getSessionSecret(): string {
  if (cachedSessionSecret) return cachedSessionSecret;

  const envSecret = (process.env.SESSION_SECRET || '').trim();
  if (envSecret.length >= 16) {
    cachedSessionSecret = envSecret;
    return cachedSessionSecret;
  }

  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (serviceRoleKey) {
    cachedSessionSecret = crypto
      .createHmac('sha256', serviceRoleKey)
      .update('vybz-network-session-signing-key-v1')
      .digest('hex');
    return cachedSessionSecret;
  }

  // Persist a local 256-bit dev secret inside gitignored data/ so dev restarts don't invalidate tokens unnecessarily
  try {
    const dataDir = path.resolve(process.cwd(), 'data');
    const secretFile = path.join(dataDir, '.session-secret');
    if (fs.existsSync(secretFile)) {
      const stored = fs.readFileSync(secretFile, 'utf8').trim();
      if (stored.length >= 32) {
        cachedSessionSecret = stored;
        return cachedSessionSecret;
      }
    }
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    const generated = crypto.randomBytes(48).toString('hex');
    fs.writeFileSync(secretFile, generated, { encoding: 'utf8', mode: 0o600 });
    cachedSessionSecret = generated;
    return cachedSessionSecret;
  } catch {
    cachedSessionSecret = crypto.randomBytes(48).toString('hex');
    return cachedSessionSecret;
  }
}

export function getSessionSecretDiagnostics(): {
  envConfigured: boolean;
  strongLength: boolean;
  source: 'env' | 'derived_supabase' | 'local_file';
} {
  const envSecret = (process.env.SESSION_SECRET || '').trim();
  if (envSecret.length >= 16) {
    return {
      envConfigured: true,
      strongLength: envSecret.length >= 32,
      source: 'env',
    };
  }
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (serviceRoleKey) {
    return {
      envConfigured: false,
      strongLength: true,
      source: 'derived_supabase',
    };
  }
  return {
    envConfigured: false,
    strongLength: true,
    source: 'local_file',
  };
}

export function hashPassword(password: string): { hash: string; salt: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash: derived, salt };
}

export function verifyPassword(password: string, storedHash: string, storedSalt: string): boolean {
  if (!password || !storedHash || !storedSalt) return false;
  try {
    const derived = crypto.scryptSync(password, storedSalt, 64);
    const storedBuf = Buffer.from(storedHash, 'hex');
    if (derived.length !== storedBuf.length) return false;
    return crypto.timingSafeEqual(derived, storedBuf);
  } catch {
    return false;
  }
}

export function timingSafeCompareStrings(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const digestB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

const ADMIN_SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12h
const USER_SESSION_TTL_MS = 1000 * 60 * 60 * 24; // 24h

export function createSessionToken(payload: Omit<SessionPayload, 'exp' | 'iat'>): string {
  const now = Date.now();
  const ttlMs = payload.role === 'admin' ? ADMIN_SESSION_TTL_MS : USER_SESSION_TTL_MS;
  const fullPayload: SessionPayload = {
    ...payload,
    iat: now,
    exp: now + ttlMs,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (
      !parsed ||
      typeof parsed.sub !== 'string' ||
      !parsed.sub ||
      (parsed.role !== 'admin' &&
        parsed.role !== 'creator' &&
        parsed.role !== 'artist' &&
        parsed.role !== 'social') ||
      typeof parsed.exp !== 'number' ||
      !Number.isFinite(parsed.exp) ||
      parsed.exp <= Date.now()
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function requireAuth(allowedRoles?: SessionRole[]) {
  return async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const token = authHeader.slice(7).trim();
    const payload = verifySessionToken(token);
    if (!payload) {
      res.status(401).json({ error: 'Invalid or expired session token.' });
      return;
    }
    if (allowedRoles && !allowedRoles.includes(payload.role)) {
      res.status(403).json({ error: 'Insufficient permissions for this action.' });
      return;
    }
    if (registeredValidator) {
      try {
        const stillValid = await registeredValidator(payload);
        if (!stillValid) {
          res.status(401).json({ error: 'Session is no longer valid. Please sign in again.' });
          return;
        }
      } catch {
        res.status(503).json({ error: 'Could not verify session state.' });
        return;
      }
    }
    req.auth = payload;
    next();
  };
}
