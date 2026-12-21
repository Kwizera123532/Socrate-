import { createClient, SupabaseClient } from '@supabase/supabase-js';

export const SUPABASE_MEDIA_BUCKET = 'vybz-media';

let cachedAdminClient: SupabaseClient | null = null;
let bucketVerified = false;

export type SupabaseHealthReason =
  | 'ready'
  | 'not_configured'
  | 'invalid_url'
  | 'schema_missing'
  | 'auth_error'
  | 'network_error';

export interface SupabaseProbeResult {
  configured: boolean;
  schemaReady: boolean;
  reason: SupabaseHealthReason;
}

let cachedProbe: { result: SupabaseProbeResult; checkedAt: number } | null = null;

function isValidSupabaseUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function getSupabaseConfigStatus() {
  const url = (process.env.SUPABASE_URL || '').trim();
  const anonKey = (process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY || '').trim();
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const urlValid = Boolean(url) && isValidSupabaseUrl(url);
  const isPublishableMisconfig = serviceRoleKey.startsWith('sb_publishable_');

  return {
    configured: Boolean(urlValid && serviceRoleKey && !isPublishableMisconfig),
    hasUrl: Boolean(url),
    urlValid,
    hasAnonKey: Boolean(anonKey),
    hasServiceRoleKey: Boolean(serviceRoleKey),
    isPublishableMisconfig,
    bucket: SUPABASE_MEDIA_BUCKET,
  };
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseConfigStatus().configured;
}

export function getSupabaseAdminClient(): SupabaseClient | null {
  const status = getSupabaseConfigStatus();
  const url = (process.env.SUPABASE_URL || '').trim();
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url || !serviceRoleKey || !isValidSupabaseUrl(url) || status.isPublishableMisconfig) {
    return null;
  }
  if (!cachedAdminClient) {
    cachedAdminClient = createClient(url, serviceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
  }
  return cachedAdminClient;
}

export async function probeSupabaseStatus(force = false): Promise<SupabaseProbeResult> {
  const status = getSupabaseConfigStatus();
  if (!status.hasUrl || !status.hasServiceRoleKey) {
    return { configured: false, schemaReady: false, reason: 'not_configured' };
  }
  if (!status.urlValid) {
    return { configured: false, schemaReady: false, reason: 'invalid_url' };
  }
  if (status.isPublishableMisconfig) {
    console.warn(
      '[Supabase] SUPABASE_SERVICE_ROLE_KEY uses a publishable key (sb_publishable_...) instead of the secret/service_role key. Falling back to local storage.',
    );
    return { configured: true, schemaReady: false, reason: 'auth_error' };
  }

  const now = Date.now();
  if (!force && cachedProbe) {
    const ttl = cachedProbe.result.schemaReady ? 60_000 : 15_000;
    if (now - cachedProbe.checkedAt < ttl) {
      return cachedProbe.result;
    }
  }

  const client = getSupabaseAdminClient();
  if (!client) {
    return { configured: false, schemaReady: false, reason: 'invalid_url' };
  }

  try {
    const [settingsRes, privateRes] = await Promise.all([
      client.from('site_settings').select('key').limit(1),
      client.from('creator_accounts').select('id').limit(1),
    ]);
    const error = settingsRes.error || privateRes.error;
    if (!error) {
      const ready: SupabaseProbeResult = { configured: true, schemaReady: true, reason: 'ready' };
      cachedProbe = { result: ready, checkedAt: now };
      return ready;
    }

    const msg = `${error.code || ''} ${error.message || ''}`.toLowerCase();
    let reason: SupabaseHealthReason = 'network_error';
    if (
      msg.includes('pgrst205') ||
      msg.includes('42p01') ||
      msg.includes('does not exist') ||
      msg.includes('schema cache') ||
      msg.includes('could not find the table')
    ) {
      reason = 'schema_missing';
    } else if (
      msg.includes('invalid api key') ||
      msg.includes('jwt') ||
      msg.includes('unauthorized') ||
      msg.includes('permission denied')
    ) {
      reason = 'auth_error';
    }

    console.warn(`[Supabase] Fallback to local storage (${reason}${error.code ? `: ${error.code}` : ''})`);
    const failed: SupabaseProbeResult = { configured: true, schemaReady: false, reason };
    cachedProbe = { result: failed, checkedAt: now };
    return failed;
  } catch {
    console.warn('[Supabase] Fallback to local storage (network_error)');
    const netFail: SupabaseProbeResult = { configured: true, schemaReady: false, reason: 'network_error' };
    cachedProbe = { result: netFail, checkedAt: now };
    return netFail;
  }
}

export async function ensureSupabaseMediaBucket(client: SupabaseClient): Promise<void> {
  if (bucketVerified) return;
  const { data: buckets, error } = await client.storage.listBuckets();
  if (error) {
    throw new Error(`Supabase Storage unavailable: ${error.message}`);
  }
  const exists = (buckets || []).some((b) => b.id === SUPABASE_MEDIA_BUCKET || b.name === SUPABASE_MEDIA_BUCKET);
  if (!exists) {
    const { error: createErr } = await client.storage.createBucket(SUPABASE_MEDIA_BUCKET, {
      public: true,
      fileSizeLimit: 52428800,
      allowedMimeTypes: [
        'image/jpeg',
        'image/png',
        'image/webp',
        'image/gif',
        'video/mp4',
        'video/webm',
        'video/quicktime',
      ],
    });
    if (createErr && !createErr.message.toLowerCase().includes('already exists')) {
      throw new Error(`Could not initialize Supabase bucket "${SUPABASE_MEDIA_BUCKET}": ${createErr.message}`);
    }
  }
  bucketVerified = true;
}

export async function withRetry<T>(
  operation: () => Promise<T>,
  attempts = 3,
  baseDelayMs = 250,
): Promise<T> {
  let lastError: unknown;
  for (let i = 0; i < attempts; i += 1) {
    try {
      return await operation();
    } catch (err) {
      lastError = err;
      if (i < attempts - 1) {
        await new Promise((resolve) => setTimeout(resolve, baseDelayMs * (i + 1)));
      }
    }
  }
  throw lastError;
}
