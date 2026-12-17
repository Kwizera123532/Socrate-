import type { Request, Response, NextFunction } from 'express';

export interface RateLimitOptions {
  keyPrefix: string;
  windowMs: number;
  maxRequests: number;
  message?: string;
}

interface RateBucket {
  count: number;
  resetAt: number;
}

const rateBuckets = new Map<string, RateBucket>();
let rateCleanupStarted = false;

function ensureRateBucketCleanup() {
  if (rateCleanupStarted) return;
  rateCleanupStarted = true;
  const timer = setInterval(() => {
    const now = Date.now();
    for (const [key, bucket] of rateBuckets.entries()) {
      if (bucket.resetAt <= now) {
        rateBuckets.delete(key);
      }
    }
  }, 60_000);
  if (typeof timer.unref === 'function') {
    timer.unref();
  }
}

export function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim().slice(0, 64);
  }
  return (req.ip || req.socket?.remoteAddress || 'unknown').slice(0, 64);
}

export function createRateLimiter(options: RateLimitOptions) {
  ensureRateBucketCleanup();
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = getClientIp(req);
    const key = `${options.keyPrefix}:${ip}`;
    const now = Date.now();
    const existing = rateBuckets.get(key);

    if (!existing || existing.resetAt <= now) {
      rateBuckets.set(key, { count: 1, resetAt: now + options.windowMs });
      res.setHeader('X-RateLimit-Limit', String(options.maxRequests));
      res.setHeader('X-RateLimit-Remaining', String(Math.max(0, options.maxRequests - 1)));
      next();
      return;
    }

    existing.count += 1;
    const remaining = Math.max(0, options.maxRequests - existing.count);
    res.setHeader('X-RateLimit-Limit', String(options.maxRequests));
    res.setHeader('X-RateLimit-Remaining', String(remaining));

    if (existing.count > options.maxRequests) {
      const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({
        error:
          options.message ||
          `Too many requests. Please wait ${retryAfterSec} seconds and try again.`,
      });
      return;
    }

    next();
  };
}

export function securityHeadersMiddleware(req: Request, res: Response, next: NextFunction) {
  const isProd = process.env.NODE_ENV === 'production';
  const rawForwardedProto = req.headers['x-forwarded-proto'];
  const forwardedProto =
    typeof rawForwardedProto === 'string'
      ? rawForwardedProto.split(',')[0].trim().toLowerCase()
      : '';
  const host = (req.headers.host || '').trim();
  const isLocalHost =
    host.startsWith('localhost') || host.startsWith('127.0.0.1') || host.startsWith('[::1]');
  const isHttpsRequest = req.secure || forwardedProto === 'https';

  if (isProd && !isLocalHost && forwardedProto === 'http' && req.path !== '/api/health') {
    if (req.method === 'GET' || req.method === 'HEAD') {
      res.redirect(301, `https://${host}${req.originalUrl}`);
      return;
    }
    res.status(426).json({ error: 'HTTPS is required in production.' });
    return;
  }

  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-DNS-Prefetch-Control', 'off');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');

  if (isProd && isHttpsRequest) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }

  if (req.headers.authorization) {
    res.setHeader('Cache-Control', 'no-store');
  }

  // Strict CORS handling: never wildcard on authenticated/admin API routes
  const origin = req.headers.origin;
  if (origin) {
    const allowedOrigins = new Set<string>();
    if (host) {
      allowedOrigins.add(`https://${host}`);
      if (!isProd || isLocalHost) {
        allowedOrigins.add(`http://${host}`);
      }
    }
    const appUrl = (process.env.APP_URL || '').trim();
    if (appUrl) {
      try {
        allowedOrigins.add(new URL(appUrl).origin);
      } catch {
        // Ignore malformed APP_URL
      }
    }
    const extra = (process.env.ALLOWED_ORIGINS || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    for (const item of extra) {
      allowedOrigins.add(item);
    }

    if (allowedOrigins.has(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    } else if (req.path.startsWith('/api/') && req.method === 'OPTIONS') {
      res.status(403).json({ error: 'CORS origin not allowed.' });
      return;
    }
  }

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  next();
}

export function cleanText(val: unknown, maxLen = 500): string {
  if (typeof val !== 'string') return '';
  // Strip unsafe ASCII control characters (preserve newlines/tabs for long text)
  return val.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

export function cleanTextArray(val: unknown, maxItems = 15, maxLen = 80): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .map((item) => cleanText(item, maxLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

export function isValidHttpUrl(val: string): boolean {
  if (!val) return false;
  try {
    const parsed = new URL(val);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isExpiringSignedStorageUrl(val: string): boolean {
  if (!val) return false;
  return (
    val.includes('/storage/v1/object/sign/') ||
    (/[?&](token|X-Amz-Signature|X-Amz-Expires)=/i.test(val) && val.includes('supabase'))
  );
}

export function isValidMediaUrl(val: string): boolean {
  if (!val) return true;
  // Reject expiring signed URLs for permanent media references
  if (isExpiringSignedStorageUrl(val)) return false;
  // Allow internal uploaded/asset paths (blocking // protocol-relative)
  if (
    (val.startsWith('/api/uploads/') ||
      val.startsWith('/assets/') ||
      val.startsWith('/src/assets/')) &&
    !val.startsWith('//') &&
    !val.includes('..')
  ) {
    return true;
  }
  return isValidHttpUrl(val);
}

export function isValidLinkUrl(val: string): boolean {
  if (!val) return true;
  if (val.startsWith('/') && !val.startsWith('//')) {
    return true;
  }
  return isValidHttpUrl(val);
}

export function makeSlug(input: string, fallback = 'post'): string {
  const base = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return base || fallback;
}
