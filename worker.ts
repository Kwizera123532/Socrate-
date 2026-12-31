import { randomBytes, scryptSync } from 'node:crypto';
import { GoogleGenAI } from '@google/genai/web';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import {
  AdminCredentialRecord,
  AdminSectionPost,
  AffiliationState,
  ArtistAccountRecord,
  ArtistSubmissionRecord,
  CategoryRecord,
  ChatAccessMode,
  ChatUnlockStatus,
  CommunityState,
  CreatorAccountRecord,
  CreatorPostRecord,
  DatabaseSchema,
  DEFAULT_SERVER_SITE_CONFIG,
  HomepageBannerRecord,
  MediaAssetRecord,
  mergeSiteConfig,
  PasswordResetRecord,
  PayoutRecord,
  PostPublishStatus,
  PublicCreatorProfile,
  ReviewStatus,
  SectionTarget,
  SiteContentConfig,
  SlideVerificationStatus,
  WithdrawalMethod,
  WithdrawalPaymentDetails,
  WithdrawalRequestRecord,
  WithdrawalStatus,
} from './server/dbTypes';
import {
  cleanText,
  cleanTextArray,
  isValidHttpUrl,
  isValidLinkUrl,
  isValidMediaUrl,
  makeSlug,
} from './server/security';
import { fetchVideoLinkMetrics } from './server/linkMetrics';
import { SupabaseRepo } from './server/supabaseRepo';
import {
  buildAffiliationDashboard,
  buildCommunityUserDetail,
  buildCommunityUsersList,
  clearThreadFromCommunity,
  createAffWithdrawalRecord,
  createChatUnlockRequestRecord,
  DEFAULT_CHAT_PAYMENT_INSTRUCTIONS,
  deleteMessageFromCommunity,
  EMPTY_AFFILIATION_STATE,
  EMPTY_COMMUNITY_STATE,
  enrichArtistProfile,
  enrichCreatorProfile,
  findCommunityUserAccount,
  findReferrerByCode,
  generateSixDigitCode,
  getChatPairAccess,
  getDirectMessageThreads,
  hashPasswordResetCode,
  normalizeAffiliationState,
  normalizeCommunityState,
  normalizeHandle,
  normalizePasswordResets,
  sendPasswordResetEmailViaResend,
  SETTING_KEY_AFFILIATION,
  SETTING_KEY_COMMUNITY,
  SETTING_KEY_PASSWORD_RESETS,
  validateWithdrawalPaymentDetails,
} from './server/communityAffiliation';
import {
  buildPublicSoundCampaigns,
  buildPublicWinnersList,
  buildTop20Leaderboard,
  EMPTY_SOUND_HUB_STATE,
  enrichCreatorPostWithSoundMeta,
  normalizeSoundHubState,
  SETTING_KEY_SOUND_HUB,
} from './server/soundCampaigns';
import type {
  PackageChatOverrideMode,
  PackageOrderRecord,
  PackageOrderStatus,
  PackagePaymentMethod,
  PackagePlanRecord,
  PackagesState,
  PackageTierId,
  PostQualityRating,
  SoundCampaignRecord,
  SoundCampaignStatus,
  SoundHubState,
  WinnerPostRecord,
} from './server/dbTypes';
import {
  CURRENT_PACKAGES_SCHEMA_VERSION,
  DEFAULT_PACKAGES_STATE,
  isValidPackagePaymentMethod,
  isValidPackageTierId,
  isValidPaidPackageTierId,
  normalizePackagePaymentMethods,
  normalizePackagePlans,
  normalizePackagesState,
  resolveUserPackageSummary,
  SETTING_KEY_PACKAGES,
  validatePackagePaymentDetails,
} from './server/packages';
import { EMPTY_SOCIAL_STATE, SETTING_KEY_SOCIAL, SocialState } from './server/social';
import { handleSocialApiRequest } from './server/socialApi';

interface FetcherLike {
  fetch(request: Request): Promise<Response>;
}

export interface Env {
  ASSETS: FetcherLike;
  SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  SUPABASE_MEDIA_BUCKET?: string;
  ADMIN_PASSCODE?: string;
  SESSION_SECRET?: string;
  APP_URL?: string;
  ALLOWED_ORIGINS?: string;
  GEMINI_API_KEY?: string;
  YOUTUBE_API_KEY?: string;
  RESEND_API_KEY?: string;
  EMAIL_FROM?: string;
}

type SessionRole = 'creator' | 'artist' | 'admin' | 'social';

interface SessionPayload {
  sub: string;
  role: SessionRole;
  email: string;
  name: string;
  ver?: number;
  iat?: number;
  exp: number;
}

type MediaKind = 'image' | 'video';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_VIDEO_BYTES = 50 * 1024 * 1024; // 50 MB
const ADMIN_SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12h
const USER_SESSION_TTL_MS = 1000 * 60 * 60 * 24; // 24h

const VALID_SECTIONS = new Set<SectionTarget>([
  'home',
  'artists',
  'creator-network',
  'featured-creators',
  'industry-partners',
  'sponsorship',
  'support-african-creators',
  'about',
  'contact',
]);

const ALLOWED_MIME_SPECS: Record<string, { mediaType: MediaKind; ext: string }> = {
  'image/jpeg': { mediaType: 'image', ext: 'jpg' },
  'image/jpg': { mediaType: 'image', ext: 'jpg' },
  'image/pjpeg': { mediaType: 'image', ext: 'jpg' },
  'image/png': { mediaType: 'image', ext: 'png' },
  'image/webp': { mediaType: 'image', ext: 'webp' },
  'image/gif': { mediaType: 'image', ext: 'gif' },
  'video/mp4': { mediaType: 'video', ext: 'mp4' },
  'video/webm': { mediaType: 'video', ext: 'webm' },
  'video/quicktime': { mediaType: 'video', ext: 'mov' },
};

// -------------------- CRYPTO & AUTH --------------------

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function fromHex(hex: string): Uint8Array<ArrayBuffer> {
  const arr = new Uint8Array(new ArrayBuffer(Math.floor(hex.length / 2)));
  for (let i = 0; i < arr.length; i++) {
    arr[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return arr;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str: string): Uint8Array<ArrayBuffer> {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function timingSafeCompareStrings(a: string, b: string): Promise<boolean> {
  const enc = new TextEncoder();
  const [digA, digB] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(a)),
    crypto.subtle.digest('SHA-256', enc.encode(b)),
  ]);
  return constantTimeEqual(toHex(new Uint8Array(digA)), toHex(new Uint8Array(digB)));
}

function hashPasswordScrypt(password: string): { hash: string; salt: string } {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(password, salt, 64).toString('hex');
  return { hash: derived, salt };
}

async function verifyPassword(
  password: string,
  storedHash: string,
  storedSalt: string,
): Promise<boolean> {
  if (!password || !storedHash || !storedSalt) return false;
  try {
    // 64-byte scrypt hash (128 hex chars) shared with Node Express backend
    if (storedHash.length === 128) {
      const derived = scryptSync(password, storedSalt, 64).toString('hex');
      return constantTimeEqual(derived, storedHash);
    }
    // Legacy 256-bit PBKDF2-SHA256 fallback (64 hex chars)
    const saltBytes = fromHex(storedSalt);
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(password),
      'PBKDF2',
      false,
      ['deriveBits'],
    );
    const bits = await crypto.subtle.deriveBits(
      { name: 'PBKDF2', salt: saltBytes, iterations: 100000, hash: 'SHA-256' },
      keyMaterial,
      256,
    );
    return constantTimeEqual(toHex(new Uint8Array(bits)), storedHash);
  } catch {
    return false;
  }
}

function getConfiguredSessionSecret(env: Env): string | null {
  const secret = (env.SESSION_SECRET || '').trim();
  return secret.length >= 16 ? secret : null;
}

async function signSessionToken(
  payload: Omit<SessionPayload, 'exp' | 'iat'>,
  env: Env,
): Promise<string> {
  const secret = getConfiguredSessionSecret(env);
  if (!secret) {
    throw new Error('SESSION_SECRET is not configured on the Worker.');
  }
  const now = Date.now();
  const ttlMs = payload.role === 'admin' ? ADMIN_SESSION_TTL_MS : USER_SESSION_TTL_MS;
  const fullPayload: SessionPayload = {
    ...payload,
    iat: now,
    exp: now + ttlMs,
  };
  const encoded = toBase64Url(new TextEncoder().encode(JSON.stringify(fullPayload)));
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(encoded));
  return `${encoded}.${toBase64Url(new Uint8Array(sig))}`;
}

async function verifySessionToken(token: string, env: Env): Promise<SessionPayload | null> {
  const secret = getConfiguredSessionSecret(env);
  if (!secret) return null;

  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const expectedSig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(encoded));
  const expectedStr = toBase64Url(new Uint8Array(expectedSig));
  if (!constantTimeEqual(sig, expectedStr)) return null;

  try {
    const parsed = JSON.parse(new TextDecoder().decode(fromBase64Url(encoded))) as SessionPayload;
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

// -------------------- CONCIERGE AI (WEB/WORKERD SDK) --------------------

const WORKER_SUPPORT_HANDOFF_TOKEN = '[[SUPPORT_HANDOFF]]';
const WORKER_EXPLICIT_SUPPORT_INTENT_REGEX =
  /\b(customer\s*support|customer\s*care|human\s*support|live\s*support|support\s*agent|live\s*agent|human\s*agent|talk\s*to\s*(?:a\s*)?(?:person|human|support|someone|agent)|speak\s*(?:to|with)\s*(?:a\s*)?(?:person|human|support|someone|agent|management)|chat\s*with\s*(?:customer\s*)?support|contact\s*support|whatsapp\s*support|whatsapp\s*number|niongee\s*na\s*support|kuongea\s*na\s*support|kuchat\s*na\s*support|customer\s*supports|huduma\s*kwa\s*wateja|mtoa\s*huduma)\b/i;

const WORKER_TEAM_CONCIERGE_INSTRUCTION = `You are the official 24/7 Team Concierge for VYBZ NETWORK ("WE MAKE MUSIC TRAVEL.") — a premier Pan-African Creator Economy, Music Distribution Amplification, and Brand Sponsorship Platform.

Identity Policy (CRITICAL):
- Always refer to yourself naturally as the "VYBZ NETWORK Team" or "our team". NEVER use the name "DOBE" or "Dobenjo" under any circumstances.

Communication Standard (Executive / High-Level Tone):
- Communicate with refined authority, clarity, and international creative-industry polish — comparable to a senior A&R and creator-operations director.
- Write cleanly structured, articulate, and intelligent responses tailored to the user's exact language (English, Swahili, French, Luganda, etc.). Use fluent, elevated standard vocabulary (never sloppy slang or generic robotic filler).
- Keep answers concise, decisive, and effortless to scan (short well-crafted paragraphs or crisp bullet points where helpful).
- Be strictly factual about VYBZ NETWORK operations:
  • Creators: Register via the Creator Portal (/creator-network), maintain a verified profile, submit campaign links, undergo review, track live views and USD earnings in real time once approved, and receive scheduled payouts on the 26th of every month.
  • Artists: Create an Artist account (/artists), submit music or campaign links directly for review (15 minutes to 24 hours). Status remains Pending during review and begins live view counting immediately upon Admin approval.
  • Music Industry Partners & Sponsors: Labels, distributors, publishers, event organizers, and brand sponsors collaborate through Industry Partners (/industry-partners) and Sponsorship (/sponsorship).
- Never fabricate live campaign statistics, user numbers, or guaranteed payouts.

Strict Confidentiality & Support Escalation Policy (CRITICAL):
- Under NO circumstances mention WhatsApp, phone numbers, or external contact numbers during ordinary conversations.
- ONLY when the customer explicitly asks to speak, chat, or connect with Customer Support, Customer Care, a human agent, live support, or management:
  1. Write a poised, executive handoff confirmation in the customer's language explaining that direct Customer Support access has now been unlocked right below your message.
  2. End your response with the exact token ${WORKER_SUPPORT_HANDOFF_TOKEN} on its own line.`;

async function askDobeAssistantWorker(
  apiKey: string | undefined,
  messages: Array<{ role: 'user' | 'assistant'; text: string }>,
): Promise<{ reply: string; showSupport: boolean }> {
  const cleanKey = (apiKey || '').trim();
  if (!cleanKey) {
    throw new Error(
      'VYBZ Team chat service is temporarily offline because GEMINI_API_KEY is not configured.',
    );
  }

  const trimmedHistory = messages
    .filter((m) => m && typeof m.text === 'string' && m.text.trim().length > 0)
    .slice(-12);
  if (trimmedHistory.length === 0) {
    throw new Error('Please enter a message for our team.');
  }

  const latestUserMessage = [...trimmedHistory].reverse().find((m) => m.role === 'user')?.text || '';
  const userRequestedSupport = WORKER_EXPLICIT_SUPPORT_INTENT_REGEX.test(latestUserMessage);

  const formattedInput =
    trimmedHistory.length === 1
      ? trimmedHistory[0].text.trim()
      : trimmedHistory
          .map((m) => `${m.role === 'assistant' ? 'VYBZ Team' : 'Client'}: ${m.text.trim()}`)
          .join('\n\n') + '\n\nVYBZ Team:';

  const ai = new GoogleGenAI({
    apiKey: cleanKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  let interaction;
  try {
    interaction = await ai.interactions.create({
      model: 'gemini-3.5-flash-lite',
      input: formattedInput,
      system_instruction: WORKER_TEAM_CONCIERGE_INSTRUCTION,
      store: false,
    });
  } catch (primaryErr) {
    const msg = primaryErr instanceof Error ? primaryErr.message : String(primaryErr);
    if (/\b(503|429|UNAVAILABLE|RESOURCE_EXHAUSTED|high demand)\b/i.test(msg)) {
      interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: formattedInput,
        system_instruction: WORKER_TEAM_CONCIERGE_INSTRUCTION,
        generation_config: { thinking_level: 'low' },
        store: false,
      });
    } else {
      throw primaryErr;
    }
  }

  const rawReply = interaction.output_text?.trim();
  if (!rawReply) {
    throw new Error(
      'Our team concierge could not compose a response right now. Please try again in a moment.',
    );
  }

  const modelTriggeredHandoff = rawReply.includes(WORKER_SUPPORT_HANDOFF_TOKEN);
  const showSupport = userRequestedSupport || modelTriggeredHandoff;

  let cleanedReply = rawReply
    .replaceAll(WORKER_SUPPORT_HANDOFF_TOKEN, '')
    .replace(/\bDOBE\b/g, 'VYBZ Team')
    .replace(/\bDobenjo\b/gi, 'our Support Team')
    .trim();

  if (!showSupport) {
    cleanedReply = cleanedReply
      .replace(/\+?256\s*761\s*374\s*126/g, '')
      .replace(/\bWhatsApp\s*Support\b/gi, 'Customer Support')
      .trim();
  }

  return { reply: cleanedReply, showSupport };
}

// -------------------- SUPABASE CLIENT & DIAGNOSTICS --------------------

function isValidSupabaseUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function getMediaBucketName(env: Env): string {
  return (env.SUPABASE_MEDIA_BUCKET || 'vybz-media').trim() || 'vybz-media';
}

function normalizeServiceRoleKey(rawKey: string): string {
  const trimmed = rawKey.trim();
  if (!trimmed) return '';
  if (/\s/.test(trimmed)) {
    const collapsed = trimmed.replace(/\s+/g, '');
    if (
      /^eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(collapsed) ||
      /^sb_secret_[A-Za-z0-9_-]+$/.test(collapsed)
    ) {
      return collapsed;
    }
  }
  return trimmed;
}

function inspectServiceRoleKeyFormat(rawKey: string):
  | 'missing'
  | 'quoted'
  | 'contains_whitespace'
  | 'contains_non_ascii'
  | 'wrong_publishable_key'
  | 'jwt'
  | 'sb_secret'
  | 'unknown_format' {
  const trimmed = normalizeServiceRoleKey(rawKey);
  if (!trimmed) return 'missing';
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return 'quoted';
  }
  if (/\s/.test(trimmed)) return 'contains_whitespace';
  if (!/^[\x21-\x7E]+$/.test(trimmed)) return 'contains_non_ascii';
  if (trimmed.startsWith('sb_publishable_')) return 'wrong_publishable_key';
  if (trimmed.startsWith('sb_secret_')) return 'sb_secret';
  if (/^eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(trimmed)) return 'jwt';
  return 'unknown_format';
}

function createWorkerSupabaseClient(env: Env): SupabaseClient | null {
  const url = (env.SUPABASE_URL || '').trim();
  const serviceRoleKey = normalizeServiceRoleKey(env.SUPABASE_SERVICE_ROLE_KEY || '');
  const keyFormat = inspectServiceRoleKeyFormat(env.SUPABASE_SERVICE_ROLE_KEY || '');
  if (
    !url ||
    !serviceRoleKey ||
    !isValidSupabaseUrl(url) ||
    keyFormat === 'quoted' ||
    keyFormat === 'contains_whitespace' ||
    keyFormat === 'contains_non_ascii' ||
    keyFormat === 'wrong_publishable_key'
  ) {
    return null;
  }
  return createClient(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

async function probeSupabaseHealth(env: Env): Promise<{
  ok: boolean;
  database: 'connected' | 'unconfigured' | 'error';
  schemaReady: boolean;
  storageReady: boolean;
  storageBucket: string;
  diagnosticReason: string;
  diagnosticDetail?: string;
  keyFormat?: string;
  supabaseHostValid?: boolean;
}> {
  const url = (env.SUPABASE_URL || '').trim();
  const key = normalizeServiceRoleKey(env.SUPABASE_SERVICE_ROLE_KEY || '');
  const bucket = getMediaBucketName(env);
  const sessionSecret = getConfiguredSessionSecret(env);
  const keyFormat = inspectServiceRoleKeyFormat(env.SUPABASE_SERVICE_ROLE_KEY || '');

  if (!url || !key) {
    return {
      ok: false,
      database: 'unconfigured',
      schemaReady: false,
      storageReady: false,
      storageBucket: bucket,
      diagnosticReason: 'missing_supabase_credentials',
      keyFormat,
    };
  }
  if (!isValidSupabaseUrl(url)) {
    return {
      ok: false,
      database: 'unconfigured',
      schemaReady: false,
      storageReady: false,
      storageBucket: bucket,
      diagnosticReason: 'invalid_supabase_url',
      keyFormat,
      supabaseHostValid: false,
    };
  }

  const parsedUrl = new URL(url);
  const supabaseHostValid =
    (parsedUrl.hostname.endsWith('.supabase.co') || parsedUrl.hostname.endsWith('.supabase.in')) &&
    (parsedUrl.pathname === '/' || parsedUrl.pathname === '');

  if (
    keyFormat === 'quoted' ||
    keyFormat === 'contains_whitespace' ||
    keyFormat === 'contains_non_ascii' ||
    keyFormat === 'wrong_publishable_key'
  ) {
    return {
      ok: false,
      database: 'error',
      schemaReady: false,
      storageReady: false,
      storageBucket: bucket,
      diagnosticReason:
        keyFormat === 'wrong_publishable_key' ? 'auth_error' : 'malformed_service_role_key',
      diagnosticDetail: keyFormat,
      keyFormat,
      supabaseHostValid,
    };
  }

  const client = createWorkerSupabaseClient(env);
  if (!client) {
    return {
      ok: false,
      database: 'unconfigured',
      schemaReady: false,
      storageReady: false,
      storageBucket: bucket,
      diagnosticReason: 'client_init_failed',
      keyFormat,
      supabaseHostValid,
    };
  }

  try {
    const [settingsProbe, postsProbe, mediaProbe, bucketProbe] = await Promise.all([
      client.from('site_settings').select('key').limit(1),
      client.from('section_posts').select('id').limit(1),
      client.from('media_assets').select('id').limit(1),
      client.storage.from(bucket).list('', { limit: 1 }),
    ]);

    const dbErr = settingsProbe.error || postsProbe.error || mediaProbe.error;
    const dbStatus = settingsProbe.status || postsProbe.status || mediaProbe.status || 0;
    if (dbErr) {
      const msg = `${dbErr.code || ''} ${dbErr.message || ''}`.toLowerCase();
      const reason =
        msg.includes('pgrst205') ||
        msg.includes('42p01') ||
        msg.includes('does not exist') ||
        msg.includes('schema cache')
          ? 'schema_missing'
          : msg.includes('jwt') ||
              msg.includes('invalid api key') ||
              msg.includes('unauthorized') ||
              dbStatus === 401 ||
              dbStatus === 403
            ? 'auth_error'
            : msg.includes('invalid header') || msg.includes('headers.set')
              ? 'malformed_service_role_key'
              : msg.includes('typeerror') || msg.includes('fetch') || dbStatus === 0
                ? 'upstream_network_error'
                : 'database_error';
      return {
        ok: false,
        database: 'error',
        schemaReady: false,
        storageReady: !bucketProbe.error,
        storageBucket: bucket,
        diagnosticReason: reason,
        diagnosticDetail: `status=${dbStatus}${dbErr.code ? ` code=${dbErr.code}` : ''}`,
        keyFormat,
        supabaseHostValid,
      };
    }

    if (bucketProbe.error) {
      return {
        ok: false,
        database: 'connected',
        schemaReady: true,
        storageReady: false,
        storageBucket: bucket,
        diagnosticReason: 'storage_bucket_unavailable',
        keyFormat,
        supabaseHostValid,
      };
    }

    if (!sessionSecret) {
      return {
        ok: false,
        database: 'connected',
        schemaReady: true,
        storageReady: true,
        storageBucket: bucket,
        diagnosticReason: 'missing_session_secret',
        keyFormat,
        supabaseHostValid,
      };
    }

    return {
      ok: true,
      database: 'connected',
      schemaReady: true,
      storageReady: true,
      storageBucket: bucket,
      diagnosticReason: 'ready',
      keyFormat,
      supabaseHostValid,
    };
  } catch {
    return {
      ok: false,
      database: 'error',
      schemaReady: false,
      storageReady: false,
      storageBucket: bucket,
      diagnosticReason: 'network_error',
      keyFormat,
      supabaseHostValid,
    };
  }
}

// -------------------- MEDIA VALIDATION & STORAGE --------------------

interface DetectedMediaSpec {
  mediaType: MediaKind;
  mimeType: string;
  ext: string;
}

function asciiAt(bytes: Uint8Array, start: number, len: number): string {
  let out = '';
  for (let i = start; i < start + len && i < bytes.length; i++) {
    out += String.fromCharCode(bytes[i]);
  }
  return out;
}

function detectMediaSignature(bytes: Uint8Array, declaredMime?: string): DetectedMediaSpec | null {
  if (!bytes || bytes.byteLength < 12) return null;

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { mediaType: 'image', mimeType: 'image/jpeg', ext: 'jpg' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { mediaType: 'image', mimeType: 'image/png', ext: 'png' };
  }

  // WEBP: RIFF....WEBP
  if (asciiAt(bytes, 0, 4) === 'RIFF' && asciiAt(bytes, 8, 4) === 'WEBP') {
    return { mediaType: 'image', mimeType: 'image/webp', ext: 'webp' };
  }

  // GIF: GIF87a / GIF89a
  const gifSig = asciiAt(bytes, 0, 6);
  if (gifSig === 'GIF87a' || gifSig === 'GIF89a') {
    return { mediaType: 'image', mimeType: 'image/gif', ext: 'gif' };
  }

  // WebM / Matroska: 1A 45 DF A3
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) {
    return { mediaType: 'video', mimeType: 'video/webm', ext: 'webm' };
  }

  // ISO Base Media (MP4 / QuickTime MOV): 'ftyp' at offset 4
  if (asciiAt(bytes, 4, 4) === 'ftyp') {
    const brand = asciiAt(bytes, 8, 4);
    if (brand === 'qt  ' || declaredMime === 'video/quicktime') {
      return { mediaType: 'video', mimeType: 'video/quicktime', ext: 'mov' };
    }
    return { mediaType: 'video', mimeType: 'video/mp4', ext: 'mp4' };
  }

  return null;
}

function validateMediaBytes(
  bytes: Uint8Array,
  declaredMime?: string,
  allowedKind?: MediaKind,
): DetectedMediaSpec {
  const normalizedDeclared = (declaredMime || '').toLowerCase().trim();
  if (normalizedDeclared && !ALLOWED_MIME_SPECS[normalizedDeclared]) {
    throw new Error(
      'Unsupported file type. Allowed formats: JPEG, PNG, WebP, GIF, MP4, WebM, MOV.',
    );
  }

  const detected = detectMediaSignature(bytes, normalizedDeclared);
  if (!detected) {
    throw new Error(
      'File signature could not be verified as a valid image or video. Upload a genuine JPEG, PNG, WebP, GIF, MP4, WebM, or MOV file.',
    );
  }

  if (normalizedDeclared && ALLOWED_MIME_SPECS[normalizedDeclared].mediaType !== detected.mediaType) {
    throw new Error('File content does not match the declared file type.');
  }

  if (allowedKind && detected.mediaType !== allowedKind) {
    throw new Error(
      allowedKind === 'image'
        ? 'Please upload an image file (JPEG, PNG, WebP, or GIF).'
        : 'Please upload a video file (MP4, WebM, or MOV).',
    );
  }

  const limit = detected.mediaType === 'video' ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
  if (bytes.byteLength > limit) {
    throw new Error(
      detected.mediaType === 'video'
        ? 'Video file exceeds the 50 MB upload limit.'
        : 'Image file exceeds the 10 MB upload limit.',
    );
  }

  return detected;
}

function parseDataUrlToBytes(
  dataUrl: string,
  allowedKind?: MediaKind,
): { bytes: Uint8Array; spec: DetectedMediaSpec } {
  const match = dataUrl.match(/^data:([a-z0-9/+.-]+);base64,([A-Za-z0-9+/=]+)$/i);
  if (!match) {
    throw new Error('Invalid encoded upload payload.');
  }
  const declaredMime = match[1].toLowerCase();
  const binary = atob(match[2]);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const spec = validateMediaBytes(bytes, declaredMime, allowedKind);
  return { bytes, spec };
}

function buildSafeUniqueFilename(hint: string, ext: string): string {
  const safeHint =
    hint
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 28) || 'media';
  const uuid = crypto.randomUUID().replace(/-/g, '').slice(0, 12);
  return `${safeHint}-${Date.now()}-${uuid}.${ext}`;
}

async function uploadMediaToSupabase(
  client: SupabaseClient,
  repo: SupabaseRepo,
  bucket: string,
  params: {
    bytes: Uint8Array;
    declaredMime?: string;
    hint: string;
    originalFilename?: string;
    altText?: string;
    uploadedBy?: string;
    allowedKind?: MediaKind;
  },
): Promise<MediaAssetRecord> {
  const spec = validateMediaBytes(params.bytes, params.declaredMime, params.allowedKind);
  const filename = buildSafeUniqueFilename(params.hint, spec.ext);
  const now = new Date();
  const yyyy = String(now.getUTCFullYear());
  const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
  const storagePath = `${spec.mediaType}s/${yyyy}/${mm}/${filename}`;

  const { error: uploadError } = await client.storage
    .from(bucket)
    .upload(storagePath, params.bytes, {
      contentType: spec.mimeType,
      cacheControl: '31536000',
      upsert: false,
    });

  if (uploadError) {
    throw new Error(`Supabase Storage upload failed: ${uploadError.message}`);
  }

  const { data: pubData } = client.storage.from(bucket).getPublicUrl(storagePath);
  if (!pubData?.publicUrl) {
    await client.storage.from(bucket).remove([storagePath]).catch(() => undefined);
    throw new Error('Could not resolve permanent public URL from Supabase Storage.');
  }

  try {
    return await repo.insertMediaAsset({
      bucket,
      storagePath,
      publicUrl: pubData.publicUrl,
      mediaType: spec.mediaType,
      mimeType: spec.mimeType,
      sizeBytes: params.bytes.byteLength,
      originalFilename: params.originalFilename,
      altText: params.altText,
      uploadedBy: params.uploadedBy || 'admin',
    });
  } catch (err) {
    await client.storage.from(bucket).remove([storagePath]).catch(() => undefined);
    throw err;
  }
}

// -------------------- HELPERS & DOMAIN COMPUTATIONS --------------------

function makeRef(prefix: string): string {
  const bytes = crypto.getRandomValues(new Uint8Array(3));
  return `VYBZ-${prefix}-${toHex(bytes).toUpperCase()}`;
}

function getClientIp(request: Request): string {
  const cfIp = request.headers.get('CF-Connecting-IP');
  if (cfIp) return cfIp.trim().slice(0, 64);
  const forwarded = request.headers.get('X-Forwarded-For');
  if (forwarded) return forwarded.split(',')[0].trim().slice(0, 64);
  return 'unknown';
}

function parseTagsInput(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return cleanTextArray(raw, 12, 40);
  }
  if (typeof raw === 'string') {
    return raw
      .split(',')
      .map((s) => cleanText(s, 40))
      .filter(Boolean)
      .slice(0, 12);
  }
  return [];
}

function computeLiveViews(item: {
  status: ReviewStatus;
  baseViews: number;
  liveRatePerSec: number;
  approvedAt?: string;
}): number {
  if (item.status !== 'approved' || !item.approvedAt) return 0;
  const elapsedSec = Math.max(0, (Date.now() - Date.parse(item.approvedAt)) / 1000);
  return Math.max(0, Math.floor(item.baseViews + elapsedSec * item.liveRatePerSec));
}

function computePostEarningsUsd(post: CreatorPostRecord): number {
  if (post.status !== 'approved') return 0;
  const views = computeLiveViews(post);
  return Number((post.bonusEarningsUsd + (views / 1000) * post.earningPer1kViewsUsd).toFixed(2));
}

function getNext26thPayoutInfo() {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth();
  const day = now.getUTCDate();
  let target = new Date(Date.UTC(year, month, 26));
  if (day > 26) target = new Date(Date.UTC(year, month + 1, 26));
  const msDiff = target.getTime() - Date.UTC(year, month, day);
  return {
    nextPayoutDateIso: target.toISOString().slice(0, 10),
    nextPayoutLabel: target.toLocaleDateString('en-US', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }),
    daysUntilPayout: Math.max(0, Math.ceil(msDiff / (1000 * 60 * 60 * 24))),
  };
}

function sanitizeCreatorProfile(c: CreatorAccountRecord) {
  return {
    id: c.id,
    referenceId: c.referenceId,
    email: c.email,
    fullName: c.fullName,
    stageName: c.stageName,
    country: c.country,
    city: c.city,
    whatsapp: c.whatsapp,
    bio: c.bio,
    platforms: c.platforms,
    profileLinks: c.profileLinks,
    categories: c.categories,
    languages: c.languages,
    payoutMethod: c.payoutMethod,
    payoutDetails: c.payoutDetails,
    ageConfirmed: c.ageConfirmed,
    isMinorWithGuardianConsent: c.isMinorWithGuardianConsent,
    photoAssetId: c.photoAssetId,
    photoUrl: c.photoUrl,
    paidOutUsd: c.paidOutUsd,
    manualAdjustmentUsd: Number((c.manualAdjustmentUsd || 0).toFixed(2)),
    accountStatus: c.accountStatus || 'active',
    adminDashboardNote: c.adminDashboardNote,
    createdAt: c.createdAt,
  };
}

function sanitizeArtistProfile(a: ArtistAccountRecord) {
  return {
    id: a.id,
    referenceId: a.referenceId,
    email: a.email,
    artistName: a.artistName,
    stageName: a.stageName,
    country: a.country,
    phoneOrWhatsapp: a.phoneOrWhatsapp,
    socialLinks: a.socialLinks,
    accountStatus: a.accountStatus || 'active',
    adminDashboardNote: a.adminDashboardNote,
    createdAt: a.createdAt,
  };
}

function computeCreatorBalances(
  account: CreatorAccountRecord,
  posts: CreatorPostRecord[],
  withdrawals: WithdrawalRequestRecord[],
) {
  const postEarningsUsd = posts.reduce((acc, p) => acc + computePostEarningsUsd(p), 0);
  const manualAdjustmentUsd = Number((account.manualAdjustmentUsd || 0).toFixed(2));
  const grossEarningsUsd = Number(Math.max(0, postEarningsUsd + manualAdjustmentUsd).toFixed(2));
  const pendingBalanceUsd = Number(Math.max(0, grossEarningsUsd - account.paidOutUsd).toFixed(2));
  const pendingWithdrawalsUsd = Number(
    withdrawals
      .filter((w) => w.creatorId === account.id && (w.status === 'pending' || w.status === 'approved'))
      .reduce((acc, w) => acc + w.amountUsd, 0)
      .toFixed(2),
  );
  const availableToWithdrawUsd = Number(
    Math.max(0, pendingBalanceUsd - pendingWithdrawalsUsd).toFixed(2),
  );
  return {
    manualAdjustmentUsd,
    grossEarningsUsd,
    pendingBalanceUsd,
    pendingWithdrawalsUsd,
    availableToWithdrawUsd,
  };
}

function formatWithdrawalMethodSummary(w: WithdrawalRequestRecord): string {
  const d = w.paymentDetails || {};
  if (w.method === 'mpesa') {
    return `M-Pesa (${d.mpesaNetwork || 'Mobile Money'}): ${d.mpesaPhone || ''} — ${d.mpesaFullName || ''}`;
  }
  if (w.method === 'wire_transfer') {
    return `Wire Transfer (${d.bankName || ''}): ${d.bankAccountNumber || ''} · SWIFT ${d.bankSwiftCode || ''}`;
  }
  return `PayPal: ${d.paypalEmail || ''} (${d.paypalAccountName || ''})`;
}

function findMediaReferences(db: DatabaseSchema, asset: MediaAssetRecord): string[] {
  const refs: string[] = [];
  for (const post of db.section_posts) {
    if (
      post.featuredImageId === asset.id ||
      post.videoAssetId === asset.id ||
      post.imageUrl === asset.publicUrl ||
      post.videoUrl === asset.publicUrl
    ) {
      refs.push(`post:${post.title}`);
    }
  }
  for (const banner of db.homepage_banners) {
    if (
      banner.mediaAssetId === asset.id ||
      banner.videoAssetId === asset.id ||
      banner.imageUrl === asset.publicUrl ||
      banner.videoUrl === asset.publicUrl
    ) {
      refs.push(`banner:${banner.title}`);
    }
  }
  for (const creator of db.featured_creators) {
    if (creator.mediaAssetId === asset.id || creator.imageUrl === asset.publicUrl) {
      refs.push(`featured:${creator.name}`);
    }
  }
  for (const cAcc of db.creator_accounts) {
    if (cAcc.photoAssetId === asset.id || cAcc.photoUrl === asset.publicUrl) {
      refs.push(`creator:${cAcc.stageName}`);
    }
  }
  return refs;
}

function buildSecurityHeaders(request: Request, env: Env): Record<string, string> {
  const url = new URL(request.url);
  const headers: Record<string, string> = {
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-DNS-Prefetch-Control': 'off',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  };

  const isLocalHost =
    url.hostname === 'localhost' || url.hostname === '127.0.0.1' || url.hostname === '::1';
  const proto =
    request.headers.get('X-Forwarded-Proto')?.split(',')[0].trim().toLowerCase() ||
    url.protocol.replace(':', '');
  if (proto === 'https' && !isLocalHost) {
    headers['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains';
  }

  if (request.headers.get('Authorization')) {
    headers['Cache-Control'] = 'no-store';
  }

  const origin = request.headers.get('Origin');
  if (origin) {
    const allowedOrigins = new Set<string>();
    allowedOrigins.add(`https://${url.host}`);
    if (isLocalHost) {
      allowedOrigins.add(`http://${url.host}`);
    }
    const appUrl = (env.APP_URL || '').trim();
    if (appUrl) {
      try {
        allowedOrigins.add(new URL(appUrl).origin);
      } catch {
        // Ignore malformed APP_URL
      }
    }
    const extra = (env.ALLOWED_ORIGINS || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    for (const item of extra) {
      allowedOrigins.add(item);
    }

    if (allowedOrigins.has(origin)) {
      headers['Access-Control-Allow-Origin'] = origin;
      headers['Vary'] = 'Origin';
      headers['Access-Control-Allow-Methods'] = 'GET, POST, PATCH, DELETE, OPTIONS';
      headers['Access-Control-Allow-Headers'] = 'Content-Type, Authorization';
    }
  }

  return headers;
}

function json(
  data: unknown,
  status = 200,
  extraHeaders: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...extraHeaders,
    },
  });
}

async function readJsonBody(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const parsed = await request.json();
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return null;
  } catch {
    return null;
  }
}

async function authenticateRequest(
  request: Request,
  env: Env,
  repo: SupabaseRepo,
  allowedRoles: SessionRole[],
  secHeaders: Record<string, string>,
): Promise<SessionPayload | Response> {
  const auth = request.headers.get('Authorization') || '';
  if (!auth.startsWith('Bearer ')) {
    return json({ error: 'Authentication required.' }, 401, secHeaders);
  }
  const payload = await verifySessionToken(auth.slice(7).trim(), env);
  if (!payload) {
    return json({ error: 'Invalid or expired session token.' }, 401, secHeaders);
  }
  if (!allowedRoles.includes(payload.role)) {
    return json({ error: 'Insufficient permissions for this action.' }, 403, secHeaders);
  }

  if (payload.role === 'admin') {
    const cred = await repo.getAdminCredential();
    const currentVer = cred?.tokenVersion || 1;
    if (typeof payload.ver === 'number' && payload.ver !== currentVer) {
      return json({ error: 'Session is no longer valid. Please sign in again.' }, 401, secHeaders);
    }
    return payload;
  }

  if (payload.role === 'creator' || payload.role === 'artist') {
    const active = await repo.getAuthUserStatus(payload.role, payload.sub);
    if (!active) {
      return json({ error: 'Session is no longer valid. Please sign in again.' }, 401, secHeaders);
    }
    return payload;
  }

  return json({ error: 'Session is no longer valid.' }, 401, secHeaders);
}

// -------------------- WORKER ENTRYPOINT --------------------

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const pathname = url.pathname;
    const method = request.method.toUpperCase();
    const secHeaders = buildSecurityHeaders(request, env);

    const isLocalHost =
      url.hostname === 'localhost' || url.hostname === '127.0.0.1' || url.hostname === '::1';
    const forwardedProto = request.headers
      .get('X-Forwarded-Proto')
      ?.split(',')[0]
      .trim()
      .toLowerCase();

    if (!isLocalHost && forwardedProto === 'http' && pathname !== '/api/health') {
      if (method === 'GET' || method === 'HEAD') {
        return Response.redirect(`https://${url.host}${url.pathname}${url.search}`, 301);
      }
      return json({ error: 'HTTPS is required in production.' }, 426, secHeaders);
    }

    if (!pathname.startsWith('/api/')) {
      const assetRes = await env.ASSETS.fetch(request);
      const resHeaders = new Headers(assetRes.headers);
      for (const [k, v] of Object.entries(secHeaders)) {
        resHeaders.set(k, v);
      }
      return new Response(assetRes.body, {
        status: assetRes.status,
        statusText: assetRes.statusText,
        headers: resHeaders,
      });
    }

    if (method === 'OPTIONS') {
      if (request.headers.get('Origin') && !secHeaders['Access-Control-Allow-Origin']) {
        return json({ error: 'CORS origin not allowed.' }, 403, secHeaders);
      }
      return new Response(null, { status: 204, headers: secHeaders });
    }

    // Live health check verifying real Supabase DB, schema & vybz-media Storage
    if (method === 'GET' && pathname === '/api/health') {
      const probe = await probeSupabaseHealth(env);
      const rawSecret = (env.SESSION_SECRET || '').trim();
      const sessionSecret = getConfiguredSessionSecret(env);
      const status = probe.ok ? 200 : 503;
      return json(
        {
          ok: probe.ok,
          service: 'vybz-network-worker',
          storage: probe.ok ? 'supabase' : 'supabase_unavailable',
          persistence: {
            mode: probe.ok ? 'supabase' : 'unconfigured_or_unavailable',
            database: probe.database,
            schemaReady: probe.schemaReady,
            storageBucket: probe.storageBucket,
            storageReady: probe.storageReady,
            diagnosticReason: probe.diagnosticReason,
            diagnosticDetail: probe.diagnosticDetail,
            keyFormat: probe.keyFormat,
            supabaseHostValid: probe.supabaseHostValid,
            hasSupabaseUrl: Boolean((env.SUPABASE_URL || '').trim()),
            hasServiceRoleKey: Boolean((env.SUPABASE_SERVICE_ROLE_KEY || '').trim()),
          },
          security: {
            sessionSecretPresent: Boolean(rawSecret),
            sessionSecretConfigured: Boolean(sessionSecret),
            sessionSecretStrongLength: Boolean(sessionSecret && sessionSecret.length >= 32),
            hasAdminPasscodeEnv: Boolean((env.ADMIN_PASSCODE || '').trim()),
          },
        },
        status,
        secHeaders,
      );
    }

    // Fail closed if Supabase or SESSION_SECRET is missing/malformed — NEVER fall back to memory_ephemeral
    const supabase = createWorkerSupabaseClient(env);
    const sessionSecret = getConfiguredSessionSecret(env);
    if (!supabase || !sessionSecret) {
      const keyFmt = inspectServiceRoleKeyFormat(env.SUPABASE_SERVICE_ROLE_KEY || '');
      const errorMsg =
        keyFmt === 'quoted' ||
        keyFmt === 'contains_whitespace' ||
        keyFmt === 'contains_non_ascii' ||
        keyFmt === 'wrong_publishable_key'
          ? `SUPABASE_SERVICE_ROLE_KEY on this Worker is invalid (${keyFmt}). Paste the exact single-line service_role secret key from Supabase Project Settings -> API without quotes or spaces.`
          : 'Persistent Supabase backend is not configured on this Worker. Set SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, and SESSION_SECRET.';
      return json({ error: errorMsg }, 503, secHeaders);
    }

    const repo = new SupabaseRepo(supabase);
    const mediaBucket = getMediaBucketName(env);
    const clientIp = getClientIp(request);

    try {
      // ==================== PUBLIC CONTENT & CATALOG ====================

      if (method === 'GET' && pathname === '/api/creators/public') {
        const q = cleanText(url.searchParams.get('q'), 100).toLowerCase();
        const category = cleanText(url.searchParams.get('category'), 60).toLowerCase();
        const [db, rawComm] = await Promise.all([
          repo.readFullDatabase(),
          repo.getSettingJson<CommunityState>(SETTING_KEY_COMMUNITY, EMPTY_COMMUNITY_STATE),
        ]);
        const community = normalizeCommunityState(rawComm);
        const verifiedSet = new Set(db.siteConfig?.verifiedFeaturedCreatorIds || []);
        const tones: Array<'gold' | 'cobalt' | 'ember' | 'stone'> = ['gold', 'cobalt', 'ember', 'stone'];
        const pickTone = (id: string) => {
          let sum = 0;
          for (let i = 0; i < id.length; i += 1) sum = (sum + id.charCodeAt(i)) % 997;
          return tones[sum % tones.length];
        };

        const verifiedAccountProfiles: PublicCreatorProfile[] = db.creator_accounts
          .map((account) => {
            const sanitized = sanitizeCreatorProfile(account);
            const enriched = enrichCreatorProfile({ ...account, photoUrl: sanitized.photoUrl }, community);
            return { account, enriched };
          })
          .filter(({ enriched }) => enriched.slideVerificationStatus === 'approved' && enriched.isVerified)
          .sort((a, b) => {
            const tA = Date.parse(a.enriched.verifiedAt || a.enriched.createdAt) || 0;
            const tB = Date.parse(b.enriched.verifiedAt || b.enriched.createdAt) || 0;
            return tB - tA;
          })
          .map(({ account, enriched }) => {
            const approvedPosts = db.creator_posts.filter(
              (p) => p.creatorId === account.id && p.status === 'approved',
            );
            const totalLiveViews = approvedPosts.reduce((acc, p) => acc + computeLiveViews(p), 0);
            const categories =
              Array.isArray(enriched.categories) && enriched.categories.length > 0
                ? enriched.categories
                : ['Entertainment'];
            const platforms =
              Array.isArray(enriched.platforms) && enriched.platforms.length > 0
                ? enriched.platforms
                : ['TikTok'];
            const locationLabel = [enriched.city, enriched.country]
              .filter((part) => part && part.trim() && part.trim().toLowerCase() !== 'africa')
              .join(', ');

            return {
              id: `creator-${account.id}`,
              sourceCreatorId: account.id,
              slug: enriched.handle || makeSlug(enriched.stageName, 'creator'),
              name: enriched.stageName || enriched.fullName,
              primaryRole: categories.slice(0, 2).join(' / ') || 'Verified Creator',
              categories,
              isIllustrativeSample: false,
              isVerified: true,
              imageUrl: enriched.photoUrl || undefined,
              portraitTone: pickTone(account.id),
              countryLabel: locationLabel || enriched.country || 'Pan-Africa',
              audienceStatsLabel:
                totalLiveViews > 0
                  ? `${totalLiveViews.toLocaleString()} live views · ${platforms.join(', ')}`
                  : `${platforms.join(', ')} · Verified VYBZ Creator`,
              languagesLabel: enriched.languages || 'Multilingual',
              previousCampaignsLabel:
                approvedPosts.length > 0
                  ? `${approvedPosts.length} approved VYBZ campaign${approvedPosts.length === 1 ? '' : 's'}`
                  : 'Verified VYBZ Creator Network',
              portfolioSummary:
                (enriched.bio || '').trim() ||
                `${enriched.stageName || enriched.fullName} — Verified African content creator on VYBZ NETWORK (${platforms.join(', ')}).`,
              availableFormats: [
                ...platforms.slice(0, 2).map((pl) => `${pl} Music Promotion`),
                'Custom Brand & Music Collaboration',
              ],
              safeguardingNote: enriched.isMinorWithGuardianConsent
                ? 'Parent/guardian safeguarded profile coordinated through VYBZ NETWORK Admin.'
                : 'Verified directly by VYBZ NETWORK Admin. Collaboration inquiries reviewed individually.',
              disclaimer:
                'Verified VYBZ NETWORK Creator Profile. Collaboration inquiries reviewed individually.',
            };
          });

        const manualFeaturedProfiles = db.featured_creators.map((profile) => ({
          ...profile,
          isVerified: Boolean(
            community.profilesMeta[`fc:${profile.id}`]?.isVerified ||
              verifiedSet.has(profile.id) ||
              profile.isVerified,
          ),
        }));

        const profiles = [...verifiedAccountProfiles, ...manualFeaturedProfiles].filter((profile) => {
          const matchesCat =
            !category ||
            category === 'all' ||
            profile.categories.some((c) => c.toLowerCase() === category);
          const matchesQ =
            !q ||
            profile.name.toLowerCase().includes(q) ||
            profile.primaryRole.toLowerCase().includes(q) ||
            profile.portfolioSummary.toLowerCase().includes(q) ||
            profile.categories.some((c) => c.toLowerCase().includes(q));
          return matchesCat && matchesQ;
        });

        return json(
          {
            profiles,
            notice: 'Featured creators & showcase profiles managed by VYBZ NETWORK.',
          },
          200,
          { ...secHeaders, 'Cache-Control': 'no-store' },
        );
      }

      if (method === 'GET' && pathname === '/api/transparency-ledger') {
        return json(
          {
            status: 'pre_launch_governance',
            currency: 'USD',
            fundsReceived: null,
            intendedUse: 'Creator campaign stipends, micro-grants, connectivity, and free workshops',
            fundsSpent: null,
            creatorsBenefiting: null,
            opportunitiesDelivered: null,
            complianceNotice:
              'Donation processing is intentionally inactive pending formal legal structure, financial controls, and fundraising compliance.',
          },
          200,
          secHeaders,
        );
      }

      if (method === 'GET' && pathname === '/api/site-content') {
        const db = await repo.readFullDatabase();
        return json(
          {
            siteConfig: db.siteConfig,
            categories: db.categories.slice().sort((a, b) => a.sortOrder - b.sortOrder),
            homepageBanners: db.homepage_banners
              .filter((b) => b.isActive)
              .sort((a, b) => a.sortOrder - b.sortOrder),
            sectionPosts: db.section_posts
              .filter((p) => p.status === 'published' && p.isActive)
              .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)),
          },
          200,
          { ...secHeaders, 'Cache-Control': 'no-store' },
        );
      }

      if (method === 'GET' && pathname.startsWith('/api/posts/')) {
        const slugOrId = cleanText(decodeURIComponent(pathname.slice('/api/posts/'.length)), 160);
        const db = await repo.readFullDatabase();
        const post =
          db.section_posts.find(
            (p) => (p.slug === slugOrId || p.id === slugOrId) && p.status === 'published' && p.isActive,
          ) || null;
        if (!post) {
          return json({ error: 'Article not found.' }, 404, secHeaders);
        }
        return json({ post }, 200, secHeaders);
      }

      if (method === 'GET' && pathname.startsWith('/api/uploads/')) {
        return json(
          { error: 'Legacy local upload not available; media is served from Supabase Storage.' },
          404,
          secHeaders,
        );
      }

      if (method === 'POST' && pathname === '/api/dobe-chat') {
        const body = await readJsonBody(request);
        if (!body) return json({ error: 'Invalid JSON request.' }, 400, secHeaders);
        const rawMessages = Array.isArray(body.messages) ? body.messages : [];
        const messages = rawMessages
          .map((m: unknown) => {
            const item = (m || {}) as { role?: unknown; text?: unknown };
            return {
              role: (item.role === 'assistant' ? 'assistant' : 'user') as 'user' | 'assistant',
              text: cleanText(item.text, 2000),
            };
          })
          .filter((m: { text: string }) => m.text.length > 0);
        if (messages.length === 0) {
          return json({ error: 'Please write a message to Chat with Team.' }, 400, secHeaders);
        }
        try {
          const result = await askDobeAssistantWorker(env.GEMINI_API_KEY, messages);
          return json({ ok: true, reply: result.reply, showSupport: result.showSupport }, 200, secHeaders);
        } catch (err) {
          return json(
            {
              error:
                err instanceof Error
                  ? err.message
                  : 'VYBZ Team Concierge could not respond right now. Please try again shortly.',
            },
            502,
            secHeaders,
          );
        }
      }

      // ==================== CREATOR ACCOUNTS ====================

      if (method === 'POST' && pathname === '/api/creators/register') {
        const body = await readJsonBody(request);
        if (!body) return json({ error: 'Invalid JSON request.' }, 400, secHeaders);

        const email = cleanText(body.email, 160).toLowerCase();
        const password = typeof body.password === 'string' ? body.password : '';
        const confirmPassword =
          typeof body.confirmPassword === 'string' ? body.confirmPassword : undefined;
        const fullName = cleanText(body.fullName || body.name || body.stageName, 120);
        const stageName = cleanText(body.stageName, 120) || fullName;
        const country = cleanText(body.country, 100) || 'Pan-Africa';
        const city = cleanText(body.city, 100) || 'Africa';
        const whatsapp = cleanText(body.whatsapp, 60) || '';
        const bio = cleanText(body.bio, 600);
        const rawPlatforms = cleanTextArray(body.platforms, 10, 50);
        const platforms = rawPlatforms.length > 0 ? rawPlatforms : ['TikTok'];
        const profileLinks = cleanText(body.profileLinks, 800);
        const rawCategories = cleanTextArray(body.categories, 10, 60);
        const categories = rawCategories.length > 0 ? rawCategories : ['Entertainment & Culture'];
        const languages = cleanText(body.languages, 200);
        const payoutMethod = cleanText(body.payoutMethod, 80) || 'Mobile Money';
        const payoutDetails = cleanText(body.payoutDetails, 160);
        const ageConfirmed = body.ageConfirmed === undefined ? true : Boolean(body.ageConfirmed);
        const isMinorWithGuardianConsent = Boolean(body.isMinorWithGuardianConsent);
        const guardianName = cleanText(body.guardianName, 120);
        const guardianContact = cleanText(body.guardianContact, 120);
        const referralCode = cleanText(body.referralCode, 40);
        const photoDataUrl = typeof body.photoDataUrl === 'string' ? body.photoDataUrl : '';

        if (!EMAIL_REGEX.test(email) || password.length < 6) {
          return json({ error: 'Valid email and password (minimum 6 characters) are required.' }, 400, secHeaders);
        }
        if (confirmPassword !== undefined && password !== confirmPassword) {
          return json({ error: 'Passwords do not match. Please confirm your password.' }, 400, secHeaders);
        }
        if (!fullName) {
          return json({ error: 'Please enter your full name.' }, 400, secHeaders);
        }
        if (!ageConfirmed) {
          return json({ error: 'Age confirmation or parent/guardian authorization is required.' }, 400, secHeaders);
        }
        if (isMinorWithGuardianConsent && (!guardianName || !guardianContact)) {
          return json({ error: 'Guardian name and contact details are required for minor creators.' }, 400, secHeaders);
        }

        const db = await repo.readFullDatabase();
        if (db.creator_accounts.some((c) => c.email.toLowerCase() === email)) {
          return json({ error: 'An account with this email already exists. Please sign in.' }, 400, secHeaders);
        }

        let photoAssetId: string | undefined;
        let photoUrl: string | undefined;
        if (photoDataUrl) {
          const parsed = parseDataUrlToBytes(photoDataUrl, 'image');
          const asset = await uploadMediaToSupabase(supabase, repo, mediaBucket, {
            bytes: parsed.bytes,
            declaredMime: parsed.spec.mimeType,
            hint: `creator-${stageName}`,
            altText: `${stageName} profile photo`,
            uploadedBy: email,
            allowedKind: 'image',
          });
          photoAssetId = asset.id;
          photoUrl = asset.publicUrl;
        }

        const { hash, salt } = hashPasswordScrypt(password);
        const inserted = await repo.insertCreatorAccount({
          referenceId: makeRef('CRT'),
          email,
          passwordHash: hash,
          passwordSalt: salt,
          fullName,
          stageName,
          country,
          city,
          whatsapp,
          bio,
          platforms,
          profileLinks,
          categories,
          languages,
          payoutMethod,
          payoutDetails,
          ageConfirmed,
          isMinorWithGuardianConsent,
          guardianName: guardianName || undefined,
          guardianContact: guardianContact || undefined,
          photoAssetId,
          photoUrl,
          paidOutUsd: 0,
          manualAdjustmentUsd: 0,
          accountStatus: 'active',
        });

        const community = normalizeCommunityState(
          await repo.getSettingJson<CommunityState>(SETTING_KEY_COMMUNITY, EMPTY_COMMUNITY_STATE),
        );
        community.profilesMeta[inserted.id] = {
          ...(community.profilesMeta[inserted.id] || {}),
          handle: normalizeHandle('', inserted.stageName || inserted.fullName, inserted.referenceId),
          bio: inserted.bio || '',
          photoUrl: inserted.photoUrl,
          photoAssetId: inserted.photoAssetId,
        };
        await repo.saveSettingJson(SETTING_KEY_COMMUNITY, community);

        if (referralCode) {
          const referrer = findReferrerByCode(db, referralCode);
          if (referrer && referrer.id !== inserted.id && referrer.email.toLowerCase() !== email) {
            const aff = normalizeAffiliationState(
              await repo.getSettingJson<AffiliationState>(SETTING_KEY_AFFILIATION, EMPTY_AFFILIATION_STATE),
            );
            if (!aff.referrals.some((r) => r.referredUserId === inserted.id)) {
              aff.referrals.push({
                id: crypto.randomUUID(),
                referrerId: referrer.id,
                referrerRole: referrer.role,
                referredUserId: inserted.id,
                referredRole: 'creator',
                referredName: inserted.stageName || inserted.fullName,
                referredEmail: inserted.email,
                referralCode: referrer.referenceId,
                createdAt: new Date().toISOString(),
              });
              await repo.saveSettingJson(SETTING_KEY_AFFILIATION, aff);
            }
          }
        }

        const profile = enrichCreatorProfile(inserted, community);
        const token = await signSessionToken(
          { sub: profile.id, role: 'creator', email: profile.email, name: profile.stageName },
          env,
        );
        return json({ ok: true, token, profile }, 201, secHeaders);
      }

      if (method === 'POST' && pathname === '/api/creators/login') {
        const body = await readJsonBody(request);
        if (!body) return json({ error: 'Invalid JSON request.' }, 400, secHeaders);
        const email = cleanText(body.email, 160).toLowerCase();
        const password = typeof body.password === 'string' ? body.password : '';
        const db = await repo.readFullDatabase();
        const account = db.creator_accounts.find((c) => c.email.toLowerCase() === email);
        if (!account || !(await verifyPassword(password, account.passwordHash, account.passwordSalt))) {
          return json({ error: 'Invalid creator email or password.' }, 401, secHeaders);
        }
        if (account.accountStatus === 'suspended') {
          return json({ error: 'This creator account is currently suspended. Contact VYBZ Admin.' }, 403, secHeaders);
        }
        const community = normalizeCommunityState(
          await repo.getSettingJson<CommunityState>(SETTING_KEY_COMMUNITY, EMPTY_COMMUNITY_STATE),
        );
        const profile = enrichCreatorProfile(account, community);
        const token = await signSessionToken(
          { sub: profile.id, role: 'creator', email: profile.email, name: profile.stageName },
          env,
        );
        return json({ ok: true, token, profile }, 200, secHeaders);
      }

      if (method === 'GET' && pathname === '/api/creators/me/dashboard') {
        const auth = await authenticateRequest(request, env, repo, ['creator'], secHeaders);
        if (auth instanceof Response) return auth;
        const [db, rawComm, rawSoundHub, rawPkgs] = await Promise.all([
          repo.readCreatorDashboardTables(),
          repo.getSettingJson<CommunityState>(SETTING_KEY_COMMUNITY, EMPTY_COMMUNITY_STATE),
          repo.getSettingJson<SoundHubState>(SETTING_KEY_SOUND_HUB, EMPTY_SOUND_HUB_STATE),
          repo.getSettingJson<PackagesState>(SETTING_KEY_PACKAGES, DEFAULT_PACKAGES_STATE),
        ]);
        const account = db.creator_accounts.find((c) => c.id === auth.sub);
        if (!account) return json({ error: 'Creator account not found.' }, 404, secHeaders);
        const community = normalizeCommunityState(rawComm);
        const soundHub = normalizeSoundHubState(rawSoundHub);
        const packagesState = normalizePackagesState(rawPkgs);

        const rawPosts = db.creator_posts
          .filter((p) => p.creatorId === account.id)
          .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

        const posts = rawPosts.map((p) => ({
          ...enrichCreatorPostWithSoundMeta(p, soundHub),
          liveViews: computeLiveViews(p),
          earningsUsd: computePostEarningsUsd(p),
        }));

        const totalLiveViews = posts.reduce((acc, p) => acc + p.liveViews, 0);
        const balances = computeCreatorBalances(account, rawPosts, db.withdrawal_requests);
        const payouts = db.payouts
          .filter((pay) => pay.creatorId === account.id)
          .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
        const withdrawals = db.withdrawal_requests
          .filter((w) => w.creatorId === account.id)
          .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

        return json(
          {
            profile: {
              ...enrichCreatorProfile(account, community),
              packageSummary: resolveUserPackageSummary(packagesState, community, account.id),
            },
            posts,
            stats: {
              totalPosts: posts.length,
              approvedPosts: posts.filter((p) => p.status === 'approved').length,
              pendingPosts: posts.filter((p) => p.status === 'pending_review').length,
              totalLiveViews,
              grossEarningsUsd: balances.grossEarningsUsd,
              manualAdjustmentUsd: balances.manualAdjustmentUsd,
              paidOutUsd: account.paidOutUsd,
              pendingBalanceUsd: balances.pendingBalanceUsd,
              pendingWithdrawalsUsd: balances.pendingWithdrawalsUsd,
              availableToWithdrawUsd: balances.availableToWithdrawUsd,
            },
            payoutSchedule: getNext26thPayoutInfo(),
            payouts,
            withdrawals,
          },
          200,
          secHeaders,
        );
      }

      if (method === 'PATCH' && pathname === '/api/creators/me') {
        const auth = await authenticateRequest(request, env, repo, ['creator'], secHeaders);
        if (auth instanceof Response) return auth;
        const body = await readJsonBody(request);
        if (!body) return json({ error: 'Invalid JSON request.' }, 400, secHeaders);

        const patch: Record<string, unknown> = {};
        if (cleanText(body.fullName, 120)) patch.full_name = cleanText(body.fullName, 120);
        if (cleanText(body.stageName, 120)) patch.stage_name = cleanText(body.stageName, 120);
        if (cleanText(body.country, 100)) patch.country = cleanText(body.country, 100);
        if (cleanText(body.city, 100)) patch.city = cleanText(body.city, 100);
        if (typeof body.whatsapp === 'string') patch.whatsapp = cleanText(body.whatsapp, 60);
        if (typeof body.bio === 'string') patch.bio = cleanText(body.bio, 600);
        if (typeof body.languages === 'string') patch.languages = cleanText(body.languages, 200);
        if (typeof body.profileLinks === 'string') patch.profile_links = cleanText(body.profileLinks, 800);
        if (typeof body.payoutMethod === 'string') patch.payout_method = cleanText(body.payoutMethod, 80);
        if (typeof body.payoutDetails === 'string') patch.payout_details = cleanText(body.payoutDetails, 160);

        const photoDataUrl = typeof body.photoDataUrl === 'string' ? body.photoDataUrl : '';
        let uploadedAsset: MediaAssetRecord | undefined;
        if (photoDataUrl) {
          const parsed = parseDataUrlToBytes(photoDataUrl, 'image');
          uploadedAsset = await uploadMediaToSupabase(supabase, repo, mediaBucket, {
            bytes: parsed.bytes,
            declaredMime: parsed.spec.mimeType,
            hint: `creator-${auth.sub.slice(0, 8)}`,
            altText: `${auth.name || 'Creator'} profile photo`,
            uploadedBy: auth.email,
            allowedKind: 'image',
          });
          patch.photo_url = uploadedAsset.publicUrl;
          patch.photo_asset_id = uploadedAsset.id;
        }

        const updated = await repo.updateCreatorAccount(auth.sub, patch);
        if (!updated) return json({ error: 'Creator account not found.' }, 404, secHeaders);

        const community = normalizeCommunityState(
          await repo.getSettingJson<CommunityState>(SETTING_KEY_COMMUNITY, EMPTY_COMMUNITY_STATE),
        );
        const prevMeta = community.profilesMeta[auth.sub] || {};
        const parsedFee =
          typeof body.chatFeeUsd === 'number' || typeof body.chatFeeUsd === 'string'
            ? Number(body.chatFeeUsd)
            : NaN;
        const nextFee = Number.isFinite(parsedFee)
          ? Math.max(0, Math.min(5000, Number(parsedFee.toFixed(2))))
          : prevMeta.chatFeeUsd || 0;
        const nextMode: ChatAccessMode =
          body.chatAccessMode !== undefined
            ? body.chatAccessMode === 'paid' && nextFee > 0
              ? 'paid'
              : 'free'
            : prevMeta.chatAccessMode === 'paid' && nextFee > 0
              ? 'paid'
              : 'free';

        community.profilesMeta[auth.sub] = {
          ...prevMeta,
          handle:
            typeof body.handle === 'string'
              ? normalizeHandle(cleanText(body.handle, 40), updated.stageName, updated.referenceId)
              : prevMeta.handle || normalizeHandle('', updated.stageName, updated.referenceId),
          bio: typeof body.bio === 'string' ? cleanText(body.bio, 600) : prevMeta.bio ?? updated.bio,
          photoUrl: uploadedAsset?.publicUrl || prevMeta.photoUrl || updated.photoUrl,
          photoAssetId: uploadedAsset?.id || prevMeta.photoAssetId || updated.photoAssetId,
          chatAccessMode: nextMode,
          chatFeeUsd: nextMode === 'paid' ? nextFee : 0,
          chatPayoutMethod:
            typeof body.chatPayoutMethod === 'string'
              ? cleanText(body.chatPayoutMethod, 80)
              : prevMeta.chatPayoutMethod,
          chatPayoutDetails:
            typeof body.chatPayoutDetails === 'string'
              ? cleanText(body.chatPayoutDetails, 240)
              : prevMeta.chatPayoutDetails,
        };
        await repo.saveSettingJson(SETTING_KEY_COMMUNITY, community);

        return json({ ok: true, profile: enrichCreatorProfile(updated, community) }, 200, secHeaders);
      }

      if (method === 'POST' && pathname === '/api/creators/me/posts') {
        const auth = await authenticateRequest(request, env, repo, ['creator'], secHeaders);
        if (auth instanceof Response) return auth;
        const body = await readJsonBody(request);
        if (!body) return json({ error: 'Invalid JSON request.' }, 400, secHeaders);

        const title = cleanText(body.title, 160);
        const platform = cleanText(body.platform, 60);
        const contentUrl = cleanText(body.contentUrl, 400);
        const songOrCampaignInput = cleanText(body.songOrCampaign, 160);
        const notes = cleanText(body.notes, 600);
        const rawCampaignId = cleanText(body.campaignId, 120) || undefined;
        const rawSoundTitle = cleanText(body.soundTitle, 160) || undefined;

        if (!title || !platform || !isValidHttpUrl(contentUrl)) {
          return json({ error: 'Please provide a post title, platform, and valid http(s) link.' }, 400, secHeaders);
        }

        const [db, rawSoundHub] = await Promise.all([
          repo.readFullDatabase(),
          repo.getSettingJson<SoundHubState>(SETTING_KEY_SOUND_HUB, EMPTY_SOUND_HUB_STATE),
        ]);
        const account = db.creator_accounts.find((c) => c.id === auth.sub);
        if (!account) return json({ error: 'Creator account not found.' }, 404, secHeaders);
        const soundHub = normalizeSoundHubState(rawSoundHub);
        let linkedCampaignId = rawCampaignId;
        let linkedSoundTitle = rawSoundTitle;
        let songOrCampaign = songOrCampaignInput;
        if (linkedCampaignId) {
          const matched = soundHub.campaigns.find((c) => c.id === linkedCampaignId);
          if (matched) {
            linkedSoundTitle = linkedSoundTitle || matched.soundTitle;
            if (!songOrCampaign) songOrCampaign = matched.title;
          } else {
            linkedCampaignId = undefined;
          }
        }

        const post = await repo.insertCreatorPost({
          referenceId: makeRef('PST'),
          creatorId: account.id,
          creatorStageName: account.stageName,
          title,
          platform,
          contentUrl,
          songOrCampaign,
          notes,
          status: 'pending_review',
          baseViews: 0,
          liveRatePerSec: 0,
          earningPer1kViewsUsd: 1.5,
          bonusEarningsUsd: 0,
        });

        if (linkedCampaignId || linkedSoundTitle) {
          soundHub.postMeta[post.id] = {
            ...(soundHub.postMeta[post.id] || {}),
            campaignId: linkedCampaignId,
            soundTitle: linkedSoundTitle,
          };
          await repo.saveSettingJson(SETTING_KEY_SOUND_HUB, soundHub);
        }

        return json(
          {
            ok: true,
            post: { ...enrichCreatorPostWithSoundMeta(post, soundHub), liveViews: 0, earningsUsd: 0 },
            message:
              'TikTok video link submitted for Admin quality review (15 min – 24 hrs). Approved videos start live counts & earnings.',
          },
          201,
          secHeaders,
        );
      }

      if (method === 'POST' && pathname === '/api/creators/me/withdrawals') {
        const auth = await authenticateRequest(request, env, repo, ['creator'], secHeaders);
        if (auth instanceof Response) return auth;
        const body = await readJsonBody(request);
        if (!body) return json({ error: 'Invalid JSON request.' }, 400, secHeaders);

        const amountUsd = Number(body.amountUsd);
        const withdrawalMethod = cleanText(body.method, 30) as WithdrawalMethod;
        const creatorNote = cleanText(body.creatorNote, 500);
        const rawDetails = (body.paymentDetails || {}) as Record<string, unknown>;

        if (!['mpesa', 'wire_transfer', 'paypal'].includes(withdrawalMethod)) {
          return json({ error: 'Select M-Pesa, Wire Transfer, or PayPal.' }, 400, secHeaders);
        }

        const paymentDetails: WithdrawalPaymentDetails = {};
        if (withdrawalMethod === 'mpesa') {
          paymentDetails.mpesaFullName = cleanText(rawDetails.mpesaFullName, 120);
          paymentDetails.mpesaPhone = cleanText(rawDetails.mpesaPhone, 60);
          paymentDetails.mpesaNetwork = cleanText(rawDetails.mpesaNetwork, 80);
          if (!paymentDetails.mpesaFullName || !paymentDetails.mpesaPhone || !paymentDetails.mpesaNetwork) {
            return json(
              { error: 'Please complete M-Pesa registered name, phone number, and network/country.' },
              400,
              secHeaders,
            );
          }
        } else if (withdrawalMethod === 'wire_transfer') {
          paymentDetails.bankAccountName = cleanText(rawDetails.bankAccountName, 140);
          paymentDetails.bankName = cleanText(rawDetails.bankName, 140);
          paymentDetails.bankAccountNumber = cleanText(rawDetails.bankAccountNumber, 100);
          paymentDetails.bankSwiftCode = cleanText(rawDetails.bankSwiftCode, 60);
          paymentDetails.bankCountry = cleanText(rawDetails.bankCountry, 100);
          if (
            !paymentDetails.bankAccountName ||
            !paymentDetails.bankName ||
            !paymentDetails.bankAccountNumber ||
            !paymentDetails.bankSwiftCode ||
            !paymentDetails.bankCountry
          ) {
            return json(
              {
                error:
                  'Please complete account holder name, bank name, account number/IBAN, SWIFT/BIC code, and bank country.',
              },
              400,
              secHeaders,
            );
          }
        } else {
          paymentDetails.paypalEmail = cleanText(rawDetails.paypalEmail, 160);
          paymentDetails.paypalAccountName = cleanText(rawDetails.paypalAccountName, 120);
          if (!EMAIL_REGEX.test(paymentDetails.paypalEmail) || !paymentDetails.paypalAccountName) {
            return json(
              { error: 'Please enter a valid PayPal email address and account holder name.' },
              400,
              secHeaders,
            );
          }
        }

        const db = await repo.readFullDatabase();
        const account = db.creator_accounts.find((c) => c.id === auth.sub);
        if (!account) return json({ error: 'Creator account not found.' }, 404, secHeaders);
        if (account.accountStatus === 'suspended') {
          return json(
            { error: 'This creator account is currently paused. Contact VYBZ Admin for assistance.' },
            403,
            secHeaders,
          );
        }

        const creatorPosts = db.creator_posts.filter((p) => p.creatorId === account.id);
        const balances = computeCreatorBalances(account, creatorPosts, db.withdrawal_requests);
        const roundedAmount = Number(amountUsd.toFixed(2));
        if (!Number.isFinite(roundedAmount) || roundedAmount <= 0) {
          return json({ error: 'Enter a withdrawal amount greater than $0.00.' }, 400, secHeaders);
        }
        if (roundedAmount > balances.availableToWithdrawUsd) {
          return json(
            {
              error: `Requested amount ($${roundedAmount.toFixed(2)}) exceeds your available balance ($${balances.availableToWithdrawUsd.toFixed(2)}).`,
            },
            400,
            secHeaders,
          );
        }

        const schedule = getNext26thPayoutInfo();
        const withdrawal = await repo.insertWithdrawalRequest({
          referenceId: makeRef('WDR'),
          creatorId: account.id,
          creatorStageName: account.stageName,
          creatorEmail: account.email,
          amountUsd: roundedAmount,
          method: withdrawalMethod,
          paymentDetails,
          creatorNote: creatorNote || undefined,
          status: 'pending',
          payoutCycleLabel: schedule.nextPayoutLabel,
          payoutRecorded: false,
        });

        return json(
          {
            ok: true,
            withdrawal,
            message: `Withdrawal request (${withdrawal.referenceId}) sent to Pending Withdrawals for Admin approval ahead of the ${withdrawal.payoutCycleLabel} payout cycle.`,
          },
          201,
          secHeaders,
        );
      }

      // ==================== ARTIST ACCOUNTS ====================

      if (method === 'POST' && pathname === '/api/artists/register') {
        const body = await readJsonBody(request);
        if (!body) return json({ error: 'Invalid JSON request.' }, 400, secHeaders);

        const email = cleanText(body.email, 160).toLowerCase();
        const password = typeof body.password === 'string' ? body.password : '';
        const confirmPassword =
          typeof body.confirmPassword === 'string' ? body.confirmPassword : undefined;
        const artistName = cleanText(body.artistName || body.fullName || body.name || body.stageName, 120);
        const stageName = cleanText(body.stageName, 120) || artistName;
        const country = cleanText(body.country, 100) || 'Pan-Africa';
        const phoneOrWhatsapp = cleanText(body.phoneOrWhatsapp, 60) || '';
        const socialLinks = cleanText(body.socialLinks, 600);
        const referralCode = cleanText(body.referralCode, 40);
        const photoDataUrl = typeof body.photoDataUrl === 'string' ? body.photoDataUrl : '';

        if (!EMAIL_REGEX.test(email) || password.length < 6) {
          return json({ error: 'Valid email and password (minimum 6 characters) are required.' }, 400, secHeaders);
        }
        if (confirmPassword !== undefined && password !== confirmPassword) {
          return json({ error: 'Passwords do not match. Please confirm your password.' }, 400, secHeaders);
        }
        if (!artistName) {
          return json({ error: 'Please enter your full name or stage name.' }, 400, secHeaders);
        }

        const db = await repo.readFullDatabase();
        if (db.artist_accounts.some((a) => a.email.toLowerCase() === email)) {
          return json({ error: 'An artist account with this email already exists. Please sign in.' }, 400, secHeaders);
        }

        let uploadedAsset: MediaAssetRecord | undefined;
        if (photoDataUrl) {
          const parsed = parseDataUrlToBytes(photoDataUrl, 'image');
          uploadedAsset = await uploadMediaToSupabase(supabase, repo, mediaBucket, {
            bytes: parsed.bytes,
            declaredMime: parsed.spec.mimeType,
            hint: `artist-${stageName}`,
            altText: `${stageName} profile photo`,
            uploadedBy: email,
            allowedKind: 'image',
          });
        }

        const { hash, salt } = hashPasswordScrypt(password);
        const inserted = await repo.insertArtistAccount({
          referenceId: makeRef('ART'),
          email,
          passwordHash: hash,
          passwordSalt: salt,
          artistName,
          stageName,
          country,
          phoneOrWhatsapp,
          socialLinks,
          accountStatus: 'active',
        });

        const community = normalizeCommunityState(
          await repo.getSettingJson<CommunityState>(SETTING_KEY_COMMUNITY, EMPTY_COMMUNITY_STATE),
        );
        community.profilesMeta[inserted.id] = {
          ...(community.profilesMeta[inserted.id] || {}),
          handle: normalizeHandle('', inserted.stageName || inserted.artistName, inserted.referenceId),
          bio: '',
          photoUrl: uploadedAsset?.publicUrl,
          photoAssetId: uploadedAsset?.id,
        };
        await repo.saveSettingJson(SETTING_KEY_COMMUNITY, community);

        if (referralCode) {
          const referrer = findReferrerByCode(db, referralCode);
          if (referrer && referrer.id !== inserted.id && referrer.email.toLowerCase() !== email) {
            const aff = normalizeAffiliationState(
              await repo.getSettingJson<AffiliationState>(SETTING_KEY_AFFILIATION, EMPTY_AFFILIATION_STATE),
            );
            if (!aff.referrals.some((r) => r.referredUserId === inserted.id)) {
              aff.referrals.push({
                id: crypto.randomUUID(),
                referrerId: referrer.id,
                referrerRole: referrer.role,
                referredUserId: inserted.id,
                referredRole: 'artist',
                referredName: inserted.stageName || inserted.artistName,
                referredEmail: inserted.email,
                referralCode: referrer.referenceId,
                createdAt: new Date().toISOString(),
              });
              await repo.saveSettingJson(SETTING_KEY_AFFILIATION, aff);
            }
          }
        }

        const profile = enrichArtistProfile(inserted, community);
        const token = await signSessionToken(
          { sub: profile.id, role: 'artist', email: profile.email, name: profile.stageName },
          env,
        );
        return json({ ok: true, token, profile }, 201, secHeaders);
      }

      if (method === 'POST' && pathname === '/api/artists/login') {
        const body = await readJsonBody(request);
        if (!body) return json({ error: 'Invalid JSON request.' }, 400, secHeaders);
        const email = cleanText(body.email, 160).toLowerCase();
        const password = typeof body.password === 'string' ? body.password : '';
        const db = await repo.readFullDatabase();
        const account = db.artist_accounts.find((a) => a.email.toLowerCase() === email);
        if (!account || !(await verifyPassword(password, account.passwordHash, account.passwordSalt))) {
          return json({ error: 'Invalid artist email or password.' }, 401, secHeaders);
        }
        if (account.accountStatus === 'suspended') {
          return json({ error: 'This artist account is currently suspended. Contact VYBZ Admin.' }, 403, secHeaders);
        }
        const community = normalizeCommunityState(
          await repo.getSettingJson<CommunityState>(SETTING_KEY_COMMUNITY, EMPTY_COMMUNITY_STATE),
        );
        const profile = enrichArtistProfile(account, community);
        const token = await signSessionToken(
          { sub: profile.id, role: 'artist', email: profile.email, name: profile.stageName },
          env,
        );
        return json({ ok: true, token, profile }, 200, secHeaders);
      }

      if (method === 'GET' && pathname === '/api/artists/me/dashboard') {
        const auth = await authenticateRequest(request, env, repo, ['artist'], secHeaders);
        if (auth instanceof Response) return auth;
        const [db, rawComm, rawPkgs] = await Promise.all([
          repo.readArtistDashboardTables(),
          repo.getSettingJson<CommunityState>(SETTING_KEY_COMMUNITY, EMPTY_COMMUNITY_STATE),
          repo.getSettingJson<PackagesState>(SETTING_KEY_PACKAGES, DEFAULT_PACKAGES_STATE),
        ]);
        const artist = db.artist_accounts.find((a) => a.id === auth.sub);
        if (!artist) return json({ error: 'Artist account not found.' }, 404, secHeaders);
        const community = normalizeCommunityState(rawComm);
        const packagesState = normalizePackagesState(rawPkgs);

        const submissions = db.artist_submissions
          .filter((s) => s.artistId === artist.id)
          .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
          .map((s) => ({ ...s, liveViews: computeLiveViews(s) }));

        return json(
          {
            profile: {
              ...enrichArtistProfile(artist, community),
              packageSummary: resolveUserPackageSummary(packagesState, community, artist.id),
            },
            submissions,
            stats: {
              totalSubmissions: submissions.length,
              approvedSubmissions: submissions.filter((s) => s.status === 'approved').length,
              pendingSubmissions: submissions.filter((s) => s.status === 'pending_review').length,
              totalLiveViews: submissions.reduce((acc, s) => acc + s.liveViews, 0),
            },
          },
          200,
          secHeaders,
        );
      }

      if (method === 'PATCH' && pathname === '/api/artists/me') {
        const auth = await authenticateRequest(request, env, repo, ['artist'], secHeaders);
        if (auth instanceof Response) return auth;
        const body = await readJsonBody(request);
        if (!body) return json({ error: 'Invalid JSON request.' }, 400, secHeaders);

        const patch: Record<string, unknown> = {};
        if (cleanText(body.artistName, 120)) patch.artist_name = cleanText(body.artistName, 120);
        if (cleanText(body.stageName, 120)) patch.stage_name = cleanText(body.stageName, 120);
        if (cleanText(body.country, 100)) patch.country = cleanText(body.country, 100);
        if (typeof body.phoneOrWhatsapp === 'string') {
          patch.phone_or_whatsapp = cleanText(body.phoneOrWhatsapp, 60);
        }
        if (typeof body.socialLinks === 'string') {
          patch.social_links = cleanText(body.socialLinks, 600);
        }

        const photoDataUrl = typeof body.photoDataUrl === 'string' ? body.photoDataUrl : '';
        let uploadedAsset: MediaAssetRecord | undefined;
        if (photoDataUrl) {
          const parsed = parseDataUrlToBytes(photoDataUrl, 'image');
          uploadedAsset = await uploadMediaToSupabase(supabase, repo, mediaBucket, {
            bytes: parsed.bytes,
            declaredMime: parsed.spec.mimeType,
            hint: `artist-${auth.sub.slice(0, 8)}`,
            altText: `${auth.name || 'Artist'} profile photo`,
            uploadedBy: auth.email,
            allowedKind: 'image',
          });
        }

        const updated =
          Object.keys(patch).length > 0
            ? await repo.updateArtistAccount(auth.sub, patch)
            : (await repo.readArtistDashboardTables()).artist_accounts.find((a) => a.id === auth.sub) || null;
        if (!updated) return json({ error: 'Artist account not found.' }, 404, secHeaders);

        const community = normalizeCommunityState(
          await repo.getSettingJson<CommunityState>(SETTING_KEY_COMMUNITY, EMPTY_COMMUNITY_STATE),
        );
        const prevMeta = community.profilesMeta[auth.sub] || {};
        const parsedFee =
          typeof body.chatFeeUsd === 'number' || typeof body.chatFeeUsd === 'string'
            ? Number(body.chatFeeUsd)
            : NaN;
        const nextFee = Number.isFinite(parsedFee)
          ? Math.max(0, Math.min(5000, Number(parsedFee.toFixed(2))))
          : prevMeta.chatFeeUsd || 0;
        const nextMode: ChatAccessMode =
          body.chatAccessMode !== undefined
            ? body.chatAccessMode === 'paid' && nextFee > 0
              ? 'paid'
              : 'free'
            : prevMeta.chatAccessMode === 'paid' && nextFee > 0
              ? 'paid'
              : 'free';

        community.profilesMeta[auth.sub] = {
          ...prevMeta,
          handle:
            typeof body.handle === 'string'
              ? normalizeHandle(cleanText(body.handle, 40), updated.stageName, updated.referenceId)
              : prevMeta.handle || normalizeHandle('', updated.stageName, updated.referenceId),
          bio: typeof body.bio === 'string' ? cleanText(body.bio, 600) : prevMeta.bio || '',
          photoUrl: uploadedAsset?.publicUrl || prevMeta.photoUrl,
          photoAssetId: uploadedAsset?.id || prevMeta.photoAssetId,
          chatAccessMode: nextMode,
          chatFeeUsd: nextMode === 'paid' ? nextFee : 0,
          chatPayoutMethod:
            typeof body.chatPayoutMethod === 'string'
              ? cleanText(body.chatPayoutMethod, 80)
              : prevMeta.chatPayoutMethod,
          chatPayoutDetails:
            typeof body.chatPayoutDetails === 'string'
              ? cleanText(body.chatPayoutDetails, 240)
              : prevMeta.chatPayoutDetails,
        };
        await repo.saveSettingJson(SETTING_KEY_COMMUNITY, community);

        return json({ ok: true, profile: enrichArtistProfile(updated, community) }, 200, secHeaders);
      }

      if (method === 'POST' && pathname === '/api/artists/me/submissions') {
        const auth = await authenticateRequest(request, env, repo, ['artist'], secHeaders);
        if (auth instanceof Response) return auth;
        const body = await readJsonBody(request);
        if (!body) return json({ error: 'Invalid JSON request.' }, 400, secHeaders);

        const songTitle = cleanText(body.songTitle, 160);
        const contentLink = cleanText(body.contentLink, 400);
        const platform = cleanText(body.platform, 80);
        const objective = cleanText(body.objective, 160);
        const notes = cleanText(body.notes, 1000);

        if (!songTitle || !isValidHttpUrl(contentLink) || !platform || !objective) {
          return json(
            { error: 'Please enter a song/content title, valid http(s) content link, platform, and objective.' },
            400,
            secHeaders,
          );
        }

        const db = await repo.readFullDatabase();
        const artist = db.artist_accounts.find((a) => a.id === auth.sub);
        if (!artist) return json({ error: 'Artist account not found.' }, 404, secHeaders);

        const submission = await repo.insertArtistSubmission({
          referenceId: makeRef('LNK'),
          artistId: artist.id,
          artistStageName: artist.stageName,
          artistEmail: artist.email,
          songTitle,
          contentLink,
          platform,
          objective,
          notes,
          status: 'pending_review',
          baseViews: 0,
          liveRatePerSec: 0,
        });

        return json(
          {
            ok: true,
            submission: { ...submission, liveViews: 0 },
            message:
              'Link sent directly to Admin. Review takes 15 minutes up to 24 hours. Live counts start immediately after Admin approval.',
          },
          201,
          secHeaders,
        );
      }

      // ==================== PASSWORD RECOVERY, COMMUNITY, CHAT & AFFILIATION ====================

      if (method === 'POST' && pathname === '/api/auth/forgot-password') {
        const body = await readJsonBody(request);
        if (!body) return json({ error: 'Invalid JSON request.' }, 400, secHeaders);
        const email = cleanText(body.email, 160).toLowerCase();
        const role = body.role === 'artist' ? 'artist' : 'creator';
        if (!EMAIL_REGEX.test(email)) {
          return json({ error: 'Please enter a valid account email address.' }, 400, secHeaders);
        }
        const resendKey = (env.RESEND_API_KEY || '').trim();
        if (!resendKey) {
          return json(
            {
              error:
                'Official email password recovery requires RESEND_API_KEY to be configured on Cloudflare Secrets. Please contact VYBZ Admin.',
            },
            503,
            secHeaders,
          );
        }

        const db = await repo.readFullDatabase();
        const account =
          role === 'creator'
            ? db.creator_accounts.find((c) => c.email.trim().toLowerCase() === email)
            : db.artist_accounts.find((a) => a.email.trim().toLowerCase() === email);

        if (account) {
          const pepper = (env.SESSION_SECRET || env.SUPABASE_SERVICE_ROLE_KEY || 'vybz-reset').trim();
          const code = generateSixDigitCode();
          const codeHash = await hashPasswordResetCode(email, role, code, pepper);
          const now = Date.now();
          const existingResets = normalizePasswordResets(
            await repo.getSettingJson<PasswordResetRecord[]>(SETTING_KEY_PASSWORD_RESETS, []),
          );
          const nextResets = existingResets.filter(
            (r) => Date.parse(r.expiresAt) > now && !(r.email === email && r.role === role),
          );

          nextResets.push({
            id: crypto.randomUUID(),
            email,
            role,
            codeHash,
            expiresAt: new Date(now + 15 * 60 * 1000).toISOString(),
            attempts: 0,
            createdAt: new Date(now).toISOString(),
          });
          await repo.saveSettingJson(SETTING_KEY_PASSWORD_RESETS, nextResets);

          try {
            await sendPasswordResetEmailViaResend({
              resendApiKey: resendKey,
              fromEmail: (env.EMAIL_FROM || 'VYBZNETWORK <no-reply@vybznetwork.com>').trim(),
              toEmail: account.email,
              recipientName: account.stageName,
              role,
              code,
              appUrl: env.APP_URL,
            });
          } catch (mailErr) {
            await repo.saveSettingJson(SETTING_KEY_PASSWORD_RESETS, existingResets).catch(() => {});
            const mailMsg =
              mailErr instanceof Error ? mailErr.message : 'Email delivery service error.';
            console.error('[Worker Password Reset Email Error]', role, mailMsg);
            return json({ error: mailMsg }, 502, secHeaders);
          }
        }

        return json(
          {
            ok: true,
            message:
              'If a matching account exists in this portal, your 6-digit verification code has been sent. Check Inbox and Spam/Junk from no-reply@vybznetwork.com.',
          },
          200,
          secHeaders,
        );
      }

      if (method === 'POST' && pathname === '/api/auth/reset-password') {
        const body = await readJsonBody(request);
        if (!body) return json({ error: 'Invalid JSON request.' }, 400, secHeaders);
        const email = cleanText(body.email, 160).toLowerCase();
        const role = body.role === 'artist' ? 'artist' : 'creator';
        const code = cleanText(body.code, 16);
        const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
        const confirmPassword =
          typeof body.confirmPassword === 'string' ? body.confirmPassword : newPassword;

        if (!EMAIL_REGEX.test(email) || !code || newPassword.length < 6) {
          return json(
            { error: 'Valid email, 6-digit code, and new password (minimum 6 characters) are required.' },
            400,
            secHeaders,
          );
        }
        if (newPassword !== confirmPassword) {
          return json({ error: 'Passwords do not match.' }, 400, secHeaders);
        }

        const pepper = (env.SESSION_SECRET || env.SUPABASE_SERVICE_ROLE_KEY || 'vybz-reset').trim();
        const resets = normalizePasswordResets(
          await repo.getSettingJson<PasswordResetRecord[]>(SETTING_KEY_PASSWORD_RESETS, []),
        );
        const entry = resets.find((r) => r.email === email && r.role === role && !r.usedAt);
        if (!entry) {
          return json({ error: 'No active reset request found. Please request a new code.' }, 400, secHeaders);
        }
        if (Date.parse(entry.expiresAt) <= Date.now()) {
          return json({ error: 'Verification code has expired. Please request a new code.' }, 400, secHeaders);
        }
        if (entry.attempts >= 5) {
          return json({ error: 'Too many invalid attempts. Please request a new code.' }, 400, secHeaders);
        }

        const submittedHash = await hashPasswordResetCode(email, role, code, pepper);
        if (!(await timingSafeCompareStrings(submittedHash, entry.codeHash))) {
          entry.attempts += 1;
          await repo.saveSettingJson(SETTING_KEY_PASSWORD_RESETS, resets);
          return json({ error: 'Invalid verification code. Please check your email and try again.' }, 400, secHeaders);
        }

        entry.usedAt = new Date().toISOString();
        await repo.saveSettingJson(SETTING_KEY_PASSWORD_RESETS, resets);

        const { hash, salt } = hashPasswordScrypt(newPassword);
        const db = await repo.readFullDatabase();
        if (role === 'creator') {
          const account = db.creator_accounts.find((c) => c.email.toLowerCase() === email);
          if (!account) return json({ error: 'Account not found.' }, 404, secHeaders);
          await repo.updateCreatorAccount(account.id, { password_hash: hash, password_salt: salt });
        } else {
          const account = db.artist_accounts.find((a) => a.email.toLowerCase() === email);
          if (!account) return json({ error: 'Account not found.' }, 404, secHeaders);
          await repo.updateArtistAccount(account.id, { password_hash: hash, password_salt: salt });
        }

        return json({ ok: true, message: 'Password updated successfully. You can now sign in.' }, 200, secHeaders);
      }

      const peerPrivacyError =
        'Direct peer chat and member browsing are disabled for privacy. Use Sound Campaigns and the Top 20 Leaderboard instead.';

      if (pathname.startsWith('/api/community/')) {
        return json({ error: peerPrivacyError, disabled: true }, 403, secHeaders);
      }

      if (method === 'GET' && pathname === '/api/sound-campaigns') {
        const [db, rawSoundHub] = await Promise.all([
          repo.readFullDatabase(),
          repo.getSettingJson<SoundHubState>(SETTING_KEY_SOUND_HUB, EMPTY_SOUND_HUB_STATE),
        ]);
        const soundHub = normalizeSoundHubState(rawSoundHub);
        return json(
          { campaigns: buildPublicSoundCampaigns(soundHub, db.creator_posts, { includeAllStatuses: false }) },
          200,
          { ...secHeaders, 'Cache-Control': 'no-store' },
        );
      }

      if (method === 'GET' && pathname === '/api/artists/me/sound-campaigns') {
        const auth = await authenticateRequest(request, env, repo, ['artist'], secHeaders);
        if (auth instanceof Response) return auth;
        const [db, rawSoundHub] = await Promise.all([
          repo.readFullDatabase(),
          repo.getSettingJson<SoundHubState>(SETTING_KEY_SOUND_HUB, EMPTY_SOUND_HUB_STATE),
        ]);
        const soundHub = normalizeSoundHubState(rawSoundHub);
        return json(
          { campaigns: buildPublicSoundCampaigns(soundHub, db.creator_posts, { artistId: auth.sub }) },
          200,
          { ...secHeaders, 'Cache-Control': 'no-store' },
        );
      }

      if (method === 'POST' && pathname === '/api/artists/me/sound-campaigns') {
        const auth = await authenticateRequest(request, env, repo, ['artist'], secHeaders);
        if (auth instanceof Response) return auth;
        const body = await readJsonBody(request);
        if (!body) return json({ error: 'Invalid JSON request.' }, 400, secHeaders);

        const title = cleanText(body.title, 140);
        const soundTitle = cleanText(body.soundTitle, 140);
        const soundUrl = cleanText(body.soundUrl, 500);
        const rawCover = typeof body.coverImageUrl === 'string' ? cleanText(body.coverImageUrl, 500) : '';
        const coverImageUrl = rawCover && (isValidMediaUrl(rawCover) || isValidHttpUrl(rawCover)) ? rawCover : undefined;
        const accentColor = cleanText(body.accentColor, 20) || '#3d281f';
        const prizePoolUsd = Number(body.prizePoolUsd || 0);
        const daysInput = Number(body.durationDays || 14);
        const rawEndsAt = cleanText(body.endsAt, 60);
        const endsAt =
          rawEndsAt && Number.isFinite(Date.parse(rawEndsAt))
            ? new Date(rawEndsAt).toISOString()
            : new Date(Date.now() + Math.max(1, Math.min(180, Math.floor(daysInput || 14))) * 86400000).toISOString();
        const soundsCount = Number(body.soundsCount || 1);
        const requirements = cleanText(body.requirements, 1200) || 'Use this official sound on TikTok, post publicly, and paste your video link on VYBZ for quality review.';
        const inspirationNotes = cleanText(body.inspirationNotes, 800) || undefined;

        if (!title || !soundTitle || !isValidHttpUrl(soundUrl)) {
          return json({ error: 'Please provide a campaign title, sound title, and valid http(s) TikTok sound link.' }, 400, secHeaders);
        }

        const [db, rawComm, rawSoundHub] = await Promise.all([
          repo.readCommunityTables(),
          repo.getSettingJson<CommunityState>(SETTING_KEY_COMMUNITY, EMPTY_COMMUNITY_STATE),
          repo.getSettingJson<SoundHubState>(SETTING_KEY_SOUND_HUB, EMPTY_SOUND_HUB_STATE),
        ]);
        const artist = db.artist_accounts.find((a) => a.id === auth.sub);
        const community = normalizeCommunityState(rawComm);
        const soundHub = normalizeSoundHubState(rawSoundHub);
        const nowIso = new Date().toISOString();
        const campaign: SoundCampaignRecord = {
          id: crypto.randomUUID(),
          referenceId: makeRef('SND'),
          artistId: auth.sub,
          artistStageName: artist?.stageName || auth.name || 'Artist',
          artistHandle: community.profilesMeta[auth.sub]?.handle || undefined,
          title,
          soundTitle,
          soundUrl,
          coverImageUrl,
          accentColor: /^#[0-9a-fA-F]{6}$/.test(accentColor) ? accentColor : '#3d281f',
          prizePoolUsd: Number.isFinite(prizePoolUsd) ? Math.max(0, Number(prizePoolUsd.toFixed(2))) : 0,
          endsAt,
          soundsCount: Number.isFinite(soundsCount) ? Math.max(1, Math.min(50, Math.floor(soundsCount))) : 1,
          requirements,
          inspirationNotes,
          status: 'active',
          isFeatured: false,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        soundHub.campaigns.unshift(campaign);
        await repo.saveSettingJson(SETTING_KEY_SOUND_HUB, soundHub);
        return json(
          {
            ok: true,
            campaign,
            message:
              'Your sound is now LIVE in Work with Artists! All creators can immediately use it on TikTok and earn money.',
          },
          201,
          secHeaders,
        );
      }

      if (method === 'GET' && pathname === '/api/leaderboard/top-creators') {
        const [db, rawComm, rawSoundHub] = await Promise.all([
          repo.readFullDatabase(),
          repo.getSettingJson<CommunityState>(SETTING_KEY_COMMUNITY, EMPTY_COMMUNITY_STATE),
          repo.getSettingJson<SoundHubState>(SETTING_KEY_SOUND_HUB, EMPTY_SOUND_HUB_STATE),
        ]);
        const leaders = buildTop20Leaderboard(
          db.creator_accounts,
          db.creator_posts,
          normalizeCommunityState(rawComm),
          normalizeSoundHubState(rawSoundHub),
        );
        return json({ leaders, updatedAt: new Date().toISOString() }, 200, {
          ...secHeaders,
          'Cache-Control': 'no-store',
        });
      }

      if (method === 'GET' && pathname === '/api/winners') {
        const rawSoundHub = await repo.getSettingJson<SoundHubState>(SETTING_KEY_SOUND_HUB, EMPTY_SOUND_HUB_STATE);
        const winners = buildPublicWinnersList(normalizeSoundHubState(rawSoundHub), false);
        return json({ winners }, 200, { ...secHeaders, 'Cache-Control': 'no-store' });
      }

      // ==================== 5-TIER PACKAGES & FLEXIBLE CHECKOUT ====================

      if (method === 'GET' && pathname === '/api/packages') {
        const authHeader = request.headers.get('authorization') || '';
        const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
        const viewer = bearerToken ? await verifySessionToken(bearerToken, env) : null;
        const [rawPkgs, rawComm] = await Promise.all([
          repo.getSettingJson<PackagesState>(SETTING_KEY_PACKAGES, DEFAULT_PACKAGES_STATE),
          repo.getSettingJson<CommunityState>(SETTING_KEY_COMMUNITY, EMPTY_COMMUNITY_STATE),
        ]);
        const packagesState = normalizePackagesState(rawPkgs);
        const community = normalizeCommunityState(rawComm);
        return json(
          {
            plans: packagesState.plans,
            paymentInstructions: packagesState.paymentInstructions,
            paymentMethods: packagesState.paymentMethods || [],
            myPackage: viewer?.sub
              ? resolveUserPackageSummary(packagesState, community, viewer.sub)
              : null,
          },
          200,
          { ...secHeaders, 'Cache-Control': 'no-store' },
        );
      }

      if (method === 'POST' && pathname === '/api/account/package/select-free') {
        const auth = await authenticateRequest(request, env, repo, ['creator', 'artist'], secHeaders);
        if (auth instanceof Response) return auth;
        const [db, rawComm, rawPkgs] = await Promise.all([
          repo.readCommunityTables(),
          repo.getSettingJson<CommunityState>(SETTING_KEY_COMMUNITY, EMPTY_COMMUNITY_STATE),
          repo.getSettingJson<PackagesState>(SETTING_KEY_PACKAGES, DEFAULT_PACKAGES_STATE),
        ]);
        const account = findCommunityUserAccount(db, auth.sub);
        if (!account) return json({ error: 'Member account not found or suspended.' }, 404, secHeaders);
        const packagesState = normalizePackagesState(rawPkgs);
        const freePlan = packagesState.plans.find((p) => p.id === 'free');
        if (!freePlan || !freePlan.isActive) {
          return json(
            { error: 'The Free tier is currently disabled by Admin. Please choose a Paid package.' },
            400,
            secHeaders,
          );
        }
        const community = normalizeCommunityState(rawComm);
        const prevMeta = community.profilesMeta[auth.sub] || {};
        community.profilesMeta[auth.sub] = {
          ...prevMeta,
          selectedPackageId: 'free',
          packageActivatedAt: new Date().toISOString(),
        };
        await repo.saveSettingJson(SETTING_KEY_COMMUNITY, community);
        const summary = resolveUserPackageSummary(packagesState, community, auth.sub);
        return json(
          {
            ok: true,
            packageSummary: summary,
            message: `Free Plan active (${summary.platformFeePercent}% platform fee applies per payout). Upgrade anytime to keep 100%!`,
          },
          200,
          secHeaders,
        );
      }

      if (method === 'POST' && pathname === '/api/account/package/purchase') {
        const auth = await authenticateRequest(request, env, repo, ['creator', 'artist'], secHeaders);
        if (auth instanceof Response) return auth;
        const body = await readJsonBody(request);
        if (!body) return json({ error: 'Invalid JSON request.' }, 400, secHeaders);

        const packageId = cleanText(body.packageId, 30) as PackageTierId;
        const payMethod = cleanText(body.method, 30) as PackagePaymentMethod;
        const transactionRef = cleanText(body.transactionRef, 120);
        const payerNote = cleanText(body.payerNote, 400);
        const rawCustomAmount = body.customAmountUsd;
        const customAmountUsd =
          rawCustomAmount !== undefined && rawCustomAmount !== null && rawCustomAmount !== ''
            ? Number(rawCustomAmount)
            : undefined;
        const rawDetails = (body.paymentDetails || {}) as Record<string, unknown>;

        if (!isValidPaidPackageTierId(packageId)) {
          return json({ error: 'Select one of the Paid or Custom packages.' }, 400, secHeaders);
        }
        if (!isValidPackagePaymentMethod(payMethod)) {
          return json(
            { error: 'Select a valid payment method (Mobile Money, Wire Transfer, PayPal, or Card/Other).' },
            400,
            secHeaders,
          );
        }
        const validated = validatePackagePaymentDetails(payMethod, rawDetails);
        if (validated.error || !validated.details) {
          return json({ error: validated.error || 'Please provide payment sender details.' }, 400, secHeaders);
        }

        const [db, rawPkgs] = await Promise.all([
          repo.readCommunityTables(),
          repo.getSettingJson<PackagesState>(SETTING_KEY_PACKAGES, DEFAULT_PACKAGES_STATE),
        ]);
        const account = findCommunityUserAccount(db, auth.sub);
        if (!account) return json({ error: 'Member account not found or suspended.' }, 404, secHeaders);
        const packagesState = normalizePackagesState(rawPkgs);
        const plan = packagesState.plans.find((p) => p.id === packageId);
        if (!plan || !plan.isActive || plan.id === 'free') {
          return json({ error: 'Please choose a valid active Paid or Custom package.' }, 400, secHeaders);
        }

        const isCustomAmount = Boolean(
          (plan.isCustomQuote || plan.priceUsd <= 0) &&
            typeof customAmountUsd === 'number' &&
            Number.isFinite(customAmountUsd) &&
            customAmountUsd > 0,
        );
        const amountUsd = isCustomAmount
          ? Number(Math.min(100000, customAmountUsd!).toFixed(2))
          : plan.priceUsd;
        if (amountUsd <= 0) {
          return json(
            { error: `Please enter your proposed USD amount for ${plan.name}.` },
            400,
            secHeaders,
          );
        }

        const alreadyPending = packagesState.orders.find(
          (o) =>
            o.userId === account.id &&
            o.packageId === plan.id &&
            o.status === 'pending_admin',
        );
        if (alreadyPending) {
          return json(
            {
              error: `You already have a pending payment (${alreadyPending.referenceId}) for ${plan.name} awaiting Admin confirmation.`,
            },
            400,
            secHeaders,
          );
        }

        const order: PackageOrderRecord = {
          id: crypto.randomUUID(),
          referenceId: makeRef('PKG'),
          userId: account.id,
          userRole: account.role,
          userName: account.stageName,
          userEmail: account.email,
          packageId: plan.id,
          packageName: plan.name,
          amountUsd,
          isCustomAmount,
          method: payMethod,
          paymentDetails: validated.details,
          transactionRef: transactionRef || undefined,
          payerNote: payerNote || undefined,
          status: 'pending_admin',
          createdAt: new Date().toISOString(),
        };
        packagesState.orders.push(order);
        if (packagesState.orders.length > 2000) {
          packagesState.orders = packagesState.orders.slice(-2000);
        }
        await repo.saveSettingJson(SETTING_KEY_PACKAGES, packagesState);

        return json(
          {
            ok: true,
            order,
            message: `Payment submitted (${order.referenceId}) for ${order.packageName} ($${order.amountUsd.toFixed(2)}). Once Admin verifies, your membership activates immediately!`,
          },
          201,
          secHeaders,
        );
      }

      if (method === 'GET' && pathname === '/api/affiliation/me') {
        const auth = await authenticateRequest(request, env, repo, ['creator', 'artist'], secHeaders);
        if (auth instanceof Response) return auth;
        const [db, rawAff] = await Promise.all([
          repo.readCommunityTables(),
          repo.getSettingJson<AffiliationState>(SETTING_KEY_AFFILIATION, EMPTY_AFFILIATION_STATE),
        ]);
        const account = findCommunityUserAccount(db, auth.sub);
        if (!account) return json({ error: 'Account not found.' }, 404, secHeaders);
        const dashboard = buildAffiliationDashboard(
          db,
          normalizeAffiliationState(rawAff),
          auth.sub,
          account.referenceId,
        );
        return json(dashboard, 200, secHeaders);
      }

      if (method === 'POST' && pathname === '/api/affiliation/withdraw') {
        const auth = await authenticateRequest(request, env, repo, ['creator', 'artist'], secHeaders);
        if (auth instanceof Response) return auth;
        const body = await readJsonBody(request);
        if (!body) return json({ error: 'Invalid JSON request.' }, 400, secHeaders);

        const amountUsd = Number(body.amountUsd);
        const withdrawalMethod = cleanText(body.method, 30) as WithdrawalMethod;
        const note = cleanText(body.note, 400);
        const rawDetails = (body.paymentDetails || {}) as Record<string, unknown>;

        if (!['mpesa', 'wire_transfer', 'paypal'].includes(withdrawalMethod)) {
          return json({ error: 'Select M-Pesa, Wire Transfer, or PayPal.' }, 400, secHeaders);
        }
        const validated = validateWithdrawalPaymentDetails(withdrawalMethod, rawDetails);
        if (validated.error || !validated.details) {
          return json({ error: validated.error || 'Invalid payment details.' }, 400, secHeaders);
        }

        const [db, rawAff] = await Promise.all([
          repo.readFullDatabase(),
          repo.getSettingJson<AffiliationState>(SETTING_KEY_AFFILIATION, EMPTY_AFFILIATION_STATE),
        ]);
        const account = findCommunityUserAccount(db, auth.sub);
        if (!account) return json({ error: 'Account not found or suspended.' }, 404, secHeaders);

        const affiliation = normalizeAffiliationState(rawAff);
        const summary = buildAffiliationDashboard(db, affiliation, auth.sub, account.referenceId);
        const roundedAmount = Number(amountUsd.toFixed(2));
        if (!Number.isFinite(roundedAmount) || roundedAmount <= 0) {
          return json({ error: 'Enter any withdrawal amount greater than $0.00.' }, 400, secHeaders);
        }
        if (roundedAmount > summary.availableBalanceUsd) {
          return json(
            {
              error: `Requested amount ($${roundedAmount.toFixed(2)}) exceeds your available affiliation bonus ($${summary.availableBalanceUsd.toFixed(2)}).`,
            },
            400,
            secHeaders,
          );
        }

        const withdrawal = createAffWithdrawalRecord({
          userId: account.id,
          userRole: account.role,
          stageName: account.stageName,
          email: account.email,
          amountUsd: roundedAmount,
          method: withdrawalMethod,
          paymentDetails: validated.details,
          note,
        });
        affiliation.withdrawals.push(withdrawal);
        await repo.saveSettingJson(SETTING_KEY_AFFILIATION, affiliation);

        return json(
          {
            ok: true,
            withdrawal,
            message: `Affiliation bonus withdrawal (${withdrawal.referenceId}) submitted for immediate Admin processing.`,
          },
          201,
          secHeaders,
        );
      }

      // ==================== ADMIN AUTH & OVERSIGHT ====================

      if (method === 'GET' && pathname === '/api/admin/setup-status') {
        const cred = await repo.getAdminCredential();
        if (cred) {
          return json(
            { configured: true, usesEnvSecret: false, tokenVersion: cred.tokenVersion || 1 },
            200,
            secHeaders,
          );
        }
        const envPass = (env.ADMIN_PASSCODE || '').trim();
        if (envPass) {
          return json({ configured: true, usesEnvSecret: true, tokenVersion: 1 }, 200, secHeaders);
        }
        return json({ configured: false, usesEnvSecret: false, tokenVersion: 1 }, 200, secHeaders);
      }

      if (method === 'POST' && pathname === '/api/admin/claim') {
        const body = await readJsonBody(request);
        if (!body) return json({ error: 'Invalid JSON request.' }, 400, secHeaders);
        const passcode = typeof body.passcode === 'string' ? body.passcode.trim() : '';
        if (passcode.length < 8) {
          return json({ error: 'Admin password must be at least 8 characters.' }, 400, secHeaders);
        }
        const existingCred = await repo.getAdminCredential();
        if (existingCred || (env.ADMIN_PASSCODE || '').trim()) {
          return json({ error: 'Admin password is already configured. Please sign in.' }, 400, secHeaders);
        }
        const { hash, salt } = hashPasswordScrypt(passcode);
        const cred: AdminCredentialRecord = {
          hash,
          salt,
          tokenVersion: 1,
          claimedAt: new Date().toISOString(),
        };
        await repo.saveAdminCredential(cred);
        await repo
          .insertSecurityLog({
            eventType: 'admin_password_claimed',
            actorRole: 'admin',
            ipAddress: clientIp,
            path: pathname,
          })
          .catch(() => undefined);

        const token = await signSessionToken(
          { sub: 'admin', role: 'admin', email: 'admin@vybz.local', name: 'VYBZ Admin', ver: 1 },
          env,
        );
        return json({ ok: true, token }, 201, secHeaders);
      }

      if (method === 'POST' && pathname === '/api/admin/login') {
        const body = await readJsonBody(request);
        if (!body) return json({ error: 'Invalid JSON request.' }, 400, secHeaders);
        const passcode = typeof body.passcode === 'string' ? body.passcode.trim() : '';
        const envPass = (env.ADMIN_PASSCODE || '').trim();
        const cred = await repo.getAdminCredential();

        let valid = false;
        let tokenVersion = 1;
        if (cred) {
          valid = await verifyPassword(passcode, cred.hash, cred.salt);
          tokenVersion = cred.tokenVersion || 1;
        } else if (envPass) {
          valid = await timingSafeCompareStrings(passcode, envPass);
        } else {
          return json({ error: 'Admin password is not configured yet. Set it up first.' }, 400, secHeaders);
        }

        if (!valid) {
          await repo
            .insertSecurityLog({
              eventType: 'admin_login_failed',
              actorRole: 'anonymous',
              ipAddress: clientIp,
              path: pathname,
            })
            .catch(() => undefined);
          return json({ error: 'Invalid admin password.' }, 401, secHeaders);
        }

        await repo
          .insertSecurityLog({
            eventType: 'admin_login_succeeded',
            actorRole: 'admin',
            actorId: 'admin',
            ipAddress: clientIp,
            path: pathname,
          })
          .catch(() => undefined);

        const token = await signSessionToken(
          {
            sub: 'admin',
            role: 'admin',
            email: 'admin@vybz.local',
            name: 'VYBZ Admin',
            ver: tokenVersion,
          },
          env,
        );
        return json({ ok: true, token }, 200, secHeaders);
      }

      if (method === 'POST' && pathname === '/api/admin/change-password') {
        const auth = await authenticateRequest(request, env, repo, ['admin'], secHeaders);
        if (auth instanceof Response) return auth;
        const body = await readJsonBody(request);
        if (!body) return json({ error: 'Invalid JSON request.' }, 400, secHeaders);

        const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
        const newPassword = typeof body.newPassword === 'string' ? body.newPassword.trim() : '';
        if (newPassword.length < 8) {
          return json({ error: 'New admin password must be at least 8 characters.' }, 400, secHeaders);
        }

        const cred = await repo.getAdminCredential();
        const envPass = (env.ADMIN_PASSCODE || '').trim();
        let currentValid = false;
        let nextVer = 2;
        if (cred) {
          currentValid = await verifyPassword(currentPassword, cred.hash, cred.salt);
          nextVer = (cred.tokenVersion || 1) + 1;
        } else if (envPass) {
          currentValid = await timingSafeCompareStrings(currentPassword, envPass);
        }

        if (!currentValid) {
          return json({ error: 'Current admin password is incorrect.' }, 400, secHeaders);
        }

        const { hash, salt } = hashPasswordScrypt(newPassword);
        await repo.saveAdminCredential({
          hash,
          salt,
          tokenVersion: nextVer,
          claimedAt: new Date().toISOString(),
        });
        await repo
          .insertSecurityLog({
            eventType: 'admin_password_changed',
            actorRole: 'admin',
            actorId: auth.sub,
            ipAddress: clientIp,
            path: pathname,
            details: { tokenVersion: nextVer },
          })
          .catch(() => undefined);

        const token = await signSessionToken(
          { sub: 'admin', role: 'admin', email: 'admin@vybz.local', name: 'VYBZ Admin', ver: nextVer },
          env,
        );
        return json(
          { ok: true, token, message: 'Admin password changed successfully. Older sessions invalidated.' },
          200,
          secHeaders,
        );
      }

      // ==================== PERSISTENT MEDIA UPLOAD & LIBRARY ====================

      if (
        method === 'POST' &&
        (pathname === '/api/admin/upload-media' || pathname === '/api/admin/upload-image')
      ) {
        const auth = await authenticateRequest(request, env, repo, ['admin'], secHeaders);
        if (auth instanceof Response) return auth;

        try {
          const contentType = request.headers.get('Content-Type') || '';
          let bytes: Uint8Array;
          let declaredMime: string | undefined;
          let originalFilename: string | undefined;
          let hint = 'site';
          let altText: string | undefined;
          let allowedKind: MediaKind | undefined =
            pathname === '/api/admin/upload-image' ? 'image' : undefined;

          if (contentType.includes('multipart/form-data')) {
            const form = await request.formData();
            const file = form.get('file');
            if (!(file instanceof File)) {
              return json({ error: 'Please select a valid image or video file.' }, 400, secHeaders);
            }
            if (file.size > MAX_VIDEO_BYTES) {
              return json({ error: 'Uploaded file exceeds the 50 MB size limit.' }, 413, secHeaders);
            }
            bytes = new Uint8Array(await file.arrayBuffer());
            declaredMime = file.type || undefined;
            originalFilename = cleanText(file.name, 160) || undefined;
            hint = cleanText(form.get('hint'), 40) || 'site';
            altText = cleanText(form.get('altText'), 240) || undefined;
            const kindParam = cleanText(form.get('mediaKind') || form.get('kind'), 20);
            if (kindParam === 'image' || kindParam === 'video') allowedKind = kindParam;
          } else {
            const body = await readJsonBody(request);
            if (!body || typeof body.dataUrl !== 'string' || !body.dataUrl) {
              return json(
                { error: 'Please select a valid image (JPEG, PNG, WebP, GIF) or video (MP4, WebM, MOV) file.' },
                400,
                secHeaders,
              );
            }
            hint = cleanText(body.hint, 40) || 'site';
            altText = cleanText(body.altText, 240) || undefined;
            if (body.mediaKind === 'image' || body.mediaKind === 'video') {
              allowedKind = body.mediaKind;
            }
            const parsed = parseDataUrlToBytes(body.dataUrl, allowedKind);
            bytes = parsed.bytes;
            declaredMime = parsed.spec.mimeType;
          }

          const asset = await uploadMediaToSupabase(supabase, repo, mediaBucket, {
            bytes,
            declaredMime,
            hint,
            originalFilename,
            altText,
            uploadedBy: auth.sub,
            allowedKind,
          });

          await repo
            .insertSecurityLog({
              eventType: 'media_uploaded',
              actorRole: 'admin',
              actorId: auth.sub,
              ipAddress: clientIp,
              path: pathname,
              details: {
                assetId: asset.id,
                mediaType: asset.mediaType,
                mimeType: asset.mimeType,
                sizeBytes: asset.sizeBytes,
                storageProvider: 'supabase',
              },
            })
            .catch(() => undefined);

          return json(
            {
              ok: true,
              mediaAsset: asset,
              imageUrl: asset.publicUrl,
              mediaUrl: asset.publicUrl,
              mediaType: asset.mediaType,
              storageProvider: 'supabase',
            },
            201,
            secHeaders,
          );
        } catch (err) {
          await repo
            .insertSecurityLog({
              eventType: 'upload_rejected',
              actorRole: 'admin',
              actorId: auth.sub,
              ipAddress: clientIp,
              path: pathname,
              details: { reason: err instanceof Error ? err.message : 'Upload rejected' },
            })
            .catch(() => undefined);
          return json(
            { error: err instanceof Error ? err.message : 'Unable to upload media.' },
            400,
            secHeaders,
          );
        }
      }

      if (method === 'GET' && pathname === '/api/admin/media') {
        const auth = await authenticateRequest(request, env, repo, ['admin'], secHeaders);
        if (auth instanceof Response) return auth;
        const db = await repo.readFullDatabase();
        const assets = db.media_assets
          .slice()
          .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
          .map((m) => ({ ...m, usedIn: findMediaReferences(db, m) }));
        return json({ assets }, 200, secHeaders);
      }

      if (
        (method === 'PATCH' || method === 'DELETE') &&
        pathname.startsWith('/api/admin/media/')
      ) {
        const auth = await authenticateRequest(request, env, repo, ['admin'], secHeaders);
        if (auth instanceof Response) return auth;
        const id = pathname.slice('/api/admin/media/'.length);

        if (method === 'PATCH') {
          const body = await readJsonBody(request);
          if (!body) return json({ error: 'Invalid JSON request.' }, 400, secHeaders);
          const updates: { originalFilename?: string; altText?: string } = {};
          if (typeof body.originalFilename === 'string') {
            updates.originalFilename = cleanText(body.originalFilename, 160);
          }
          if (typeof body.altText === 'string') {
            updates.altText = cleanText(body.altText, 240);
          }
          const updated = await repo.updateMediaAsset(id, updates);
          if (!updated) return json({ error: 'Media asset not found.' }, 404, secHeaders);
          await repo
            .insertSecurityLog({
              eventType: 'media_updated',
              actorRole: 'admin',
              actorId: auth.sub,
              ipAddress: clientIp,
              path: pathname,
              details: { assetId: id },
            })
            .catch(() => undefined);
          return json({ ok: true, mediaAsset: updated }, 200, secHeaders);
        }

        const force = url.searchParams.get('force') === 'true';
        const db = await repo.readFullDatabase();
        const asset = db.media_assets.find((m) => m.id === id);
        if (!asset) {
          return json({ error: 'Media asset not found.' }, 404, secHeaders);
        }

        const refs = findMediaReferences(db, asset);
        if (refs.length > 0 && !force) {
          return json(
            { error: `Cannot delete media asset still referenced by: ${refs.join(', ')}. Remove or update references first.` },
            409,
            secHeaders,
          );
        }

        await repo.deleteMediaAsset(asset.id);
        await supabase.storage
          .from(asset.bucket || mediaBucket)
          .remove([asset.storagePath])
          .catch(() => undefined);

        await repo
          .insertSecurityLog({
            eventType: 'media_deleted',
            actorRole: 'admin',
            actorId: auth.sub,
            ipAddress: clientIp,
            path: pathname,
            details: { assetId: id, force },
          })
          .catch(() => undefined);

        return json({ ok: true }, 200, secHeaders);
      }

      // ==================== ADMIN OVERVIEW & CMS ====================

      if (method === 'GET' && pathname === '/api/admin/overview') {
        const auth = await authenticateRequest(request, env, repo, ['admin'], secHeaders);
        if (auth instanceof Response) return auth;
        const [db, rawComm, rawAff, rawSoundHub, rawPkgs] = await Promise.all([
          repo.readFullDatabase(),
          repo.getSettingJson<CommunityState>(SETTING_KEY_COMMUNITY, EMPTY_COMMUNITY_STATE),
          repo.getSettingJson<AffiliationState>(SETTING_KEY_AFFILIATION, EMPTY_AFFILIATION_STATE),
          repo.getSettingJson<SoundHubState>(SETTING_KEY_SOUND_HUB, EMPTY_SOUND_HUB_STATE),
          repo.getSettingJson<PackagesState>(SETTING_KEY_PACKAGES, DEFAULT_PACKAGES_STATE),
        ]);
        const community = normalizeCommunityState(rawComm);
        const affiliation = normalizeAffiliationState(rawAff);
        const soundHub = normalizeSoundHubState(rawSoundHub);
        const packagesState = normalizePackagesState(rawPkgs);

        const artistSubmissions = db.artist_submissions
          .slice()
          .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
          .map((s) => ({ ...s, liveViews: computeLiveViews(s) }));

        const creatorPosts = db.creator_posts
          .slice()
          .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
          .map((p) => ({
            ...enrichCreatorPostWithSoundMeta(p, soundHub),
            liveViews: computeLiveViews(p),
            earningsUsd: computePostEarningsUsd(p),
          }));

        const creators = db.creator_accounts
          .slice()
          .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
          .map((c) => {
            const rawPosts = db.creator_posts.filter((p) => p.creatorId === c.id);
            const posts = creatorPosts.filter((p) => p.creatorId === c.id);
            const liveViews = posts.reduce((acc, p) => acc + p.liveViews, 0);
            const balances = computeCreatorBalances(c, rawPosts, db.withdrawal_requests);
            return {
              ...enrichCreatorProfile(c, community),
              packageSummary: resolveUserPackageSummary(packagesState, community, c.id),
              postCount: posts.length,
              liveViews,
              grossEarningsUsd: balances.grossEarningsUsd,
              pendingBalanceUsd: balances.pendingBalanceUsd,
              pendingWithdrawalsUsd: balances.pendingWithdrawalsUsd,
              availableToWithdrawUsd: balances.availableToWithdrawUsd,
            };
          });

        const artists = db.artist_accounts
          .slice()
          .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
          .map((a) => {
            const subs = artistSubmissions.filter((s) => s.artistId === a.id);
            return {
              ...enrichArtistProfile(a, community),
              packageSummary: resolveUserPackageSummary(packagesState, community, a.id),
              submissionCount: subs.length,
              liveViews: subs.reduce((acc, s) => acc + s.liveViews, 0),
            };
          });

        const packageOrders = packagesState.orders
          .slice()
          .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
        const pendingPackageOrders = packageOrders.filter((o) => o.status === 'pending_admin').length;

        const withdrawalRequests = db.withdrawal_requests
          .slice()
          .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
        const affiliationWithdrawals = affiliation.withdrawals
          .slice()
          .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
        const chatUnlockRequests = (community.chatUnlockRequests || [])
          .slice()
          .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
        const pendingChatUnlocks = chatUnlockRequests.filter((r) => r.status === 'pending_admin').length;
        const pendingWithdrawalsCount =
          withdrawalRequests.filter((w) => w.status === 'pending' || w.status === 'approved').length +
          affiliationWithdrawals.filter((w) => w.status === 'pending' || w.status === 'approved').length;
        const pendingWithdrawalsTotalUsd = Number(
          (
            withdrawalRequests
              .filter((w) => w.status === 'pending' || w.status === 'approved')
              .reduce((acc, w) => acc + w.amountUsd, 0) +
            affiliationWithdrawals
              .filter((w) => w.status === 'pending' || w.status === 'approved')
              .reduce((acc, w) => acc + w.amountUsd, 0)
          ).toFixed(2),
        );

        const mediaAssets = db.media_assets
          .slice()
          .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
          .map((m) => ({ ...m, usedIn: findMediaReferences(db, m) }));

        return json(
          {
            persistence: {
              mode: 'supabase',
              supabaseConfigured: true,
              supabaseSchemaReady: true,
              diagnosticReason: 'ready',
              hasSupabaseUrl: true,
              hasSupabaseAnonKey: Boolean((env.SUPABASE_ANON_KEY || '').trim()),
              hasSupabaseServiceRoleKey: true,
              mediaBucket,
            },
            siteConfig: db.siteConfig,
            categories: db.categories,
            mediaAssets,
            homepageBanners: db.homepage_banners.slice().sort((a, b) => a.sortOrder - b.sortOrder),
            featuredCreators: (() => {
              const verifiedSet = new Set(db.siteConfig?.verifiedFeaturedCreatorIds || []);
              return db.featured_creators.map((profile) => ({
                ...profile,
                isVerified: verifiedSet.has(profile.id) || Boolean(profile.isVerified),
              }));
            })(),
            sectionPosts: db.section_posts
              .slice()
              .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)),
            securityLogs: db.security_audit_logs.slice(0, 150),
            payoutSchedule: getNext26thPayoutInfo(),
            summary: {
              totalCreators: creators.length,
              totalArtists: artists.length,
              pendingArtistLinks: artistSubmissions.filter((s) => s.status === 'pending_review').length,
              approvedArtistLinks: artistSubmissions.filter((s) => s.status === 'approved').length,
              pendingCreatorPosts: creatorPosts.filter((p) => p.status === 'pending_review').length,
              approvedCreatorPosts: creatorPosts.filter((p) => p.status === 'approved').length,
              pendingWithdrawals: pendingWithdrawalsCount,
              pendingWithdrawalsTotalUsd,
              totalReferrals: affiliation.referrals.length,
              pendingAffiliationWithdrawals: affiliationWithdrawals.filter(
                (w) => w.status === 'pending' || w.status === 'approved',
              ).length,
              pendingChatUnlocks,
              pendingPackageOrders,
              paidPackageMembersCount:
                creators.filter((c) => Boolean(c.packageSummary?.isPaidPackage)).length +
                artists.filter((a) => Boolean(a.packageSummary?.isPaidPackage)).length,
              pendingCreatorVerifications: creators.filter(
                (c) => (c.slideVerificationStatus || 'pending') === 'pending',
              ).length,
              collaborationRequests: db.collaboration_requests.length,
              partnerInquiries: db.industry_partners.length,
              sponsorInquiries: db.sponsorship_inquiries.length,
              contactMessages: db.contact_messages.length,
              unreadContactMessages: db.contact_messages.filter((m) => m.status === 'received').length,
              newsletterSubscribers: db.newsletter_subscribers.length,
              activeSoundCampaigns: soundHub.campaigns.filter((c) => c.status === 'active').length,
              pendingSoundCampaigns: soundHub.campaigns.filter((c) => c.status === 'pending_review').length,
              publishedWinners: soundHub.winners.filter((w) => w.isPublished).length,
            },
            packagePlans: packagesState.plans,
            packageOrders,
            packagePaymentInstructions: packagesState.paymentInstructions,
            packagePaymentMethods: packagesState.paymentMethods || [],
            soundCampaigns: buildPublicSoundCampaigns(soundHub, db.creator_posts, { includeAllStatuses: true }),
            winners: buildPublicWinnersList(soundHub, true),
            artistSubmissions,
            creatorPosts,
            creators,
            artists,
            payouts: db.payouts.slice().sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)),
            withdrawalRequests,
            affiliationWithdrawals,
            chatUnlockRequests,
            chatPaymentInstructions:
              community.chatPaymentInstructions || DEFAULT_CHAT_PAYMENT_INSTRUCTIONS,
            collaborationRequests: db.collaboration_requests.slice().reverse(),
            industryPartners: db.industry_partners.slice().reverse(),
            sponsorshipInquiries: db.sponsorship_inquiries.slice().reverse(),
            contactMessages: db.contact_messages.slice().reverse(),
            newsletterSubscribers: db.newsletter_subscribers.slice().reverse(),
          },
          200,
          secHeaders,
        );
      }

      if (method === 'POST' && pathname === '/api/admin/fetch-link-metrics') {
        const auth = await authenticateRequest(request, env, repo, ['admin'], secHeaders);
        if (auth instanceof Response) return auth;
        const body = await readJsonBody(request);
        if (!body) return json({ error: 'Invalid JSON request.' }, 400, secHeaders);
        const rawUrl = cleanText(body.url, 600);
        if (!rawUrl) return json({ error: 'Video URL is required.' }, 400, secHeaders);
        try {
          const metrics = await fetchVideoLinkMetrics(rawUrl, env.YOUTUBE_API_KEY);
          await repo
            .insertSecurityLog({
              eventType: 'link_metrics_checked',
              actorRole: 'admin',
              actorId: auth.sub,
              ipAddress: clientIp,
              path: pathname,
              details: {
                platform: metrics.platform,
                viewsAvailable: metrics.viewsAvailable,
                source: metrics.source,
              },
            })
            .catch(() => undefined);
          return json({ ok: true, metrics }, 200, secHeaders);
        } catch (err) {
          return json(
            { error: err instanceof Error ? err.message : 'Unable to check video link.' },
            400,
            secHeaders,
          );
        }
      }

      if (method === 'POST' && pathname === '/api/admin/sync-link-views') {
        const auth = await authenticateRequest(request, env, repo, ['admin'], secHeaders);
        if (auth instanceof Response) return auth;
        const body = await readJsonBody(request);
        if (!body) return json({ error: 'Invalid JSON request.' }, 400, secHeaders);

        const targetType = cleanText(body.targetType, 40);
        const id = cleanText(body.id, 80);
        const keepLiveRate = Boolean(body.keepLiveRate);
        const approveIfPending = Boolean(body.approveIfPending);

        if (!['artist_submission', 'creator_post', 'all'].includes(targetType)) {
          return json({ error: 'Invalid sync targetType.' }, 400, secHeaders);
        }

        const db = await repo.readFullDatabase();
        const nowIso = new Date().toISOString();

        try {
          if (targetType === 'artist_submission') {
            const sub = db.artist_submissions.find((s) => s.id === id);
            if (!sub) return json({ error: 'Artist submission not found.' }, 404, secHeaders);
            const metrics = await fetchVideoLinkMetrics(sub.contentLink, env.YOUTUBE_API_KEY);
            if (!metrics.viewsAvailable || metrics.viewCount === null) {
              return json({ ok: false, synced: false, metrics, error: metrics.message }, 200, secHeaders);
            }
            if (sub.status === 'rejected') {
              return json(
                { error: 'Declined links cannot be synced until moved to Pending or Approved.' },
                400,
                secHeaders,
              );
            }
            if (sub.status !== 'approved' && !approveIfPending) {
              return json(
                {
                  ok: false,
                  synced: false,
                  metrics,
                  error: `Fetched ${metrics.viewCount.toLocaleString()} live views. Approve this link first (or click Approve & Sync) to activate live tracking.`,
                },
                200,
                secHeaders,
              );
            }
            const updated = await repo.updateArtistSubmission(sub.id, {
              status: 'approved',
              approved_at: nowIso,
              base_views: metrics.viewCount,
              live_rate_per_sec: keepLiveRate ? sub.liveRatePerSec : 0,
            });
            await repo
              .insertSecurityLog({
                eventType: 'link_views_synced',
                actorRole: 'admin',
                actorId: auth.sub,
                ipAddress: clientIp,
                path: pathname,
                details: { targetType, id: sub.id, viewCount: metrics.viewCount, platform: metrics.platform },
              })
              .catch(() => undefined);
            return json(
              {
                ok: true,
                synced: true,
                metrics,
                record: updated ? { ...updated, liveViews: computeLiveViews(updated) } : null,
              },
              200,
              secHeaders,
            );
          }

          if (targetType === 'creator_post') {
            const post = db.creator_posts.find((p) => p.id === id);
            if (!post) return json({ error: 'Creator post not found.' }, 404, secHeaders);
            const metrics = await fetchVideoLinkMetrics(post.contentUrl, env.YOUTUBE_API_KEY);
            if (!metrics.viewsAvailable || metrics.viewCount === null) {
              return json({ ok: false, synced: false, metrics, error: metrics.message }, 200, secHeaders);
            }
            if (post.status === 'rejected') {
              return json(
                { error: 'Declined posts cannot be synced until moved to Pending or Approved.' },
                400,
                secHeaders,
              );
            }
            if (post.status !== 'approved' && !approveIfPending) {
              return json(
                {
                  ok: false,
                  synced: false,
                  metrics,
                  error: `Fetched ${metrics.viewCount.toLocaleString()} live views. Approve this post first (or click Approve & Sync) to activate live tracking.`,
                },
                200,
                secHeaders,
              );
            }
            const updated = await repo.updateCreatorPost(post.id, {
              status: 'approved',
              approved_at: nowIso,
              base_views: metrics.viewCount,
              live_rate_per_sec: keepLiveRate ? post.liveRatePerSec : 0,
              bonus_earnings_usd: post.bonusEarningsUsd === 0 ? 3.0 : post.bonusEarningsUsd,
            });
            await repo
              .insertSecurityLog({
                eventType: 'link_views_synced',
                actorRole: 'admin',
                actorId: auth.sub,
                ipAddress: clientIp,
                path: pathname,
                details: { targetType, id: post.id, viewCount: metrics.viewCount, platform: metrics.platform },
              })
              .catch(() => undefined);
            return json(
              {
                ok: true,
                synced: true,
                metrics,
                record: updated
                  ? {
                      ...updated,
                      liveViews: computeLiveViews(updated),
                      earningsUsd: computePostEarningsUsd(updated),
                    }
                  : null,
              },
              200,
              secHeaders,
            );
          }

          const results: Array<{
            targetType: 'artist_submission' | 'creator_post';
            id: string;
            title: string;
            platform: string;
            status: 'synced' | 'skipped' | 'failed';
            viewCount: number | null;
            message: string;
          }> = [];
          let syncedCount = 0;
          let skippedCount = 0;
          let failedCount = 0;

          const targets = [
            ...db.artist_submissions
              .filter((s) => s.status === 'approved')
              .map((s) => ({ type: 'artist_submission' as const, item: s, url: s.contentLink, title: s.songTitle })),
            ...db.creator_posts
              .filter((p) => p.status === 'approved')
              .map((p) => ({ type: 'creator_post' as const, item: p, url: p.contentUrl, title: p.title })),
          ].slice(0, 25);

          for (const entry of targets) {
            try {
              const metrics = await fetchVideoLinkMetrics(entry.url, env.YOUTUBE_API_KEY);
              if (!metrics.viewsAvailable || metrics.viewCount === null) {
                skippedCount += 1;
                results.push({
                  targetType: entry.type,
                  id: entry.item.id,
                  title: entry.title,
                  platform: metrics.platform,
                  status: 'skipped',
                  viewCount: null,
                  message: metrics.message,
                });
                continue;
              }
              if (entry.type === 'artist_submission') {
                await repo.updateArtistSubmission(entry.item.id, {
                  status: 'approved',
                  approved_at: nowIso,
                  base_views: metrics.viewCount,
                  live_rate_per_sec: keepLiveRate ? entry.item.liveRatePerSec : 0,
                });
              } else {
                await repo.updateCreatorPost(entry.item.id, {
                  status: 'approved',
                  approved_at: nowIso,
                  base_views: metrics.viewCount,
                  live_rate_per_sec: keepLiveRate ? entry.item.liveRatePerSec : 0,
                });
              }
              syncedCount += 1;
              results.push({
                targetType: entry.type,
                id: entry.item.id,
                title: entry.title,
                platform: metrics.platform,
                status: 'synced',
                viewCount: metrics.viewCount,
                message: metrics.message,
              });
            } catch (err) {
              failedCount += 1;
              results.push({
                targetType: entry.type,
                id: entry.item.id,
                title: entry.title,
                platform: 'Unknown',
                status: 'failed',
                viewCount: null,
                message: err instanceof Error ? err.message : 'Unable to fetch link.',
              });
            }
          }

          await repo
            .insertSecurityLog({
              eventType: 'link_views_batch_synced',
              actorRole: 'admin',
              actorId: auth.sub,
              ipAddress: clientIp,
              path: pathname,
              details: { syncedCount, skippedCount, failedCount, totalChecked: targets.length },
            })
            .catch(() => undefined);

          return json({ ok: true, syncedCount, skippedCount, failedCount, results }, 200, secHeaders);
        } catch (err) {
          return json(
            { error: err instanceof Error ? err.message : 'Unable to sync link views.' },
            400,
            secHeaders,
          );
        }
      }

      if (method === 'POST' && pathname === '/api/admin/categories') {
        const auth = await authenticateRequest(request, env, repo, ['admin'], secHeaders);
        if (auth instanceof Response) return auth;
        const body = await readJsonBody(request);
        if (!body) return json({ error: 'Invalid JSON request.' }, 400, secHeaders);
        const name = cleanText(body.name, 80);
        const description = cleanText(body.description, 240);
        if (!name) return json({ error: 'Category name is required.' }, 400, secHeaders);
        const db = await repo.readFullDatabase();
        const slug = makeSlug(name, 'category');
        if (db.categories.some((c) => c.slug === slug)) {
          return json({ error: `Category "${name}" already exists.` }, 400, secHeaders);
        }
        const category: CategoryRecord = await repo.insertCategory({
          name,
          slug,
          description: description || undefined,
          sortOrder: db.categories.length + 1,
        });
        return json({ ok: true, category }, 201, secHeaders);
      }

      if (
        (method === 'PATCH' || method === 'DELETE') &&
        pathname.startsWith('/api/admin/categories/')
      ) {
        const auth = await authenticateRequest(request, env, repo, ['admin'], secHeaders);
        if (auth instanceof Response) return auth;
        const id = pathname.slice('/api/admin/categories/'.length);

        if (method === 'DELETE') {
          const ok = await repo.deleteCategory(id);
          if (!ok) return json({ error: 'Category not found.' }, 404, secHeaders);
          return json({ ok: true }, 200, secHeaders);
        }

        const body = await readJsonBody(request);
        if (!body) return json({ error: 'Invalid JSON request.' }, 400, secHeaders);
        const db = await repo.readFullDatabase();
        const existing = db.categories.find((c) => c.id === id);
        if (!existing) return json({ error: 'Category not found.' }, 404, secHeaders);

        const updates: { name?: string; slug?: string; description?: string; sortOrder?: number } = {};
        if (typeof body.name === 'string') {
          const nextName = cleanText(body.name, 80);
          if (!nextName) return json({ error: 'Category name cannot be empty.' }, 400, secHeaders);
          const nextSlug = makeSlug(nextName, 'category');
          if (db.categories.some((c) => c.id !== id && c.slug === nextSlug)) {
            return json({ error: `Category "${nextName}" already exists.` }, 400, secHeaders);
          }
          updates.name = nextName;
          updates.slug = nextSlug;
        }
        if (typeof body.description === 'string') {
          updates.description = cleanText(body.description, 240);
        }
        if (typeof body.sortOrder === 'number' && Number.isFinite(body.sortOrder)) {
          updates.sortOrder = Math.round(body.sortOrder);
        }

        const category = await repo.updateCategory(id, updates);
        if (!category) return json({ error: 'Category not found.' }, 404, secHeaders);
        return json({ ok: true, category }, 200, secHeaders);
      }

      if (method === 'POST' && pathname === '/api/admin/banners') {
        const auth = await authenticateRequest(request, env, repo, ['admin'], secHeaders);
        if (auth instanceof Response) return auth;
        const body = await readJsonBody(request);
        if (!body) return json({ error: 'Invalid JSON request.' }, 400, secHeaders);

        const id = cleanText(body.id, 80) || undefined;
        const title = cleanText(body.title, 180);
        const eyebrow = cleanText(body.eyebrow, 100);
        const subtitle = cleanText(body.subtitle, 600);
        const ctaLabel = cleanText(body.ctaLabel, 80);
        const ctaUrl = cleanText(body.ctaUrl, 400);
        const imageUrl = cleanText(body.imageUrl, 1000);
        const videoUrl = cleanText(body.videoUrl, 1000);
        const rawBannerKey = cleanText(body.bannerKey, 80);
        const bannerKey = rawBannerKey
          ? makeSlug(rawBannerKey, 'banner')
          : `${makeSlug(title || 'banner', 'banner')}-${toHex(crypto.getRandomValues(new Uint8Array(2)))}`;
        const isActive = body.isActive !== false;
        const sortOrder = typeof body.sortOrder === 'number' ? body.sortOrder : 0;

        if (!title) return json({ error: 'Banner title is required.' }, 400, secHeaders);
        if (imageUrl && !isValidMediaUrl(imageUrl)) {
          return json({ error: 'Banner image URL must be a permanent public URL.' }, 400, secHeaders);
        }
        if (videoUrl && !isValidMediaUrl(videoUrl)) {
          return json({ error: 'Banner video URL must be a permanent public URL.' }, 400, secHeaders);
        }
        if (ctaUrl && !isValidLinkUrl(ctaUrl)) {
          return json({ error: 'CTA link must be a site path or http(s) URL.' }, 400, secHeaders);
        }

        const db = await repo.readFullDatabase();
        const mediaMatch = imageUrl ? db.media_assets.find((m) => m.publicUrl === imageUrl) : undefined;
        const videoMatch = videoUrl ? db.media_assets.find((m) => m.publicUrl === videoUrl) : undefined;

        const banner: HomepageBannerRecord = await repo.upsertBanner({
          ...(id ? { id } : {}),
          bannerKey,
          eyebrow: eyebrow || undefined,
          title,
          subtitle: subtitle || undefined,
          ctaLabel: ctaLabel || undefined,
          ctaUrl: ctaUrl || undefined,
          mediaAssetId: mediaMatch?.id,
          imageUrl: imageUrl || undefined,
          videoAssetId: videoMatch?.id,
          videoUrl: videoUrl || undefined,
          isActive,
          sortOrder,
        });
        return json({ ok: true, banner }, 201, secHeaders);
      }

      if (
        (method === 'PATCH' || method === 'DELETE') &&
        pathname.startsWith('/api/admin/banners/')
      ) {
        const auth = await authenticateRequest(request, env, repo, ['admin'], secHeaders);
        if (auth instanceof Response) return auth;
        const id = pathname.slice('/api/admin/banners/'.length);

        if (method === 'DELETE') {
          const ok = await repo.deleteBanner(id);
          if (!ok) return json({ error: 'Banner not found.' }, 404, secHeaders);
          return json({ ok: true }, 200, secHeaders);
        }

        const body = await readJsonBody(request);
        if (!body) return json({ error: 'Invalid JSON request.' }, 400, secHeaders);
        const db = await repo.readFullDatabase();
        const existing = db.homepage_banners.find((b) => b.id === id);
        if (!existing) return json({ error: 'Banner not found.' }, 404, secHeaders);

        const nextTitle = cleanText(body.title, 180) || existing.title;
        const nextImage =
          typeof body.imageUrl === 'string' ? cleanText(body.imageUrl, 600) : existing.imageUrl || '';
        const nextVideo =
          typeof body.videoUrl === 'string' ? cleanText(body.videoUrl, 600) : existing.videoUrl || '';
        const nextCtaUrl =
          typeof body.ctaUrl === 'string' ? cleanText(body.ctaUrl, 400) : existing.ctaUrl || '';

        if (nextImage && !isValidMediaUrl(nextImage)) {
          return json({ error: 'Invalid banner image URL.' }, 400, secHeaders);
        }
        if (nextVideo && !isValidMediaUrl(nextVideo)) {
          return json({ error: 'Invalid banner video URL.' }, 400, secHeaders);
        }
        if (nextCtaUrl && !isValidLinkUrl(nextCtaUrl)) {
          return json({ error: 'Invalid CTA URL.' }, 400, secHeaders);
        }

        const banner = await repo.upsertBanner({
          id,
          bannerKey: existing.bannerKey,
          eyebrow: typeof body.eyebrow === 'string' ? cleanText(body.eyebrow, 100) || undefined : existing.eyebrow,
          title: nextTitle,
          subtitle: typeof body.subtitle === 'string' ? cleanText(body.subtitle, 600) || undefined : existing.subtitle,
          ctaLabel: typeof body.ctaLabel === 'string' ? cleanText(body.ctaLabel, 80) || undefined : existing.ctaLabel,
          ctaUrl: nextCtaUrl || undefined,
          mediaAssetId: nextImage
            ? db.media_assets.find((m) => m.publicUrl === nextImage)?.id || existing.mediaAssetId
            : undefined,
          imageUrl: nextImage || undefined,
          videoAssetId: nextVideo
            ? db.media_assets.find((m) => m.publicUrl === nextVideo)?.id || existing.videoAssetId
            : undefined,
          videoUrl: nextVideo || undefined,
          isActive: typeof body.isActive === 'boolean' ? body.isActive : existing.isActive,
          sortOrder: typeof body.sortOrder === 'number' ? body.sortOrder : existing.sortOrder,
        });
        return json({ ok: true, banner }, 200, secHeaders);
      }

      if (method === 'PATCH' && pathname === '/api/admin/site-config') {
        const auth = await authenticateRequest(request, env, repo, ['admin'], secHeaders);
        if (auth instanceof Response) return auth;
        const body = await readJsonBody(request);
        if (!body) return json({ error: 'Invalid JSON request.' }, 400, secHeaders);

        const allowedPaths = new Set([
          '/',
          '/artists',
          '/creator-network',
          '/featured-creators',
          '/industry-partners',
          '/sponsorship',
          '/support-african-creators',
          '/about',
          '/contact',
        ]);
        const db = await repo.readFullDatabase();
        const nextConfig: SiteContentConfig = mergeSiteConfig(DEFAULT_SERVER_SITE_CONFIG, db.siteConfig);

        const stringFields: Array<keyof SiteContentConfig> = [
          'heroEyebrow',
          'heroTitle',
          'heroSubtitle',
          'heroImageUrl',
          'heroPrimaryBtn',
          'heroSecondaryBtn',
          'heroTertiaryBtn',
          'heroBadgeLeft',
          'heroBadgeRight',
          'featuredSectionEyebrow',
          'featuredSectionTitle',
          'officialShowcaseEyebrow',
          'officialShowcaseTitle',
          'officialShowcaseBody',
          'officialShowcaseImageUrl',
          'finalCtaTitle',
          'finalCtaSubtitle',
          'finalCtaPrimaryBtn',
          'finalCtaSecondaryBtn',
          'footerTagline',
          'footerSubtext',
          'sponsorshipHeroImageUrl',
        ];
        for (const key of stringFields) {
          if (typeof body[key] === 'string') {
            const val = cleanText(body[key], 500);
            if (
              (key === 'heroImageUrl' ||
                key === 'sponsorshipHeroImageUrl' ||
                key === 'officialShowcaseImageUrl') &&
              !isValidMediaUrl(val)
            ) {
              return json(
                { error: 'Image URL must be a permanent uploaded path, asset path, or http(s) URL (expiring signed URLs are not allowed).' },
                400,
                secHeaders,
              );
            }
            (nextConfig as unknown as Record<string, unknown>)[key] = val;
          }
        }

        if (Array.isArray(body.cards)) {
          nextConfig.cards = body.cards.slice(0, 6).map((c: unknown, idx: number) => {
            const item = (c || {}) as Record<string, unknown>;
            const rawPath = cleanText(item.path, 80);
            return {
              id: cleanText(item.id, 60) || `card-${idx + 1}`,
              eyebrow: cleanText(item.eyebrow, 80),
              title: cleanText(item.title, 120),
              description: cleanText(item.description, 400),
              ctaLabel: cleanText(item.ctaLabel, 80),
              path: allowedPaths.has(rawPath) ? rawPath : '/creator-network',
            };
          });
        }

        if (body.pages && typeof body.pages === 'object') {
          const p = body.pages as Record<string, Record<string, unknown>>;
          const pageKeys = [
            'artists',
            'creatorNetwork',
            'featuredCreators',
            'industryPartners',
            'sponsorship',
            'supportCreators',
            'about',
            'contact',
          ] as const;
          for (const pk of pageKeys) {
            const incomingPage = p[pk];
            if (incomingPage && typeof incomingPage === 'object') {
              const target = nextConfig.pages[pk] as unknown as Record<string, unknown>;
              if (typeof incomingPage.eyebrow === 'string') target.eyebrow = cleanText(incomingPage.eyebrow, 160);
              if (typeof incomingPage.title === 'string') target.title = cleanText(incomingPage.title, 260);
              if (typeof incomingPage.subtitle === 'string') target.subtitle = cleanText(incomingPage.subtitle, 800);
              if (typeof incomingPage.imageUrl === 'string') {
                const img = cleanText(incomingPage.imageUrl, 500);
                if (img && !isValidMediaUrl(img)) {
                  return json({ error: `Invalid permanent image URL for ${pk}.` }, 400, secHeaders);
                }
                target.imageUrl = img;
              }
              if (pk === 'about') {
                if (typeof incomingPage.visionTitle === 'string') target.visionTitle = cleanText(incomingPage.visionTitle, 120);
                if (typeof incomingPage.visionBody === 'string') target.visionBody = cleanText(incomingPage.visionBody, 600);
                if (typeof incomingPage.missionTitle === 'string') target.missionTitle = cleanText(incomingPage.missionTitle, 120);
                if (typeof incomingPage.missionBody === 'string') target.missionBody = cleanText(incomingPage.missionBody, 600);
              }
              if (pk === 'contact' && typeof incomingPage.contactEmail === 'string') {
                target.contactEmail = cleanText(incomingPage.contactEmail, 160);
              }
            }
          }
        }

        const saved = await repo.saveSiteConfig(nextConfig);
        return json({ ok: true, siteConfig: saved }, 200, secHeaders);
      }

      if (method === 'POST' && pathname === '/api/admin/featured-creators') {
        const auth = await authenticateRequest(request, env, repo, ['admin'], secHeaders);
        if (auth instanceof Response) return auth;
        const body = await readJsonBody(request);
        if (!body) return json({ error: 'Invalid JSON request.' }, 400, secHeaders);

        const name = cleanText(body.name, 120);
        const primaryRole = cleanText(body.primaryRole, 120);
        const categories = cleanTextArray(body.categories, 8, 60);
        const imageUrl = cleanText(body.imageUrl, 1000);
        const portraitTone = (cleanText(body.portraitTone, 20) || 'gold') as
          | 'gold'
          | 'cobalt'
          | 'ember'
          | 'stone';
        const portfolioSummary = cleanText(body.portfolioSummary, 800);
        const availableFormats = cleanTextArray(body.availableFormats, 8, 120);
        const isIllustrativeSample = body.isIllustrativeSample === true;
        const isVerified = body.isVerified === true;
        const countryLabel = cleanText(body.countryLabel, 160) || 'Pan-Africa';
        const audienceStatsLabel =
          cleanText(body.audienceStatsLabel, 200) || 'Featured VYBZ Creator';
        const languagesLabel =
          cleanText(body.languagesLabel, 160) || 'English / Swahili / French';
        const previousCampaignsLabel =
          cleanText(body.previousCampaignsLabel, 200) || 'VYBZ NETWORK Featured Showcase';
        const safeguardingNote =
          cleanText(body.safeguardingNote, 400) ||
          'Managed directly through VYBZ NETWORK verification & collaboration team.';
        const disclaimer =
          cleanText(body.disclaimer, 400) ||
          (isIllustrativeSample
            ? 'Illustrative sample profile only. Does not indicate confirmed membership, endorsement, availability, or pricing.'
            : 'Featured creator showcase managed by VYBZ NETWORK Admin. Collaboration inquiries reviewed individually.');

        if (!name || !primaryRole || !portfolioSummary) {
          return json({ error: 'Name, primary role, and profile description are required.' }, 400, secHeaders);
        }
        if (imageUrl && !isValidMediaUrl(imageUrl)) {
          return json({ error: 'Image URL must be a permanent uploaded/public URL.' }, 400, secHeaders);
        }

        const db = await repo.readFullDatabase();
        const mediaMatch = imageUrl ? db.media_assets.find((m) => m.publicUrl === imageUrl) : undefined;
        const slugBase = makeSlug(name, 'creator');

        const profile: PublicCreatorProfile = await repo.insertFeaturedCreator({
          slug: `${slugBase}-${toHex(crypto.getRandomValues(new Uint8Array(2)))}`,
          name,
          primaryRole,
          categories:
            categories.length > 0 ? categories : [primaryRole.split('/')[0].trim() || 'Entertainment'],
          isIllustrativeSample,
          mediaAssetId: mediaMatch?.id,
          imageUrl: imageUrl || undefined,
          portraitTone: ['gold', 'cobalt', 'ember', 'stone'].includes(portraitTone)
            ? portraitTone
            : 'gold',
          countryLabel,
          audienceStatsLabel,
          languagesLabel,
          previousCampaignsLabel,
          portfolioSummary,
          availableFormats:
            availableFormats.length > 0
              ? availableFormats
              : ['Custom Campaign Integration', 'Music Release Spotlight'],
          safeguardingNote,
          disclaimer,
        });
        if (isVerified) {
          const verifiedSet = new Set(db.siteConfig?.verifiedFeaturedCreatorIds || []);
          verifiedSet.add(profile.id);
          await repo.saveSiteConfig({
            ...db.siteConfig,
            verifiedFeaturedCreatorIds: Array.from(verifiedSet),
          });
        }
        return json({ ok: true, profile: { ...profile, isVerified } }, 201, secHeaders);
      }

      if (
        (method === 'PATCH' || method === 'DELETE') &&
        pathname.startsWith('/api/admin/featured-creators/')
      ) {
        const auth = await authenticateRequest(request, env, repo, ['admin'], secHeaders);
        if (auth instanceof Response) return auth;
        const id = pathname.slice('/api/admin/featured-creators/'.length);

        if (method === 'DELETE') {
          const ok = await repo.deleteFeaturedCreator(id);
          if (!ok) return json({ error: 'Featured creator not found.' }, 404, secHeaders);
          const db = await repo.readFullDatabase();
          const verifiedIds = db.siteConfig?.verifiedFeaturedCreatorIds || [];
          if (verifiedIds.includes(id)) {
            await repo.saveSiteConfig({
              ...db.siteConfig,
              verifiedFeaturedCreatorIds: verifiedIds.filter((vid) => vid !== id),
            });
          }
          return json({ ok: true }, 200, secHeaders);
        }

        const body = await readJsonBody(request);
        if (!body) return json({ error: 'Invalid JSON request.' }, 400, secHeaders);
        const updates: Partial<PublicCreatorProfile> = {};
        if (typeof body.name === 'string' && cleanText(body.name, 120)) updates.name = cleanText(body.name, 120);
        if (typeof body.primaryRole === 'string' && cleanText(body.primaryRole, 120)) {
          updates.primaryRole = cleanText(body.primaryRole, 120);
        }
        if (Array.isArray(body.categories)) {
          updates.categories = cleanTextArray(body.categories, 8, 60);
        }
        if (typeof body.isIllustrativeSample === 'boolean') {
          updates.isIllustrativeSample = body.isIllustrativeSample;
        }
        if (typeof body.mediaAssetId === 'string') {
          updates.mediaAssetId = cleanText(body.mediaAssetId, 80);
        }
        if (typeof body.imageUrl === 'string') {
          const img = cleanText(body.imageUrl, 1000);
          if (img && !isValidMediaUrl(img)) return json({ error: 'Invalid permanent image URL.' }, 400, secHeaders);
          updates.imageUrl = img;
          if (!img && updates.mediaAssetId === undefined) {
            updates.mediaAssetId = '';
          }
        }
        if (
          typeof body.portraitTone === 'string' &&
          ['gold', 'cobalt', 'ember', 'stone'].includes(body.portraitTone)
        ) {
          updates.portraitTone = body.portraitTone as PublicCreatorProfile['portraitTone'];
        }
        if (typeof body.countryLabel === 'string') updates.countryLabel = cleanText(body.countryLabel, 160);
        if (typeof body.audienceStatsLabel === 'string') {
          updates.audienceStatsLabel = cleanText(body.audienceStatsLabel, 200);
        }
        if (typeof body.languagesLabel === 'string') updates.languagesLabel = cleanText(body.languagesLabel, 160);
        if (typeof body.previousCampaignsLabel === 'string') {
          updates.previousCampaignsLabel = cleanText(body.previousCampaignsLabel, 200);
        }
        if (typeof body.portfolioSummary === 'string') {
          updates.portfolioSummary = cleanText(body.portfolioSummary, 800);
        }
        if (Array.isArray(body.availableFormats)) {
          updates.availableFormats = cleanTextArray(body.availableFormats, 8, 120);
        }
        if (typeof body.safeguardingNote === 'string') {
          updates.safeguardingNote = cleanText(body.safeguardingNote, 400);
        }
        if (typeof body.disclaimer === 'string') {
          updates.disclaimer = cleanText(body.disclaimer, 400);
        }
        const updated = await repo.updateFeaturedCreator(id, updates);
        if (!updated) return json({ error: 'Featured creator not found.' }, 404, secHeaders);

        let isVerifiedFinal = false;
        const db = await repo.readFullDatabase();
        const verifiedSet = new Set(db.siteConfig?.verifiedFeaturedCreatorIds || []);
        if (typeof body.isVerified === 'boolean') {
          const changed = verifiedSet.has(id) !== body.isVerified;
          if (body.isVerified) verifiedSet.add(id);
          else verifiedSet.delete(id);
          if (changed) {
            await repo.saveSiteConfig({
              ...db.siteConfig,
              verifiedFeaturedCreatorIds: Array.from(verifiedSet),
            });
          }
          isVerifiedFinal = body.isVerified;
        } else {
          isVerifiedFinal = verifiedSet.has(id);
        }
        return json({ ok: true, profile: { ...updated, isVerified: isVerifiedFinal } }, 200, secHeaders);
      }

      if (method === 'POST' && pathname === '/api/admin/section-posts') {
        const auth = await authenticateRequest(request, env, repo, ['admin'], secHeaders);
        if (auth instanceof Response) return auth;
        const body = await readJsonBody(request);
        if (!body) return json({ error: 'Invalid JSON request.' }, 400, secHeaders);

        const section = cleanText(body.section, 50) as SectionTarget;
        const badge = cleanText(body.badge, 80) || 'Official Update';
        const title = cleanText(body.title, 160);
        const description = cleanText(body.description, 1200);
        const fullBody = cleanText(body.body, 15000);
        const categoryId = cleanText(body.categoryId, 80);
        const categoryName = cleanText(body.categoryName, 80);
        const tags = parseTagsInput(body.tags);
        const imageUrl = cleanText(body.imageUrl, 600);
        const videoUrl = cleanText(body.videoUrl, 600);
        const linkLabel = cleanText(body.linkLabel, 80);
        const linkUrl = cleanText(body.linkUrl, 400);
        const rawStatus = cleanText(body.status, 30);
        const status: PostPublishStatus =
          rawStatus === 'draft' || rawStatus === 'archived' || rawStatus === 'published'
            ? rawStatus
            : body.isActive === false
              ? 'draft'
              : 'published';
        const isFeatured = Boolean(body.isFeatured);

        if (!VALID_SECTIONS.has(section) || !title || !description) {
          return json({ error: 'Valid section, title, and description are required.' }, 400, secHeaders);
        }
        if (imageUrl && !isValidMediaUrl(imageUrl)) {
          return json(
            { error: 'Image URL must be a permanent uploaded path or public http(s) URL (expiring signed URLs are not allowed).' },
            400,
            secHeaders,
          );
        }
        if (videoUrl && !isValidMediaUrl(videoUrl)) {
          return json(
            { error: 'Video URL must be a permanent uploaded path or public http(s) URL (expiring signed URLs are not allowed).' },
            400,
            secHeaders,
          );
        }
        if (linkUrl && !isValidLinkUrl(linkUrl)) {
          return json({ error: 'Optional link must be a site path (/...) or http(s) URL.' }, 400, secHeaders);
        }

        const db = await repo.readFullDatabase();
        const duplicateTitle = db.section_posts.some(
          (p) => p.section === section && p.title.trim().toLowerCase() === title.trim().toLowerCase(),
        );
        if (duplicateTitle) {
          return json({ error: 'A post with this title already exists in the selected section.' }, 400, secHeaders);
        }

        const matchedCat = categoryId ? db.categories.find((c) => c.id === categoryId) : undefined;
        const matchedImg = imageUrl ? db.media_assets.find((m) => m.publicUrl === imageUrl) : undefined;
        const matchedVid = videoUrl ? db.media_assets.find((m) => m.publicUrl === videoUrl) : undefined;
        const baseSlug = makeSlug(cleanText(body.slug, 100) || title, 'post');
        let slug = baseSlug;
        if (db.section_posts.some((p) => p.slug === slug)) {
          slug = `${baseSlug}-${toHex(crypto.getRandomValues(new Uint8Array(2)))}`;
        }

        const post = await repo.insertSectionPost({
          slug,
          section,
          badge,
          title,
          description,
          body: fullBody || undefined,
          categoryId: matchedCat?.id || categoryId || undefined,
          categoryName: matchedCat?.name || categoryName || undefined,
          tags,
          featuredImageId: cleanText(body.featuredImageId, 80) || matchedImg?.id || undefined,
          imageUrl: imageUrl || undefined,
          videoAssetId: cleanText(body.videoAssetId, 80) || matchedVid?.id || undefined,
          videoUrl: videoUrl || undefined,
          linkLabel: linkLabel || undefined,
          linkUrl: linkUrl || undefined,
          status,
          isActive: status === 'published' && body.isActive !== false,
          isFeatured,
          publishedAt: status === 'published' ? new Date().toISOString() : undefined,
        });

        await repo
          .insertSecurityLog({
            eventType: 'admin_post_created',
            actorRole: 'admin',
            actorId: auth.sub,
            ipAddress: clientIp,
            path: pathname,
            details: { postId: post.id, section: post.section, status: post.status },
          })
          .catch(() => undefined);

        return json({ ok: true, post }, 201, secHeaders);
      }

      if (
        (method === 'PATCH' || method === 'DELETE') &&
        pathname.startsWith('/api/admin/section-posts/')
      ) {
        const auth = await authenticateRequest(request, env, repo, ['admin'], secHeaders);
        if (auth instanceof Response) return auth;
        const id = pathname.slice('/api/admin/section-posts/'.length);

        if (method === 'DELETE') {
          const ok = await repo.deleteSectionPost(id);
          if (!ok) return json({ error: 'Section post not found.' }, 404, secHeaders);
          await repo
            .insertSecurityLog({
              eventType: 'admin_post_deleted',
              actorRole: 'admin',
              actorId: auth.sub,
              ipAddress: clientIp,
              path: pathname,
              details: { postId: id },
            })
            .catch(() => undefined);
          return json({ ok: true }, 200, secHeaders);
        }

        const body = await readJsonBody(request);
        if (!body) return json({ error: 'Invalid JSON request.' }, 400, secHeaders);

        const db = await repo.readFullDatabase();
        const existing = db.section_posts.find((p) => p.id === id);
        if (!existing) return json({ error: 'Section post not found.' }, 404, secHeaders);

        const updates: Partial<AdminSectionPost> = {};
        const section = cleanText(body.section, 50) as SectionTarget;
        if (section && VALID_SECTIONS.has(section)) updates.section = section;
        if (typeof body.badge === 'string') updates.badge = cleanText(body.badge, 80);
        if (typeof body.title === 'string') updates.title = cleanText(body.title, 160);
        if (typeof body.description === 'string') updates.description = cleanText(body.description, 1200);
        if (typeof body.body === 'string') updates.body = cleanText(body.body, 15000);
        if (body.tags !== undefined) updates.tags = parseTagsInput(body.tags);
        if (typeof body.categoryId === 'string') {
          const catId = cleanText(body.categoryId, 80);
          const matchedCat = db.categories.find((c) => c.id === catId);
          updates.categoryId = catId || undefined;
          updates.categoryName = matchedCat?.name || undefined;
        }
        if (typeof body.imageUrl === 'string') {
          const img = cleanText(body.imageUrl, 600);
          if (img && !isValidMediaUrl(img)) {
            return json({ error: 'Optional image URL must be a permanent public URL.' }, 400, secHeaders);
          }
          updates.imageUrl = img || undefined;
          updates.featuredImageId = img
            ? db.media_assets.find((m) => m.publicUrl === img)?.id || existing.featuredImageId
            : undefined;
        }
        if (typeof body.videoUrl === 'string') {
          const vid = cleanText(body.videoUrl, 600);
          if (vid && !isValidMediaUrl(vid)) {
            return json({ error: 'Optional video URL must be a permanent public URL.' }, 400, secHeaders);
          }
          updates.videoUrl = vid || undefined;
          updates.videoAssetId = vid
            ? db.media_assets.find((m) => m.publicUrl === vid)?.id || existing.videoAssetId
            : undefined;
        }
        if (typeof body.linkLabel === 'string') updates.linkLabel = cleanText(body.linkLabel, 80) || undefined;
        if (typeof body.linkUrl === 'string') {
          const linkUrl = cleanText(body.linkUrl, 400);
          if (linkUrl && !isValidLinkUrl(linkUrl)) {
            return json({ error: 'Optional link must be a site path (/...) or http(s) URL.' }, 400, secHeaders);
          }
          updates.linkUrl = linkUrl || undefined;
        }
        if (typeof body.isFeatured === 'boolean') updates.isFeatured = body.isFeatured;

        const nextStatusRaw = cleanText(body.status, 30);
        if (nextStatusRaw === 'draft' || nextStatusRaw === 'published' || nextStatusRaw === 'archived') {
          updates.status = nextStatusRaw;
          updates.isActive = nextStatusRaw === 'published';
          if (nextStatusRaw === 'published' && !existing.publishedAt) {
            updates.publishedAt = new Date().toISOString();
          }
        } else if (typeof body.isActive === 'boolean') {
          updates.isActive = body.isActive;
          updates.status = body.isActive ? 'published' : 'draft';
          if (body.isActive && !existing.publishedAt) {
            updates.publishedAt = new Date().toISOString();
          }
        }

        const updated = await repo.updateSectionPost(id, updates);
        if (!updated) return json({ error: 'Section post not found.' }, 404, secHeaders);
        await repo
          .insertSecurityLog({
            eventType: 'admin_post_updated',
            actorRole: 'admin',
            actorId: auth.sub,
            ipAddress: clientIp,
            path: pathname,
            details: { postId: id, section: updated.section, status: updated.status },
          })
          .catch(() => undefined);
        return json({ ok: true, post: updated }, 200, secHeaders);
      }

      if (
        (method === 'PATCH' || method === 'DELETE') &&
        pathname.startsWith('/api/admin/artist-submissions/')
      ) {
        const auth = await authenticateRequest(request, env, repo, ['admin'], secHeaders);
        if (auth instanceof Response) return auth;
        const id = pathname.slice('/api/admin/artist-submissions/'.length);

        if (method === 'DELETE') {
          const ok = await repo.deleteArtistSubmission(id);
          if (!ok) return json({ error: 'Artist submission not found.' }, 404, secHeaders);
          return json({ ok: true }, 200, secHeaders);
        }

        const body = await readJsonBody(request);
        if (!body) return json({ error: 'Invalid JSON request.' }, 400, secHeaders);

        const status = cleanText(body.status, 30) as ReviewStatus;
        if (!['pending_review', 'approved', 'rejected'].includes(status)) {
          return json({ error: 'Invalid review status.' }, 400, secHeaders);
        }

        const db = await repo.readFullDatabase();
        const existing = db.artist_submissions.find((s) => s.id === id);
        if (!existing) return json({ error: 'Artist submission not found.' }, 404, secHeaders);

        const contentLink =
          typeof body.contentLink === 'string' && cleanText(body.contentLink, 400)
            ? cleanText(body.contentLink, 400)
            : undefined;
        if (contentLink && !isValidHttpUrl(contentLink)) {
          return json({ error: 'Content link must begin with http:// or https://.' }, 400, secHeaders);
        }

        const approvedAt =
          status === 'approved'
            ? typeof body.baseViews === 'number'
              ? new Date().toISOString()
              : existing.approvedAt || new Date().toISOString()
            : undefined;
        const baseViews =
          status === 'approved'
            ? typeof body.baseViews === 'number' && body.baseViews >= 0
              ? body.baseViews
              : existing.baseViews > 0
                ? existing.baseViews
                : 1
            : 0;
        const liveRatePerSec =
          status === 'approved'
            ? typeof body.liveRatePerSec === 'number' && body.liveRatePerSec >= 0
              ? body.liveRatePerSec
              : existing.liveRatePerSec > 0
                ? existing.liveRatePerSec
                : 0.4
            : 0;

        const updated = await repo.updateArtistSubmission(id, {
          status,
          admin_note:
            typeof body.adminNote === 'string'
              ? cleanText(body.adminNote, 400) || null
              : existing.adminNote || null,
          song_title:
            typeof body.songTitle === 'string' && cleanText(body.songTitle, 160)
              ? cleanText(body.songTitle, 160)
              : existing.songTitle,
          platform:
            typeof body.platform === 'string' && cleanText(body.platform, 80)
              ? cleanText(body.platform, 80)
              : existing.platform,
          content_link: contentLink || existing.contentLink,
          objective:
            typeof body.objective === 'string'
              ? cleanText(body.objective, 180)
              : existing.objective,
          notes:
            typeof body.notes === 'string'
              ? cleanText(body.notes, 600)
              : existing.notes,
          approved_at: approvedAt || null,
          base_views: baseViews,
          live_rate_per_sec: liveRatePerSec,
        });
        if (!updated) return json({ error: 'Artist submission not found.' }, 404, secHeaders);
        return json({ ok: true, submission: { ...updated, liveViews: computeLiveViews(updated) } }, 200, secHeaders);
      }

      if (
        (method === 'PATCH' || method === 'DELETE') &&
        pathname.startsWith('/api/admin/creator-posts/')
      ) {
        const auth = await authenticateRequest(request, env, repo, ['admin'], secHeaders);
        if (auth instanceof Response) return auth;
        const id = pathname.slice('/api/admin/creator-posts/'.length);

        if (method === 'DELETE') {
          const ok = await repo.deleteCreatorPost(id);
          if (!ok) return json({ error: 'Creator post not found.' }, 404, secHeaders);
          return json({ ok: true }, 200, secHeaders);
        }

        const body = await readJsonBody(request);
        if (!body) return json({ error: 'Invalid JSON request.' }, 400, secHeaders);

        const status = cleanText(body.status, 30) as ReviewStatus;
        if (!['pending_review', 'approved', 'rejected'].includes(status)) {
          return json({ error: 'Invalid review status.' }, 400, secHeaders);
        }

        const db = await repo.readFullDatabase();
        const existing = db.creator_posts.find((p) => p.id === id);
        if (!existing) return json({ error: 'Creator post not found.' }, 404, secHeaders);

        const contentUrl =
          typeof body.contentUrl === 'string' && cleanText(body.contentUrl, 400)
            ? cleanText(body.contentUrl, 400)
            : undefined;
        if (contentUrl && !isValidHttpUrl(contentUrl)) {
          return json({ error: 'Content URL must begin with http:// or https://.' }, 400, secHeaders);
        }

        const approvedAt =
          status === 'approved'
            ? typeof body.baseViews === 'number'
              ? new Date().toISOString()
              : existing.approvedAt || new Date().toISOString()
            : undefined;
        const baseViews =
          status === 'approved'
            ? typeof body.baseViews === 'number' && body.baseViews >= 0
              ? body.baseViews
              : existing.baseViews > 0
                ? existing.baseViews
                : 1
            : 0;
        const liveRatePerSec =
          status === 'approved'
            ? typeof body.liveRatePerSec === 'number' && body.liveRatePerSec >= 0
              ? body.liveRatePerSec
              : existing.liveRatePerSec > 0
                ? existing.liveRatePerSec
                : 0.5
            : 0;
        const bonusEarningsUsd =
          status === 'approved'
            ? typeof body.bonusEarningsUsd === 'number' && body.bonusEarningsUsd >= 0
              ? body.bonusEarningsUsd
              : existing.bonusEarningsUsd > 0
                ? existing.bonusEarningsUsd
                : 3.0
            : 0;
        const earningPer1kViewsUsd =
          status === 'approved' &&
          typeof body.earningPer1kViewsUsd === 'number' &&
          body.earningPer1kViewsUsd >= 0
            ? body.earningPer1kViewsUsd
            : existing.earningPer1kViewsUsd;

        const updated = await repo.updateCreatorPost(id, {
          status,
          admin_note:
            typeof body.adminNote === 'string'
              ? cleanText(body.adminNote, 400) || null
              : existing.adminNote || null,
          title:
            typeof body.title === 'string' && cleanText(body.title, 160)
              ? cleanText(body.title, 160)
              : existing.title,
          platform:
            typeof body.platform === 'string' && cleanText(body.platform, 60)
              ? cleanText(body.platform, 60)
              : existing.platform,
          content_url: contentUrl || existing.contentUrl,
          song_or_campaign:
            typeof body.songOrCampaign === 'string'
              ? cleanText(body.songOrCampaign, 180)
              : existing.songOrCampaign,
          notes:
            typeof body.notes === 'string'
              ? cleanText(body.notes, 600)
              : existing.notes,
          approved_at: approvedAt || null,
          base_views: baseViews,
          live_rate_per_sec: liveRatePerSec,
          bonus_earnings_usd: bonusEarningsUsd,
          earning_per_1k_views_usd: earningPer1kViewsUsd,
        });
        if (!updated) return json({ error: 'Creator post not found.' }, 404, secHeaders);

        const soundHub = normalizeSoundHubState(
          await repo.getSettingJson<SoundHubState>(SETTING_KEY_SOUND_HUB, EMPTY_SOUND_HUB_STATE),
        );
        const rawQuality = cleanText(body.qualityRating, 30);
        const hasQualityUpdate =
          ['excellent', 'good', 'needs_work', 'poor'].includes(rawQuality) ||
          typeof body.qualityFeedback === 'string' ||
          typeof body.prizeAwardedUsd === 'number' ||
          typeof body.campaignId === 'string' ||
          typeof body.soundTitle === 'string';
        if (hasQualityUpdate) {
          const prevMeta = soundHub.postMeta[id] || {};
          soundHub.postMeta[id] = {
            ...prevMeta,
            ...(['excellent', 'good', 'needs_work', 'poor'].includes(rawQuality)
              ? { qualityRating: rawQuality as PostQualityRating }
              : {}),
            ...(typeof body.qualityFeedback === 'string'
              ? { qualityFeedback: cleanText(body.qualityFeedback, 500) }
              : {}),
            ...(typeof body.prizeAwardedUsd === 'number' && Number.isFinite(body.prizeAwardedUsd)
              ? { prizeAwardedUsd: Math.max(0, Number(body.prizeAwardedUsd.toFixed(2))) }
              : {}),
            ...(typeof body.campaignId === 'string'
              ? { campaignId: cleanText(body.campaignId, 120) || undefined }
              : {}),
            ...(typeof body.soundTitle === 'string'
              ? { soundTitle: cleanText(body.soundTitle, 160) || undefined }
              : {}),
          };
          await repo.saveSettingJson(SETTING_KEY_SOUND_HUB, soundHub);
        }

        return json(
          {
            ok: true,
            post: {
              ...enrichCreatorPostWithSoundMeta(updated, soundHub),
              liveViews: computeLiveViews(updated),
              earningsUsd: computePostEarningsUsd(updated),
            },
          },
          200,
          secHeaders,
        );
      }

      if (
        method === 'POST' &&
        pathname.startsWith('/api/admin/creator-posts/') &&
        pathname.endsWith('/promote-winner')
      ) {
        const auth = await authenticateRequest(request, env, repo, ['admin'], secHeaders);
        if (auth instanceof Response) return auth;
        const postId = pathname.slice('/api/admin/creator-posts/'.length, -'/promote-winner'.length);
        const body = (await readJsonBody(request)) || {};
        const [db, rawComm, rawSoundHub] = await Promise.all([
          repo.readFullDatabase(),
          repo.getSettingJson<CommunityState>(SETTING_KEY_COMMUNITY, EMPTY_COMMUNITY_STATE),
          repo.getSettingJson<SoundHubState>(SETTING_KEY_SOUND_HUB, EMPTY_SOUND_HUB_STATE),
        ]);
        const post = db.creator_posts.find((p) => p.id === postId);
        if (!post) return json({ error: 'Creator post not found.' }, 404, secHeaders);
        const creator = db.creator_accounts.find((c) => c.id === post.creatorId);
        const community = normalizeCommunityState(rawComm);
        const soundHub = normalizeSoundHubState(rawSoundHub);
        const meta = creator ? community.profilesMeta[creator.id] || {} : {};
        const postMeta = soundHub.postMeta[post.id] || {};
        const liveViews = computeLiveViews(post);
        const amountWonUsd =
          typeof body.amountWonUsd === 'number' && Number.isFinite(body.amountWonUsd)
            ? Math.max(0, Number(body.amountWonUsd.toFixed(2)))
            : postMeta.prizeAwardedUsd ?? computePostEarningsUsd(post);
        const rawHandle = (meta.handle || creator?.stageName || post.creatorStageName || 'creator')
          .toLowerCase()
          .replace(/[^a-z0-9._]/g, '');
        const nowIso = new Date().toISOString();
        const winner: WinnerPostRecord = {
          id: crypto.randomUUID(),
          referenceId: makeRef('WIN'),
          creatorId: creator?.id || post.creatorId,
          creatorName: creator?.stageName || post.creatorStageName,
          handle: rawHandle ? `@${rawHandle}` : '@creator',
          photoUrl: meta.photoUrl || creator?.photoUrl,
          isVerified: Boolean(meta.isVerified || meta.slideVerificationStatus === 'approved'),
          country: creator?.country || 'Pan-Africa',
          campaignTitle: post.songOrCampaign || post.title,
          soundTitle: postMeta.soundTitle || post.songOrCampaign || post.title,
          videoUrl: post.contentUrl,
          amountWonUsd,
          viewsCount: liveViews,
          quote: typeof body.quote === 'string' ? cleanText(body.quote, 320) || undefined : undefined,
          awardedAt: nowIso,
          isPublished: true,
          createdAt: nowIso,
        };
        soundHub.winners.unshift(winner);
        await repo.saveSettingJson(SETTING_KEY_SOUND_HUB, soundHub);
        return json({ ok: true, winner }, 201, secHeaders);
      }

      if (method === 'GET' && pathname === '/api/admin/sound-campaigns') {
        const auth = await authenticateRequest(request, env, repo, ['admin'], secHeaders);
        if (auth instanceof Response) return auth;
        const [db, rawSoundHub] = await Promise.all([
          repo.readFullDatabase(),
          repo.getSettingJson<SoundHubState>(SETTING_KEY_SOUND_HUB, EMPTY_SOUND_HUB_STATE),
        ]);
        return json(
          { campaigns: buildPublicSoundCampaigns(normalizeSoundHubState(rawSoundHub), db.creator_posts, { includeAllStatuses: true }) },
          200,
          secHeaders,
        );
      }

      if (method === 'POST' && pathname === '/api/admin/sound-campaigns') {
        const auth = await authenticateRequest(request, env, repo, ['admin'], secHeaders);
        if (auth instanceof Response) return auth;
        const body = await readJsonBody(request);
        if (!body) return json({ error: 'Invalid JSON request.' }, 400, secHeaders);
        const title = cleanText(body.title, 140);
        const soundTitle = cleanText(body.soundTitle, 140);
        const soundUrl = cleanText(body.soundUrl, 500);
        if (!title || !soundTitle || !isValidHttpUrl(soundUrl)) {
          return json({ error: 'Campaign title, sound title, and valid http(s) sound link are required.' }, 400, secHeaders);
        }
        const rawCover = typeof body.coverImageUrl === 'string' ? cleanText(body.coverImageUrl, 500) : '';
        const coverImageUrl = rawCover && (isValidMediaUrl(rawCover) || isValidHttpUrl(rawCover)) ? rawCover : undefined;
        const accentColor = cleanText(body.accentColor, 20) || '#3d281f';
        const prizePoolUsd = Number(body.prizePoolUsd || 0);
        const daysInput = Number(body.durationDays || 14);
        const rawEndsAt = cleanText(body.endsAt, 60);
        const endsAt =
          rawEndsAt && Number.isFinite(Date.parse(rawEndsAt))
            ? new Date(rawEndsAt).toISOString()
            : new Date(Date.now() + Math.max(1, Math.min(365, Math.floor(daysInput || 14))) * 86400000).toISOString();
        const rawStatus = cleanText(body.status, 30);
        const status: SoundCampaignStatus = ['pending_review', 'active', 'ended', 'rejected'].includes(rawStatus)
          ? (rawStatus as SoundCampaignStatus)
          : 'active';
        const soundHub = normalizeSoundHubState(
          await repo.getSettingJson<SoundHubState>(SETTING_KEY_SOUND_HUB, EMPTY_SOUND_HUB_STATE),
        );
        const nowIso = new Date().toISOString();
        const campaign: SoundCampaignRecord = {
          id: crypto.randomUUID(),
          referenceId: makeRef('SND'),
          artistStageName: cleanText(body.artistStageName, 120) || 'VYBZ Artist',
          artistHandle: cleanText(body.artistHandle, 60) || undefined,
          title,
          soundTitle,
          soundUrl,
          coverImageUrl,
          accentColor: /^#[0-9a-fA-F]{6}$/.test(accentColor) ? accentColor : '#3d281f',
          prizePoolUsd: Number.isFinite(prizePoolUsd) ? Math.max(0, Number(prizePoolUsd.toFixed(2))) : 0,
          endsAt,
          soundsCount: Number.isFinite(Number(body.soundsCount)) ? Math.max(1, Math.min(50, Math.floor(Number(body.soundsCount)))) : 1,
          requirements: cleanText(body.requirements, 1200) || 'Use this official sound on TikTok and paste your video link on VYBZ for quality review.',
          inspirationNotes: cleanText(body.inspirationNotes, 800) || undefined,
          status,
          isFeatured: Boolean(body.isFeatured),
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        soundHub.campaigns.unshift(campaign);
        await repo.saveSettingJson(SETTING_KEY_SOUND_HUB, soundHub);
        return json({ ok: true, campaign }, 201, secHeaders);
      }

      if ((method === 'PATCH' || method === 'DELETE') && pathname.startsWith('/api/admin/sound-campaigns/')) {
        const auth = await authenticateRequest(request, env, repo, ['admin'], secHeaders);
        if (auth instanceof Response) return auth;
        const id = pathname.slice('/api/admin/sound-campaigns/'.length);
        const soundHub = normalizeSoundHubState(
          await repo.getSettingJson<SoundHubState>(SETTING_KEY_SOUND_HUB, EMPTY_SOUND_HUB_STATE),
        );
        if (method === 'DELETE') {
          const before = soundHub.campaigns.length;
          soundHub.campaigns = soundHub.campaigns.filter((c) => c.id !== id);
          if (soundHub.campaigns.length === before) return json({ error: 'Sound campaign not found.' }, 404, secHeaders);
          await repo.saveSettingJson(SETTING_KEY_SOUND_HUB, soundHub);
          return json({ ok: true }, 200, secHeaders);
        }
        const body = await readJsonBody(request);
        if (!body) return json({ error: 'Invalid JSON request.' }, 400, secHeaders);
        const target = soundHub.campaigns.find((c) => c.id === id);
        if (!target) return json({ error: 'Sound campaign not found.' }, 404, secHeaders);
        if (typeof body.title === 'string') target.title = cleanText(body.title, 140);
        if (typeof body.soundTitle === 'string') target.soundTitle = cleanText(body.soundTitle, 140);
        if (typeof body.soundUrl === 'string') {
          const u = cleanText(body.soundUrl, 500);
          if (!isValidHttpUrl(u)) return json({ error: 'Sound URL must start with http:// or https://.' }, 400, secHeaders);
          target.soundUrl = u;
        }
        if (typeof body.artistStageName === 'string') target.artistStageName = cleanText(body.artistStageName, 120);
        if (typeof body.artistHandle === 'string') target.artistHandle = cleanText(body.artistHandle, 60) || undefined;
        if (typeof body.coverImageUrl === 'string') {
          const rawCover = cleanText(body.coverImageUrl, 500);
          target.coverImageUrl = rawCover && (isValidMediaUrl(rawCover) || isValidHttpUrl(rawCover)) ? rawCover : undefined;
        }
        if (typeof body.accentColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(cleanText(body.accentColor, 20))) {
          target.accentColor = cleanText(body.accentColor, 20);
        }
        if (typeof body.prizePoolUsd === 'number' && Number.isFinite(body.prizePoolUsd)) {
          target.prizePoolUsd = Math.max(0, Number(body.prizePoolUsd.toFixed(2)));
        }
        if (typeof body.endsAt === 'string' && Number.isFinite(Date.parse(body.endsAt))) {
          target.endsAt = new Date(body.endsAt).toISOString();
        }
        if (typeof body.soundsCount === 'number' && Number.isFinite(body.soundsCount)) {
          target.soundsCount = Math.max(1, Math.min(50, Math.floor(body.soundsCount)));
        }
        if (typeof body.requirements === 'string') target.requirements = cleanText(body.requirements, 1200);
        if (typeof body.inspirationNotes === 'string') target.inspirationNotes = cleanText(body.inspirationNotes, 800) || undefined;
        if (typeof body.adminNote === 'string') target.adminNote = cleanText(body.adminNote, 400) || undefined;
        if (typeof body.isFeatured === 'boolean') target.isFeatured = body.isFeatured;
        if (typeof body.status === 'string' && ['pending_review', 'active', 'ended', 'rejected'].includes(body.status)) {
          target.status = body.status as SoundCampaignStatus;
        }
        target.updatedAt = new Date().toISOString();
        await repo.saveSettingJson(SETTING_KEY_SOUND_HUB, soundHub);
        return json({ ok: true, campaign: target }, 200, secHeaders);
      }

      if (method === 'GET' && pathname === '/api/admin/winners') {
        const auth = await authenticateRequest(request, env, repo, ['admin'], secHeaders);
        if (auth instanceof Response) return auth;
        const rawSoundHub = await repo.getSettingJson<SoundHubState>(SETTING_KEY_SOUND_HUB, EMPTY_SOUND_HUB_STATE);
        return json({ winners: buildPublicWinnersList(normalizeSoundHubState(rawSoundHub), true) }, 200, secHeaders);
      }

      if (method === 'POST' && pathname === '/api/admin/winners') {
        const auth = await authenticateRequest(request, env, repo, ['admin'], secHeaders);
        if (auth instanceof Response) return auth;
        const body = await readJsonBody(request);
        if (!body) return json({ error: 'Invalid JSON request.' }, 400, secHeaders);
        const creatorName = cleanText(body.creatorName, 120);
        const campaignTitle = cleanText(body.campaignTitle, 140);
        if (!creatorName || !campaignTitle) {
          return json({ error: 'Winner creator name and campaign title are required.' }, 400, secHeaders);
        }
        const rawHandle = cleanText(body.handle, 60) || creatorName.toLowerCase().replace(/[^a-z0-9._]/g, '');
        const rawVideo = typeof body.videoUrl === 'string' ? cleanText(body.videoUrl, 500) : '';
        const rawPhoto = typeof body.photoUrl === 'string' ? cleanText(body.photoUrl, 500) : '';
        const soundHub = normalizeSoundHubState(
          await repo.getSettingJson<SoundHubState>(SETTING_KEY_SOUND_HUB, EMPTY_SOUND_HUB_STATE),
        );
        const nowIso = new Date().toISOString();
        const winner: WinnerPostRecord = {
          id: crypto.randomUUID(),
          referenceId: makeRef('WIN'),
          creatorName,
          handle: rawHandle.startsWith('@') ? rawHandle : `@${rawHandle || 'creator'}`,
          country: cleanText(body.country, 80) || 'Pan-Africa',
          campaignTitle,
          soundTitle: cleanText(body.soundTitle, 140) || campaignTitle,
          videoUrl: rawVideo && isValidHttpUrl(rawVideo) ? rawVideo : undefined,
          photoUrl: rawPhoto && (isValidMediaUrl(rawPhoto) || isValidHttpUrl(rawPhoto)) ? rawPhoto : undefined,
          amountWonUsd: Number.isFinite(Number(body.amountWonUsd)) ? Math.max(0, Number(Number(body.amountWonUsd).toFixed(2))) : 0,
          viewsCount: Number.isFinite(Number(body.viewsCount)) ? Math.max(0, Math.floor(Number(body.viewsCount))) : 0,
          quote: typeof body.quote === 'string' ? cleanText(body.quote, 320) || undefined : undefined,
          isVerified: Boolean(body.isVerified),
          awardedAt: nowIso,
          isPublished: body.isPublished !== false,
          createdAt: nowIso,
        };
        soundHub.winners.unshift(winner);
        await repo.saveSettingJson(SETTING_KEY_SOUND_HUB, soundHub);
        return json({ ok: true, winner }, 201, secHeaders);
      }

      if ((method === 'PATCH' || method === 'DELETE') && pathname.startsWith('/api/admin/winners/')) {
        const auth = await authenticateRequest(request, env, repo, ['admin'], secHeaders);
        if (auth instanceof Response) return auth;
        const id = pathname.slice('/api/admin/winners/'.length);
        const soundHub = normalizeSoundHubState(
          await repo.getSettingJson<SoundHubState>(SETTING_KEY_SOUND_HUB, EMPTY_SOUND_HUB_STATE),
        );
        if (method === 'DELETE') {
          const before = soundHub.winners.length;
          soundHub.winners = soundHub.winners.filter((w) => w.id !== id);
          if (soundHub.winners.length === before) return json({ error: 'Winner post not found.' }, 404, secHeaders);
          await repo.saveSettingJson(SETTING_KEY_SOUND_HUB, soundHub);
          return json({ ok: true }, 200, secHeaders);
        }
        const body = await readJsonBody(request);
        if (!body) return json({ error: 'Invalid JSON request.' }, 400, secHeaders);
        const target = soundHub.winners.find((w) => w.id === id);
        if (!target) return json({ error: 'Winner post not found.' }, 404, secHeaders);
        if (typeof body.creatorName === 'string') target.creatorName = cleanText(body.creatorName, 120);
        if (typeof body.handle === 'string') {
          const h = cleanText(body.handle, 60);
          target.handle = h.startsWith('@') ? h : `@${h}`;
        }
        if (typeof body.country === 'string') target.country = cleanText(body.country, 80);
        if (typeof body.campaignTitle === 'string') target.campaignTitle = cleanText(body.campaignTitle, 140);
        if (typeof body.soundTitle === 'string') target.soundTitle = cleanText(body.soundTitle, 140);
        if (typeof body.quote === 'string') target.quote = cleanText(body.quote, 320) || undefined;
        if (typeof body.amountWonUsd === 'number' && Number.isFinite(body.amountWonUsd)) {
          target.amountWonUsd = Math.max(0, Number(body.amountWonUsd.toFixed(2)));
        }
        if (typeof body.viewsCount === 'number' && Number.isFinite(body.viewsCount)) {
          target.viewsCount = Math.max(0, Math.floor(body.viewsCount));
        }
        if (typeof body.isVerified === 'boolean') target.isVerified = body.isVerified;
        if (typeof body.isPublished === 'boolean') target.isPublished = body.isPublished;
        await repo.saveSettingJson(SETTING_KEY_SOUND_HUB, soundHub);
        return json({ ok: true, winner: target }, 200, secHeaders);
      }

      if (
        method === 'PATCH' &&
        pathname.startsWith('/api/admin/creators/') &&
        pathname.endsWith('/verification')
      ) {
        const auth = await authenticateRequest(request, env, repo, ['admin'], secHeaders);
        if (auth instanceof Response) return auth;
        const id = decodeURIComponent(
          pathname.slice('/api/admin/creators/'.length, -'/verification'.length),
        );
        const body = (await readJsonBody(request)) || {};
        const status = cleanText(body.status, 30) as SlideVerificationStatus;
        if (!['pending', 'approved', 'rejected'].includes(status)) {
          return json(
            { error: 'Invalid verification status. Use pending, approved, or rejected.' },
            400,
            secHeaders,
          );
        }
        const note = typeof body.note === 'string' ? cleanText(body.note, 400) : undefined;
        const [db, rawComm] = await Promise.all([
          repo.readFullDatabase(),
          repo.getSettingJson<CommunityState>(SETTING_KEY_COMMUNITY, EMPTY_COMMUNITY_STATE),
        ]);
        const account = db.creator_accounts.find((c) => c.id === id);
        if (!account) return json({ error: 'Creator account not found.' }, 404, secHeaders);

        let activeAccount = account;
        if (status === 'approved' && (account.accountStatus || 'active') === 'suspended') {
          const reactivated = await repo.updateCreatorAccount(id, { account_status: 'active' });
          if (reactivated) activeAccount = { ...account, accountStatus: 'active' };
        }

        const community = normalizeCommunityState(rawComm);
        const prevMeta = community.profilesMeta[id] || {};
        const isApproved = status === 'approved';
        community.profilesMeta[id] = {
          ...prevMeta,
          handle:
            prevMeta.handle ||
            normalizeHandle(
              '',
              activeAccount.stageName || activeAccount.fullName,
              activeAccount.referenceId,
            ),
          bio: prevMeta.bio !== undefined ? prevMeta.bio : activeAccount.bio,
          photoUrl: prevMeta.photoUrl || sanitizeCreatorProfile(activeAccount).photoUrl,
          slideVerificationStatus: status,
          isVerified: isApproved,
          verifiedAt: isApproved ? prevMeta.verifiedAt || new Date().toISOString() : undefined,
          verificationNote: note !== undefined ? note || undefined : prevMeta.verificationNote,
        };
        await repo.saveSettingJson(SETTING_KEY_COMMUNITY, community);

        return json(
          {
            ok: true,
            creator: enrichCreatorProfile(
              { ...activeAccount, photoUrl: sanitizeCreatorProfile(activeAccount).photoUrl },
              community,
            ),
          },
          200,
          secHeaders,
        );
      }

      if (
        (method === 'PATCH' || method === 'DELETE') &&
        pathname.startsWith('/api/admin/creators/')
      ) {
        const auth = await authenticateRequest(request, env, repo, ['admin'], secHeaders);
        if (auth instanceof Response) return auth;
        const id = decodeURIComponent(pathname.slice('/api/admin/creators/'.length));

        if (method === 'DELETE') {
          const ok = await repo.deleteCreatorAccount(id);
          if (!ok) return json({ error: 'Creator account not found.' }, 404, secHeaders);
          return json({ ok: true }, 200, secHeaders);
        }

        const body = await readJsonBody(request);
        if (!body) return json({ error: 'Invalid JSON request.' }, 400, secHeaders);
        const patch: Record<string, unknown> = {};
        if (typeof body.manualAdjustmentUsd === 'number' && Number.isFinite(body.manualAdjustmentUsd)) {
          patch.manual_adjustment_usd = Number(body.manualAdjustmentUsd.toFixed(2));
        }
        if (body.accountStatus === 'active' || body.accountStatus === 'suspended') {
          patch.account_status = body.accountStatus;
        }
        if (typeof body.adminDashboardNote === 'string') {
          patch.admin_dashboard_note = cleanText(body.adminDashboardNote, 500) || null;
        }
        if (typeof body.stageName === 'string' && cleanText(body.stageName, 120)) {
          patch.stage_name = cleanText(body.stageName, 120);
        }
        if (typeof body.fullName === 'string' && cleanText(body.fullName, 120)) {
          patch.full_name = cleanText(body.fullName, 120);
        }
        if (typeof body.email === 'string') {
          const nextEmail = cleanText(body.email, 160).toLowerCase();
          if (!EMAIL_REGEX.test(nextEmail)) {
            return json({ error: 'Please enter a valid creator email address.' }, 400, secHeaders);
          }
          const db = await repo.readFullDatabase();
          if (db.creator_accounts.some((c) => c.id !== id && c.email.toLowerCase() === nextEmail)) {
            return json({ error: 'Another creator account already uses that email.' }, 400, secHeaders);
          }
          patch.email = nextEmail;
        }
        if (typeof body.country === 'string') patch.country = cleanText(body.country, 80);
        if (typeof body.city === 'string') patch.city = cleanText(body.city, 80);
        if (typeof body.whatsapp === 'string') patch.whatsapp = cleanText(body.whatsapp, 60);
        if (typeof body.bio === 'string') patch.bio = cleanText(body.bio, 800);
        if (Array.isArray(body.platforms)) patch.platforms = cleanTextArray(body.platforms, 10, 60);
        if (Array.isArray(body.categories)) patch.categories = cleanTextArray(body.categories, 10, 60);
        if (typeof body.languages === 'string') patch.languages = cleanText(body.languages, 160);
        if (typeof body.profileLinks === 'string') patch.profile_links = cleanText(body.profileLinks, 500);
        if (typeof body.payoutMethod === 'string') patch.payout_method = cleanText(body.payoutMethod, 80);
        if (typeof body.payoutDetails === 'string') patch.payout_details = cleanText(body.payoutDetails, 160);

        const updated = await repo.updateCreatorAccount(id, patch);
        if (!updated) return json({ error: 'Creator account not found.' }, 404, secHeaders);

        const rawComm = await repo.getSettingJson<CommunityState>(
          SETTING_KEY_COMMUNITY,
          EMPTY_COMMUNITY_STATE,
        );
        const community = normalizeCommunityState(rawComm);
        const hasVerifyPatch =
          (typeof body.slideVerificationStatus === 'string' &&
            ['pending', 'approved', 'rejected'].includes(body.slideVerificationStatus)) ||
          typeof body.verificationNote === 'string';
        if (hasVerifyPatch) {
          const prevMeta = community.profilesMeta[id] || {};
          const nextMeta = { ...prevMeta };
          if (
            typeof body.slideVerificationStatus === 'string' &&
            ['pending', 'approved', 'rejected'].includes(body.slideVerificationStatus)
          ) {
            const vStatus = body.slideVerificationStatus as SlideVerificationStatus;
            nextMeta.slideVerificationStatus = vStatus;
            nextMeta.isVerified = vStatus === 'approved';
            nextMeta.verifiedAt =
              vStatus === 'approved' ? prevMeta.verifiedAt || new Date().toISOString() : undefined;
          }
          if (typeof body.verificationNote === 'string') {
            nextMeta.verificationNote = cleanText(body.verificationNote, 400) || undefined;
          }
          community.profilesMeta[id] = nextMeta;
          await repo.saveSettingJson(SETTING_KEY_COMMUNITY, community);
        }

        return json({ ok: true, creator: enrichCreatorProfile(updated, community) }, 200, secHeaders);
      }

      if (
        (method === 'PATCH' || method === 'DELETE') &&
        pathname.startsWith('/api/admin/artists/')
      ) {
        const auth = await authenticateRequest(request, env, repo, ['admin'], secHeaders);
        if (auth instanceof Response) return auth;
        const id = pathname.slice('/api/admin/artists/'.length);

        if (method === 'DELETE') {
          const ok = await repo.deleteArtistAccount(id);
          if (!ok) return json({ error: 'Artist account not found.' }, 404, secHeaders);
          return json({ ok: true }, 200, secHeaders);
        }

        const body = await readJsonBody(request);
        if (!body) return json({ error: 'Invalid JSON request.' }, 400, secHeaders);
        const patch: Record<string, unknown> = {};
        if (body.accountStatus === 'active' || body.accountStatus === 'suspended') {
          patch.account_status = body.accountStatus;
        }
        if (typeof body.adminDashboardNote === 'string') {
          patch.admin_dashboard_note = cleanText(body.adminDashboardNote, 500) || null;
        }
        if (typeof body.stageName === 'string' && cleanText(body.stageName, 120)) {
          patch.stage_name = cleanText(body.stageName, 120);
        }
        if (typeof body.artistName === 'string' && cleanText(body.artistName, 120)) {
          patch.artist_name = cleanText(body.artistName, 120);
        }
        if (typeof body.email === 'string') {
          const nextEmail = cleanText(body.email, 160).toLowerCase();
          if (!EMAIL_REGEX.test(nextEmail)) {
            return json({ error: 'Please enter a valid artist email address.' }, 400, secHeaders);
          }
          const db = await repo.readFullDatabase();
          if (db.artist_accounts.some((a) => a.id !== id && a.email.toLowerCase() === nextEmail)) {
            return json({ error: 'Another artist account already uses that email.' }, 400, secHeaders);
          }
          patch.email = nextEmail;
        }
        if (typeof body.country === 'string') patch.country = cleanText(body.country, 80);
        if (typeof body.phoneOrWhatsapp === 'string') {
          patch.phone_or_whatsapp = cleanText(body.phoneOrWhatsapp, 60);
        }
        if (typeof body.socialLinks === 'string') patch.social_links = cleanText(body.socialLinks, 500);

        const updated = await repo.updateArtistAccount(id, patch);
        if (!updated) return json({ error: 'Artist account not found.' }, 404, secHeaders);
        return json({ ok: true, artist: sanitizeArtistProfile(updated) }, 200, secHeaders);
      }

      if (method === 'PATCH' && pathname.startsWith('/api/admin/withdrawals/')) {
        const auth = await authenticateRequest(request, env, repo, ['admin'], secHeaders);
        if (auth instanceof Response) return auth;
        const id = pathname.slice('/api/admin/withdrawals/'.length);
        const body = await readJsonBody(request);
        if (!body) return json({ error: 'Invalid JSON request.' }, 400, secHeaders);
        const status = cleanText(body.status, 30) as WithdrawalStatus;
        if (!['pending', 'approved', 'completed', 'declined'].includes(status)) {
          return json({ error: 'Invalid withdrawal status.' }, 400, secHeaders);
        }

        const db = await repo.readFullDatabase();
        const target = db.withdrawal_requests.find((w) => w.id === id);
        if (!target) return json({ error: 'Withdrawal request not found.' }, 404, secHeaders);
        const creator = db.creator_accounts.find((c) => c.id === target.creatorId);

        let payoutRecorded = Boolean(target.payoutRecorded);
        if (status === 'completed' && !payoutRecorded && creator) {
          await repo.updateCreatorAccount(creator.id, {
            paid_out_usd: Number((creator.paidOutUsd + target.amountUsd).toFixed(2)),
          });
          await repo.insertPayout({
            referenceId: target.referenceId,
            creatorId: creator.id,
            creatorStageName: creator.stageName,
            amountUsd: target.amountUsd,
            payoutDateLabel: target.payoutCycleLabel || getNext26thPayoutInfo().nextPayoutLabel,
            method: formatWithdrawalMethodSummary(target),
            status: 'paid',
          });
          payoutRecorded = true;
        } else if (status !== 'completed' && payoutRecorded && creator) {
          await repo.updateCreatorAccount(creator.id, {
            paid_out_usd: Number(Math.max(0, creator.paidOutUsd - target.amountUsd).toFixed(2)),
          });
          await repo.deletePayoutByReference(target.referenceId);
          payoutRecorded = false;
        }

        const updated = await repo.updateWithdrawalRequest(id, {
          status,
          admin_note:
            typeof body.adminNote === 'string'
              ? cleanText(body.adminNote, 400) || null
              : target.adminNote || null,
          transaction_ref:
            typeof body.transactionRef === 'string'
              ? cleanText(body.transactionRef, 120) || null
              : target.transactionRef || null,
          payout_recorded: payoutRecorded,
        });
        return json({ ok: true, withdrawal: updated }, 200, secHeaders);
      }

      if (method === 'PATCH' && pathname.startsWith('/api/admin/affiliation-withdrawals/')) {
        const auth = await authenticateRequest(request, env, repo, ['admin'], secHeaders);
        if (auth instanceof Response) return auth;
        const id = pathname.slice('/api/admin/affiliation-withdrawals/'.length);
        const body = await readJsonBody(request);
        if (!body) return json({ error: 'Invalid JSON request.' }, 400, secHeaders);
        const status = cleanText(body.status, 30) as WithdrawalStatus;
        if (!['pending', 'approved', 'completed', 'declined'].includes(status)) {
          return json({ error: 'Invalid withdrawal status.' }, 400, secHeaders);
        }

        const affiliation = normalizeAffiliationState(
          await repo.getSettingJson<AffiliationState>(SETTING_KEY_AFFILIATION, EMPTY_AFFILIATION_STATE),
        );
        const row = affiliation.withdrawals.find((w) => w.id === id);
        if (!row) return json({ error: 'Affiliation withdrawal request not found.' }, 404, secHeaders);
        row.status = status;
        if (typeof body.adminNote === 'string') row.adminNote = cleanText(body.adminNote, 400) || undefined;
        if (typeof body.transactionRef === 'string') {
          row.transactionRef = cleanText(body.transactionRef, 120) || undefined;
        }
        row.updatedAt = new Date().toISOString();
        await repo.saveSettingJson(SETTING_KEY_AFFILIATION, affiliation);
        return json({ ok: true, withdrawal: row }, 200, secHeaders);
      }

      if (method === 'PATCH' && pathname === '/api/admin/packages') {
        const auth = await authenticateRequest(request, env, repo, ['admin'], secHeaders);
        if (auth instanceof Response) return auth;
        const body = await readJsonBody(request);
        if (!body) return json({ error: 'Invalid JSON request.' }, 400, secHeaders);

        const packagesState = normalizePackagesState(
          await repo.getSettingJson<PackagesState>(SETTING_KEY_PACKAGES, DEFAULT_PACKAGES_STATE),
        );
        packagesState.schemaVersion = CURRENT_PACKAGES_SCHEMA_VERSION;
        if (Array.isArray(body.plans) && body.plans.length > 0) {
          const incomingPlans = body.plans as Partial<PackagePlanRecord>[];
          const merged = packagesState.plans.map((existing) => {
            const incoming = incomingPlans.find((p) => p && p.id === existing.id);
            return incoming ? { ...existing, ...incoming, id: existing.id } : existing;
          });
          packagesState.plans = normalizePackagePlans(merged, false);
        }
        if (typeof body.paymentInstructions === 'string') {
          packagesState.paymentInstructions =
            cleanText(body.paymentInstructions, 1200) || packagesState.paymentInstructions;
        }
        if (Array.isArray(body.paymentMethods)) {
          packagesState.paymentMethods = normalizePackagePaymentMethods(body.paymentMethods);
        }
        await repo.saveSettingJson(SETTING_KEY_PACKAGES, packagesState);
        return json(
          {
            ok: true,
            plans: packagesState.plans,
            paymentInstructions: packagesState.paymentInstructions,
            paymentMethods: packagesState.paymentMethods || [],
          },
          200,
          secHeaders,
        );
      }

      if (method === 'PATCH' && pathname.startsWith('/api/admin/package-orders/')) {
        const auth = await authenticateRequest(request, env, repo, ['admin'], secHeaders);
        if (auth instanceof Response) return auth;
        const id = decodeURIComponent(pathname.slice('/api/admin/package-orders/'.length));
        const body = await readJsonBody(request);
        if (!body) return json({ error: 'Invalid JSON request.' }, 400, secHeaders);
        const status = cleanText(body.status, 30) as PackageOrderStatus;
        if (!['pending_admin', 'approved', 'declined'].includes(status)) {
          return json({ error: 'Invalid package order status.' }, 400, secHeaders);
        }

        const packagesState = normalizePackagesState(
          await repo.getSettingJson<PackagesState>(SETTING_KEY_PACKAGES, DEFAULT_PACKAGES_STATE),
        );
        const order = packagesState.orders.find((o) => o.id === id);
        if (!order) return json({ error: 'Package order not found.' }, 404, secHeaders);

        order.status = status;
        if (typeof body.adminNote === 'string') {
          order.adminNote = cleanText(body.adminNote, 400) || undefined;
        }
        order.updatedAt = new Date().toISOString();
        await repo.saveSettingJson(SETTING_KEY_PACKAGES, packagesState);

        if (status === 'approved') {
          const community = normalizeCommunityState(
            await repo.getSettingJson<CommunityState>(SETTING_KEY_COMMUNITY, EMPTY_COMMUNITY_STATE),
          );
          const prevMeta = community.profilesMeta[order.userId] || {};
          community.profilesMeta[order.userId] = {
            ...prevMeta,
            selectedPackageId: order.packageId,
            packageActivatedAt: new Date().toISOString(),
            chatOverrideMode:
              prevMeta.chatOverrideMode === 'locked' ? 'auto' : prevMeta.chatOverrideMode,
          };
          await repo.saveSettingJson(SETTING_KEY_COMMUNITY, community);
        }
        return json({ ok: true, order }, 200, secHeaders);
      }

      if (
        method === 'PATCH' &&
        pathname.startsWith('/api/admin/users/') &&
        pathname.endsWith('/package')
      ) {
        const auth = await authenticateRequest(request, env, repo, ['admin'], secHeaders);
        if (auth instanceof Response) return auth;
        const rest = pathname.slice('/api/admin/users/'.length, -'/package'.length);
        const slashIdx = rest.indexOf('/');
        if (slashIdx <= 0) return json({ error: 'Valid user role and ID required.' }, 400, secHeaders);
        const role = rest.slice(0, slashIdx);
        const userId = decodeURIComponent(rest.slice(slashIdx + 1));
        if ((role !== 'creator' && role !== 'artist') || !userId) {
          return json({ error: 'Valid user role and account ID are required.' }, 400, secHeaders);
        }
        const body = await readJsonBody(request);
        if (!body) return json({ error: 'Invalid JSON request.' }, 400, secHeaders);

        const [db, rawComm, rawPkgs] = await Promise.all([
          repo.readFullDatabase(),
          repo.getSettingJson<CommunityState>(SETTING_KEY_COMMUNITY, EMPTY_COMMUNITY_STATE),
          repo.getSettingJson<PackagesState>(SETTING_KEY_PACKAGES, DEFAULT_PACKAGES_STATE),
        ]);
        const exists =
          role === 'creator'
            ? db.creator_accounts.some((c) => c.id === userId)
            : db.artist_accounts.some((a) => a.id === userId);
        if (!exists) return json({ error: 'User account not found.' }, 404, secHeaders);

        const community = normalizeCommunityState(rawComm);
        const packagesState = normalizePackagesState(rawPkgs);
        const prevMeta = community.profilesMeta[userId] || {};
        const nextMeta = { ...prevMeta };

        if (body.packageId === null || body.packageId === '') {
          delete nextMeta.selectedPackageId;
          delete nextMeta.packageActivatedAt;
        } else if (isValidPackageTierId(body.packageId)) {
          nextMeta.selectedPackageId = body.packageId;
          nextMeta.packageActivatedAt = new Date().toISOString();
        }
        if (
          body.chatOverrideMode === 'auto' ||
          body.chatOverrideMode === 'open' ||
          body.chatOverrideMode === 'locked'
        ) {
          nextMeta.chatOverrideMode = body.chatOverrideMode as PackageChatOverrideMode;
        }
        if (body.platformFeeOverridePercent === null || body.platformFeeOverridePercent === '') {
          delete nextMeta.platformFeeOverridePercent;
        } else if (
          typeof body.platformFeeOverridePercent === 'number' ||
          typeof body.platformFeeOverridePercent === 'string'
        ) {
          const parsedFee = Number(body.platformFeeOverridePercent);
          if (Number.isFinite(parsedFee) && parsedFee >= 0 && parsedFee <= 95) {
            nextMeta.platformFeeOverridePercent = Number(parsedFee.toFixed(2));
          }
        }
        community.profilesMeta[userId] = nextMeta;
        await repo.saveSettingJson(SETTING_KEY_COMMUNITY, community);

        return json(
          {
            ok: true,
            packageSummary: resolveUserPackageSummary(packagesState, community, userId),
          },
          200,
          secHeaders,
        );
      }

      if (method === 'PATCH' && pathname.startsWith('/api/admin/chat-unlocks/')) {
        const auth = await authenticateRequest(request, env, repo, ['admin'], secHeaders);
        if (auth instanceof Response) return auth;
        const id = pathname.slice('/api/admin/chat-unlocks/'.length);
        const body = await readJsonBody(request);
        if (!body) return json({ error: 'Invalid JSON request.' }, 400, secHeaders);
        const status = cleanText(body.status, 30) as ChatUnlockStatus;
        if (!['pending_admin', 'approved', 'declined'].includes(status)) {
          return json({ error: 'Invalid chat unlock status.' }, 400, secHeaders);
        }

        const community = normalizeCommunityState(
          await repo.getSettingJson<CommunityState>(SETTING_KEY_COMMUNITY, EMPTY_COMMUNITY_STATE),
        );
        const list = Array.isArray(community.chatUnlockRequests) ? community.chatUnlockRequests : [];
        const row = list.find((r) => r.id === id);
        if (!row) return json({ error: 'Chat unlock request not found.' }, 404, secHeaders);
        row.status = status;
        if (typeof body.adminNote === 'string') row.adminNote = cleanText(body.adminNote, 400) || undefined;
        row.updatedAt = new Date().toISOString();
        community.chatUnlockRequests = list;
        await repo.saveSettingJson(SETTING_KEY_COMMUNITY, community);
        return json({ ok: true, request: row }, 200, secHeaders);
      }

      if (method === 'PATCH' && pathname === '/api/admin/chat-payment-instructions') {
        const auth = await authenticateRequest(request, env, repo, ['admin'], secHeaders);
        if (auth instanceof Response) return auth;
        const body = await readJsonBody(request);
        if (!body) return json({ error: 'Invalid JSON request.' }, 400, secHeaders);
        const instructions =
          cleanText(body.instructions, 1000) || DEFAULT_CHAT_PAYMENT_INSTRUCTIONS;
        const community = normalizeCommunityState(
          await repo.getSettingJson<CommunityState>(SETTING_KEY_COMMUNITY, EMPTY_COMMUNITY_STATE),
        );
        community.chatPaymentInstructions = instructions;
        await repo.saveSettingJson(SETTING_KEY_COMMUNITY, community);
        return json({ ok: true, instructions }, 200, secHeaders);
      }

      if (method === 'POST' && /^\/api\/admin\/users\/(creator|artist)\/[^/]+\/reset-password$/.test(pathname)) {
        const auth = await authenticateRequest(request, env, repo, ['admin'], secHeaders);
        if (auth instanceof Response) return auth;
        const parts = pathname.split('/');
        const role = parts[4] as 'creator' | 'artist';
        const id = parts[5] || '';
        const body = await readJsonBody(request);
        const newPassword = typeof body?.newPassword === 'string' ? body.newPassword : '';
        if (!id || newPassword.length < 6) {
          return json({ error: 'Valid account id and password (minimum 6 characters) are required.' }, 400, secHeaders);
        }
        const { hash, salt } = hashPasswordScrypt(newPassword);
        const updated =
          role === 'creator'
            ? await repo.updateCreatorAccount(id, { password_hash: hash, password_salt: salt })
            : await repo.updateArtistAccount(id, { password_hash: hash, password_salt: salt });
        if (!updated) return json({ error: 'User account not found.' }, 404, secHeaders);
        return json({ ok: true, message: 'User password reset successfully.' }, 200, secHeaders);
      }

      if (
        (method === 'PATCH' || method === 'DELETE') &&
        pathname.startsWith('/api/admin/contact-messages/')
      ) {
        const auth = await authenticateRequest(request, env, repo, ['admin'], secHeaders);
        if (auth instanceof Response) return auth;
        const id = pathname.slice('/api/admin/contact-messages/'.length);

        if (method === 'DELETE') {
          const ok = await repo.deleteGeneric('contact_messages', id);
          if (!ok) return json({ error: 'Contact message not found.' }, 404, secHeaders);
          return json({ ok: true }, 200, secHeaders);
        }

        const body = await readJsonBody(request);
        if (!body) return json({ error: 'Invalid JSON request.' }, 400, secHeaders);
        const status = typeof body.status === 'string' ? cleanText(body.status, 30) : undefined;
        if (status && !['received', 'replied', 'archived'].includes(status)) {
          return json({ error: 'Invalid contact message status.' }, 400, secHeaders);
        }
        const patch: Record<string, unknown> = {};
        if (status) {
          patch.status = status;
          if (status === 'replied') patch.replied_at = new Date().toISOString();
        }
        if (typeof body.adminNote === 'string') patch.admin_note = cleanText(body.adminNote, 500) || null;
        const row = await repo.updateGeneric('contact_messages', id, patch);
        if (!row) return json({ error: 'Contact message not found.' }, 404, secHeaders);
        return json({ ok: true, message: row }, 200, secHeaders);
      }

      if (
        (method === 'PATCH' || method === 'DELETE') &&
        pathname.startsWith('/api/admin/newsletter/')
      ) {
        const auth = await authenticateRequest(request, env, repo, ['admin'], secHeaders);
        if (auth instanceof Response) return auth;
        const id = pathname.slice('/api/admin/newsletter/'.length);

        if (method === 'DELETE') {
          const ok = await repo.deleteGeneric('newsletter_subscribers', id);
          if (!ok) return json({ error: 'Subscriber not found.' }, 404, secHeaders);
          return json({ ok: true }, 200, secHeaders);
        }

        const body = await readJsonBody(request);
        if (!body) return json({ error: 'Invalid JSON request.' }, 400, secHeaders);
        const status = typeof body.status === 'string' ? cleanText(body.status, 30) : undefined;
        if (status && !['subscribed', 'replied'].includes(status)) {
          return json({ error: 'Invalid subscriber status.' }, 400, secHeaders);
        }
        const patch: Record<string, unknown> = {};
        if (status) patch.status = status;
        if (typeof body.adminNote === 'string') patch.admin_note = cleanText(body.adminNote, 500) || null;
        const row = await repo.updateGeneric('newsletter_subscribers', id, patch);
        if (!row) return json({ error: 'Subscriber not found.' }, 404, secHeaders);
        return json({ ok: true, subscriber: row }, 200, secHeaders);
      }

      if (
        (method === 'PATCH' || method === 'DELETE') &&
        pathname.startsWith('/api/admin/inquiries/')
      ) {
        const auth = await authenticateRequest(request, env, repo, ['admin'], secHeaders);
        if (auth instanceof Response) return auth;
        const rest = pathname.slice('/api/admin/inquiries/'.length).split('/');
        const kind = rest[0] as 'collaboration' | 'partner' | 'sponsor';
        const id = rest[1] || '';
        if (!['collaboration', 'partner', 'sponsor'].includes(kind) || !id) {
          return json({ error: 'Invalid inquiry path.' }, 400, secHeaders);
        }
        const table =
          kind === 'collaboration'
            ? 'collaboration_requests'
            : kind === 'partner'
              ? 'industry_partners'
              : 'sponsorship_inquiries';

        if (method === 'DELETE') {
          const ok = await repo.deleteGeneric(table, id);
          if (!ok) return json({ error: 'Inquiry not found.' }, 404, secHeaders);
          return json({ ok: true }, 200, secHeaders);
        }

        const body = await readJsonBody(request);
        if (!body) return json({ error: 'Invalid JSON request.' }, 400, secHeaders);
        const status = cleanText(body.status, 30) as ReviewStatus;
        if (!['pending_review', 'approved', 'rejected'].includes(status)) {
          return json({ error: 'Invalid status.' }, 400, secHeaders);
        }
        const patch: Record<string, unknown> = { status };
        if (typeof body.adminNote === 'string') patch.admin_note = cleanText(body.adminNote, 400);
        const row = await repo.updateGeneric(table, id, patch);
        if (!row) return json({ error: 'Inquiry not found.' }, 404, secHeaders);
        return json({ ok: true, inquiry: row }, 200, secHeaders);
      }

      if (method === 'POST' && pathname.startsWith('/api/admin/payouts/')) {
        const auth = await authenticateRequest(request, env, repo, ['admin'], secHeaders);
        if (auth instanceof Response) return auth;
        const creatorId = pathname.slice('/api/admin/payouts/'.length);

        const db = await repo.readFullDatabase();
        const creator = db.creator_accounts.find((c) => c.id === creatorId);
        if (!creator) return json({ error: 'Creator account not found.' }, 404, secHeaders);

        const creatorPosts = db.creator_posts.filter((p) => p.creatorId === creatorId);
        const balances = computeCreatorBalances(creator, creatorPosts, db.withdrawal_requests);
        const amountDue = balances.availableToWithdrawUsd;
        if (amountDue <= 0) {
          return json({ error: 'No available unpaid balance due for this creator.' }, 400, secHeaders);
        }

        const now = new Date();
        const monthYear = now.toLocaleDateString('en-US', {
          month: 'long',
          year: 'numeric',
          timeZone: 'UTC',
        });

        await repo.updateCreatorAccount(creator.id, {
          paid_out_usd: Number((creator.paidOutUsd + amountDue).toFixed(2)),
        });
        const payout: PayoutRecord = await repo.insertPayout({
          referenceId: makeRef('PAY'),
          creatorId: creator.id,
          creatorStageName: creator.stageName,
          amountUsd: amountDue,
          payoutDateLabel: `26 ${monthYear}`,
          method: `${creator.payoutMethod || 'Mobile Money'}: ${creator.payoutDetails || creator.whatsapp}`,
          status: 'paid',
        });

        return json({ ok: true, payout }, 201, secHeaders);
      }

      // ==================== PUBLIC INQUIRIES ====================

      if (method === 'POST' && pathname === '/api/collaborations') {
        const body = await readJsonBody(request);
        if (!body) return json({ error: 'Invalid JSON request.' }, 400, secHeaders);

        const creatorId = cleanText(body.creatorId, 100);
        const creatorName = cleanText(body.creatorName, 120);
        const requesterName = cleanText(body.requesterName, 120);
        const requesterEmail = cleanText(body.requesterEmail, 160);
        const requesterOrganization = cleanText(body.requesterOrganization, 160);
        const country = cleanText(body.country, 100);
        const collaborationFormat = cleanText(body.collaborationFormat, 160);
        const campaignBrief = cleanText(body.campaignBrief, 2000);
        const proposedTimeline = cleanText(body.proposedTimeline, 160);
        const proposedBudget = cleanText(body.proposedBudget, 120);

        if (!creatorId || !creatorName || !requesterName || !EMAIL_REGEX.test(requesterEmail) || !campaignBrief) {
          return json(
            { error: 'Please complete your name, valid email, selected profile, and campaign brief.' },
            400,
            secHeaders,
          );
        }

        const referenceId = makeRef('COL');
        const createdAt = new Date().toISOString();
        await repo.insertGeneric('collaboration_requests', {
          reference_id: referenceId,
          creator_id: creatorId,
          creator_name: creatorName,
          requester_name: requesterName,
          requester_email: requesterEmail,
          requester_organization: requesterOrganization,
          country,
          collaboration_format: collaborationFormat,
          campaign_brief: campaignBrief,
          proposed_timeline: proposedTimeline,
          proposed_budget: proposedBudget,
          status: 'pending_review',
        });

        return json(
          {
            ok: true,
            referenceId,
            createdAt,
            status: 'pending_review',
            message:
              'Collaboration inquiry submitted for manual review. VYBZ will verify availability, deliverables, agreement, and negotiated rate before any confirmation.',
          },
          201,
          secHeaders,
        );
      }

      if (method === 'POST' && pathname === '/api/partners') {
        const body = await readJsonBody(request);
        if (!body) return json({ error: 'Invalid JSON request.' }, 400, secHeaders);

        const organizationName = cleanText(body.organizationName, 160);
        const website = cleanText(body.website, 300);
        const contactPerson = cleanText(body.contactPerson, 120);
        const email = cleanText(body.email, 160);
        const country = cleanText(body.country, 100);
        const organizationType = cleanText(body.organizationType, 120);
        const proposedCollaboration = cleanText(body.proposedCollaboration, 2000);
        const additionalInfo = cleanText(body.additionalInfo, 2000);

        if (!organizationName || !contactPerson || !EMAIL_REGEX.test(email) || !country || !organizationType || !proposedCollaboration) {
          return json(
            { error: 'Please complete all required organization, contact, and collaboration proposal fields.' },
            400,
            secHeaders,
          );
        }
        if (website && !isValidHttpUrl(website)) {
          return json({ error: 'If provided, website URL must begin with http:// or https://.' }, 400, secHeaders);
        }

        const referenceId = makeRef('PRT');
        const createdAt = new Date().toISOString();
        await repo.insertGeneric('industry_partners', {
          reference_id: referenceId,
          organization_name: organizationName,
          website,
          contact_person: contactPerson,
          email,
          country,
          organization_type: organizationType,
          proposed_collaboration: proposedCollaboration,
          additional_info: additionalInfo,
          status: 'pending_review',
        });

        return json(
          { ok: true, referenceId, createdAt, status: 'pending_review', message: 'Industry partnership inquiry recorded for review.' },
          201,
          secHeaders,
        );
      }

      if (method === 'POST' && pathname === '/api/sponsors') {
        const body = await readJsonBody(request);
        if (!body) return json({ error: 'Invalid JSON request.' }, 400, secHeaders);

        const companyName = cleanText(body.companyName, 160);
        const contactPerson = cleanText(body.contactPerson, 120);
        const email = cleanText(body.email, 160);
        const country = cleanText(body.country, 100);
        const programme = cleanText(body.programme, 160);
        const proposedBudget = cleanText(body.proposedBudget, 120);
        const message = cleanText(body.message, 2000);

        if (!companyName || !contactPerson || !EMAIL_REGEX.test(email) || !country || !programme || !message) {
          return json(
            { error: 'Please complete all required brand, contact, programme, and message fields.' },
            400,
            secHeaders,
          );
        }

        const referenceId = makeRef('SPN');
        const createdAt = new Date().toISOString();
        await repo.insertGeneric('sponsorship_inquiries', {
          reference_id: referenceId,
          company_name: companyName,
          contact_person: contactPerson,
          email,
          country,
          programme,
          proposed_budget: proposedBudget,
          message,
          status: 'pending_review',
        });

        return json(
          { ok: true, referenceId, createdAt, status: 'pending_review', message: 'Sponsorship inquiry recorded for partnership team review.' },
          201,
          secHeaders,
        );
      }

      if (method === 'POST' && pathname === '/api/contact') {
        const body = await readJsonBody(request);
        if (!body) return json({ error: 'Invalid JSON request.' }, 400, secHeaders);

        const inquiryType = cleanText(body.inquiryType, 100);
        const fullName = cleanText(body.fullName, 120);
        const email = cleanText(body.email, 160);
        const organizationOrRole = cleanText(body.organizationOrRole, 160);
        const whatsapp = cleanText(body.whatsapp, 60);
        const subject = cleanText(body.subject, 200);
        const message = cleanText(body.message, 2500);

        if (!inquiryType || !fullName || !EMAIL_REGEX.test(email) || !subject || !message) {
          return json(
            { error: 'Please select an inquiry category and complete your name, valid email, subject, and message.' },
            400,
            secHeaders,
          );
        }

        const referenceId = makeRef('MSG');
        const createdAt = new Date().toISOString();
        await repo.insertGeneric('contact_messages', {
          reference_id: referenceId,
          inquiry_type: inquiryType,
          full_name: fullName,
          email,
          organization_or_role: organizationOrRole,
          whatsapp: whatsapp || null,
          subject,
          message,
          status: 'received',
        });

        return json(
          {
            ok: true,
            referenceId,
            createdAt,
            status: 'received',
            message: 'Your inquiry has been recorded. Our team will respond via your provided email.',
          },
          201,
          secHeaders,
        );
      }

      if (method === 'POST' && pathname === '/api/newsletter') {
        const body = await readJsonBody(request);
        if (!body) return json({ error: 'Invalid JSON request.' }, 400, secHeaders);
        const email = cleanText(body.email, 160).toLowerCase();
        const name = cleanText(body.name, 120);
        const source = cleanText(body.source, 60) || 'footer';
        if (!EMAIL_REGEX.test(email)) {
          return json({ error: 'Please enter a valid email address.' }, 400, secHeaders);
        }

        const db = await repo.readFullDatabase();
        const existing = db.newsletter_subscribers.find((s) => s.email.toLowerCase() === email);
        if (existing) {
          if (name && !existing.name) {
            await repo.updateGeneric('newsletter_subscribers', existing.id, { name });
          }
          return json(
            {
              ok: true,
              referenceId: existing.referenceId,
              createdAt: existing.createdAt,
              message: 'You are already subscribed to VYBZ NETWORK updates.',
            },
            201,
            secHeaders,
          );
        }

        const createdAt = new Date().toISOString();
        const referenceId = makeRef('NWS');
        await repo.insertGeneric('newsletter_subscribers', {
          reference_id: referenceId,
          email,
          name: name || null,
          source,
          status: 'subscribed',
        });

        return json(
          {
            ok: true,
            referenceId,
            createdAt,
            message: 'Subscribed! Welcome to VYBZ NETWORK updates.',
          },
          201,
          secHeaders,
        );
      }

      // ==================== VYBZ SOCIAL PLATFORM API ====================
      if (pathname.startsWith('/api/social/') || pathname.startsWith('/api/admin/social/')) {
        const body =
          method === 'GET' || method === 'HEAD' || method === 'OPTIONS'
            ? {}
            : ((await readJsonBody(request)) || {});
        const result = await handleSocialApiRequest({
          method,
          pathname,
          query: url.searchParams,
          body,
          authHeader: request.headers.get('Authorization'),
          deps: {
            loadState: async () =>
              repo.getSettingJson<SocialState>(SETTING_KEY_SOCIAL, EMPTY_SOCIAL_STATE),
            saveState: async (nextState) => {
              await repo.saveSettingJson(SETTING_KEY_SOCIAL, nextState);
            },
            loadSoundCampaigns: async () => {
              const rawHub = await repo.getSettingJson<SoundHubState>(
                SETTING_KEY_SOUND_HUB,
                EMPTY_SOUND_HUB_STATE,
              );
              const hub = normalizeSoundHubState(rawHub);
              return buildPublicSoundCampaigns(hub, [], { includeAllStatuses: false }).map((c) => ({
                id: c.id,
                referenceId: c.referenceId,
                artistStageName: c.artistStageName,
                artistHandle: c.artistHandle,
                title: c.title,
                soundTitle: c.soundTitle,
                soundUrl: c.soundUrl,
                coverImageUrl: c.coverImageUrl,
                accentColor: c.accentColor,
                prizePoolUsd: c.prizePoolUsd,
                endsAt: c.endsAt,
                requirements: c.requirements,
                status: c.status,
              }));
            },
            hashPassword: hashPasswordScrypt,
            verifyPassword,
            signToken: (p) => signSessionToken(p, env),
            verifyToken: (t) => verifySessionToken(t, env),
            sha256Hex: async (input: string) => {
              const digest = await crypto.subtle.digest(
                'SHA-256',
                new TextEncoder().encode(input),
              );
              return toHex(new Uint8Array(digest));
            },
          },
        });
        if (result) {
          return json(result.body, result.status, secHeaders);
        }
      }

      return json({ error: 'API route not found.' }, 404, secHeaders);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unexpected server error.';
      console.error('[Worker API Error]', method, pathname, msg);
      return json({ error: 'Unexpected server error.' }, 500, secHeaders);
    }
  },
};
