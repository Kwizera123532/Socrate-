import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  hashPassword,
  registerSessionValidator,
  timingSafeCompareStrings,
  verifyPassword,
} from './auth.js';
import {
  AdminCredentialRecord,
  AdminSectionPost,
  ArtistAccountRecord,
  ArtistSubmissionRecord,
  CategoryRecord,
  CreatorAccountRecord,
  CreatorPostRecord,
  DatabaseSchema,
  DEFAULT_CATEGORIES,
  DEFAULT_SERVER_SITE_CONFIG,
  HomepageBannerRecord,
  MediaAssetRecord,
  mergeSiteConfig,
  PayoutRecord,
  PostPublishStatus,
  PUBLIC_SAMPLE_CREATOR_PROFILES,
  PublicCreatorProfile,
  ReviewStatus,
  SectionTarget,
  SecurityAuditLogRecord,
  SiteContentConfig,
  SlideVerificationStatus,
  WithdrawalMethod,
  WithdrawalPaymentDetails,
  WithdrawalRequestRecord,
  WithdrawalStatus,
} from './dbTypes.js';
import {
  DATA_DIR,
  deletePersistentMediaObject,
  ensureLocalUploadDir,
  MediaKind,
  parseDataUrlToBuffer,
  storePersistentMediaBuffer,
  UPLOAD_DIR,
} from './media.js';
import { makeSlug } from './security.js';
import { getSupabaseAdminClient, getSupabaseConfigStatus, probeSupabaseStatus } from './supabase.js';
import { SupabaseRepo } from './supabaseRepo.js';
import {
  AffiliationState,
  AffiliationWithdrawalRecord,
  ChatAccessMode,
  ChatUnlockRequestRecord,
  ChatUnlockStatus,
  CommunityState,
  PackageChatOverrideMode,
  PackageOrderRecord,
  PackageOrderStatus,
  PackagePaymentDetails,
  PackagePaymentMethod,
  PackagePaymentMethodConfig,
  PackagePlanRecord,
  PackagesState,
  PackageTierId,
  PasswordResetRecord,
  PostQualityRating,
  SoundCampaignRecord,
  SoundCampaignStatus,
  SoundHubState,
  WinnerPostRecord,
} from './dbTypes.js';
import {
  CURRENT_PACKAGES_SCHEMA_VERSION,
  DEFAULT_PACKAGES_STATE,
  isValidPackageTierId,
  normalizePackagePaymentMethods,
  normalizePackagePlans,
  normalizePackagesState,
  resolveUserPackageSummary,
  SETTING_KEY_PACKAGES,
} from './packages.js';
import {
  buildPublicSoundCampaigns,
  buildPublicWinnersList,
  buildTop20Leaderboard,
  EMPTY_SOUND_HUB_STATE,
  enrichCreatorPostWithSoundMeta,
  normalizeSoundHubState,
  SETTING_KEY_SOUND_HUB,
} from './soundCampaigns.js';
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
} from './communityAffiliation.js';

export * from './dbTypes.js';
export { UPLOAD_DIR };

const DB_FILE = path.join(DATA_DIR, 'vybz-network-db.json');
const EXTRA_SETTINGS_FILE = path.join(DATA_DIR, 'vybz-extra-settings.json');

const EMPTY_DB: DatabaseSchema = {
  adminCredential: null,
  siteConfig: DEFAULT_SERVER_SITE_CONFIG,
  categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
  media_assets: [],
  homepage_banners: [],
  featured_creators: PUBLIC_SAMPLE_CREATOR_PROFILES.map((p) => ({ ...p })),
  section_posts: [],
  creator_accounts: [],
  creator_posts: [],
  artist_accounts: [],
  artist_submissions: [],
  payouts: [],
  withdrawal_requests: [],
  collaboration_requests: [],
  industry_partners: [],
  sponsorship_inquiries: [],
  contact_messages: [],
  newsletter_subscribers: [],
  security_audit_logs: [],
};

let writeQueue: Promise<void> = Promise.resolve();

function enqueueMutation<T>(task: () => Promise<T>): Promise<T> {
  const run = writeQueue.then(task, task);
  writeQueue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

async function getRepo(): Promise<SupabaseRepo | null> {
  const client = getSupabaseAdminClient();
  if (!client) return null;
  const probe = await probeSupabaseStatus();
  return probe.schemaReady ? new SupabaseRepo(client) : null;
}

function ensureLocalStorage(): void {
  ensureLocalUploadDir();
  if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify(EMPTY_DB, null, 2), 'utf8');
  }
}

function normalizeSectionPost(raw: Partial<AdminSectionPost>): AdminSectionPost {
  const status: PostPublishStatus =
    raw.status === 'draft' || raw.status === 'archived' || raw.status === 'published'
      ? raw.status
      : raw.isActive === false
        ? 'draft'
        : 'published';
  const createdAt = raw.createdAt || new Date().toISOString();
  return {
    id: raw.id || crypto.randomUUID(),
    slug: raw.slug || makeSlug(raw.title || 'post', 'post'),
    section: (raw.section || 'home') as SectionTarget,
    badge: raw.badge || 'Featured Update',
    title: raw.title || 'Untitled',
    description: raw.description || '',
    body: raw.body || undefined,
    categoryId: raw.categoryId || undefined,
    categoryName: raw.categoryName || undefined,
    tags: Array.isArray(raw.tags) ? raw.tags : [],
    featuredImageId: raw.featuredImageId || undefined,
    imageUrl: raw.imageUrl || undefined,
    videoAssetId: raw.videoAssetId || undefined,
    videoUrl: raw.videoUrl || undefined,
    linkLabel: raw.linkLabel || undefined,
    linkUrl: raw.linkUrl || undefined,
    status,
    isActive: status === 'published' && raw.isActive !== false,
    isFeatured: Boolean(raw.isFeatured),
    publishedAt: raw.publishedAt || (status === 'published' ? createdAt : undefined),
    createdAt,
    updatedAt: raw.updatedAt || createdAt,
  };
}

function readLocalDb(): DatabaseSchema {
  ensureLocalStorage();
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
    const mergedConfig = mergeSiteConfig(DEFAULT_SERVER_SITE_CONFIG, parsed.siteConfig);
    return {
      adminCredential: parsed.adminCredential
        ? {
            ...parsed.adminCredential,
            tokenVersion: parsed.adminCredential.tokenVersion || 1,
          }
        : null,
      siteConfig: mergedConfig,
      categories:
        Array.isArray(parsed.categories) && parsed.categories.length > 0
          ? parsed.categories
          : DEFAULT_CATEGORIES.map((c) => ({ ...c })),
      media_assets: Array.isArray(parsed.media_assets) ? parsed.media_assets : [],
      homepage_banners: Array.isArray(parsed.homepage_banners) ? parsed.homepage_banners : [],
      featured_creators: Array.isArray(parsed.featured_creators)
        ? parsed.featured_creators
        : PUBLIC_SAMPLE_CREATOR_PROFILES.map((p) => ({ ...p })),
      section_posts: Array.isArray(parsed.section_posts)
        ? parsed.section_posts.map(normalizeSectionPost)
        : [],
      creator_accounts: Array.isArray(parsed.creator_accounts) ? parsed.creator_accounts : [],
      creator_posts: Array.isArray(parsed.creator_posts) ? parsed.creator_posts : [],
      artist_accounts: Array.isArray(parsed.artist_accounts) ? parsed.artist_accounts : [],
      artist_submissions: Array.isArray(parsed.artist_submissions) ? parsed.artist_submissions : [],
      payouts: Array.isArray(parsed.payouts) ? parsed.payouts : [],
      withdrawal_requests: Array.isArray(parsed.withdrawal_requests) ? parsed.withdrawal_requests : [],
      collaboration_requests: Array.isArray(parsed.collaboration_requests)
        ? parsed.collaboration_requests
        : [],
      industry_partners: Array.isArray(parsed.industry_partners) ? parsed.industry_partners : [],
      sponsorship_inquiries: Array.isArray(parsed.sponsorship_inquiries)
        ? parsed.sponsorship_inquiries
        : [],
      contact_messages: Array.isArray(parsed.contact_messages) ? parsed.contact_messages : [],
      newsletter_subscribers: Array.isArray(parsed.newsletter_subscribers)
        ? parsed.newsletter_subscribers
        : [],
      security_audit_logs: Array.isArray(parsed.security_audit_logs)
        ? parsed.security_audit_logs
        : [],
    };
  } catch {
    return {
      ...EMPTY_DB,
      categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
      featured_creators: PUBLIC_SAMPLE_CREATOR_PROFILES.map((p) => ({ ...p })),
    };
  }
}

function writeLocalDb(data: DatabaseSchema): void {
  ensureLocalStorage();
  const tempFile = `${DB_FILE}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tempFile, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tempFile, DB_FILE);
}

async function readDb(): Promise<DatabaseSchema> {
  const repo = await getRepo();
  if (repo) {
    return repo.readFullDatabase();
  }
  return readLocalDb();
}

function readLocalExtraSettings(): Record<string, unknown> {
  ensureLocalStorage();
  try {
    if (!fs.existsSync(EXTRA_SETTINGS_FILE)) return {};
    const parsed = JSON.parse(fs.readFileSync(EXTRA_SETTINGS_FILE, 'utf8'));
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

function writeLocalExtraSettings(obj: Record<string, unknown>): void {
  ensureLocalStorage();
  const tempFile = `${EXTRA_SETTINGS_FILE}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tempFile, JSON.stringify(obj, null, 2), 'utf8');
  fs.renameSync(tempFile, EXTRA_SETTINGS_FILE);
}

async function getSettingJson<T>(key: string, fallback: T): Promise<T> {
  const repo = await getRepo();
  if (repo) {
    return repo.getSettingJson(key, fallback);
  }
  const all = readLocalExtraSettings();
  return (all[key] as T) ?? fallback;
}

async function saveSettingJson(key: string, value: unknown): Promise<void> {
  const repo = await getRepo();
  if (repo) {
    await repo.saveSettingJson(key, value);
    return;
  }
  await enqueueMutation(async () => {
    const all = readLocalExtraSettings();
    all[key] = value;
    writeLocalExtraSettings(all);
  });
}

async function getCommunityState(): Promise<CommunityState> {
  return normalizeCommunityState(
    await getSettingJson('vybz_community_state', EMPTY_COMMUNITY_STATE),
  );
}

async function saveCommunityState(state: CommunityState): Promise<void> {
  await saveSettingJson('vybz_community_state', state);
}

async function getAffiliationState(): Promise<AffiliationState> {
  return normalizeAffiliationState(
    await getSettingJson('vybz_affiliation_state', EMPTY_AFFILIATION_STATE),
  );
}

async function saveAffiliationState(state: AffiliationState): Promise<void> {
  await saveSettingJson('vybz_affiliation_state', state);
}

async function getPackagesState(): Promise<PackagesState> {
  return normalizePackagesState(
    await getSettingJson(SETTING_KEY_PACKAGES, DEFAULT_PACKAGES_STATE),
  );
}

async function savePackagesState(state: PackagesState): Promise<void> {
  await saveSettingJson(SETTING_KEY_PACKAGES, state);
}

async function getSoundHubState(): Promise<SoundHubState> {
  return normalizeSoundHubState(
    await getSettingJson(SETTING_KEY_SOUND_HUB, EMPTY_SOUND_HUB_STATE),
  );
}

async function saveSoundHubState(state: SoundHubState): Promise<void> {
  await saveSettingJson(SETTING_KEY_SOUND_HUB, state);
}

function makeRef(prefix: string): string {
  const token = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `VYBZ-${prefix}-${token}`;
}

export async function getPersistenceDiagnostics() {
  const supa = getSupabaseConfigStatus();
  const probe = await probeSupabaseStatus();
  return {
    mode: probe.schemaReady ? ('supabase' as const) : ('local_fallback' as const),
    supabaseConfigured: supa.configured,
    supabaseSchemaReady: probe.schemaReady,
    diagnosticReason: probe.reason,
    hasSupabaseUrl: supa.hasUrl,
    hasSupabaseAnonKey: supa.hasAnonKey,
    hasSupabaseServiceRoleKey: supa.hasServiceRoleKey,
    mediaBucket: supa.bucket,
  };
}

// Register server-side session validation (token revocation & suspended account blocking)
registerSessionValidator(async (payload) => {
  const repo = await getRepo();
  if (payload.role === 'admin') {
    const cred = repo ? await repo.getAdminCredential() : readLocalDb().adminCredential;
    const currentVer = cred?.tokenVersion || 1;
    if (typeof payload.ver === 'number' && payload.ver !== currentVer) {
      return false;
    }
    return true;
  }
  if (repo && (payload.role === 'creator' || payload.role === 'artist')) {
    return repo.getAuthUserStatus(payload.role, payload.sub);
  }
  const db = await readDb();
  if (payload.role === 'creator') {
    const acc = db.creator_accounts.find((c) => c.id === payload.sub);
    return Boolean(acc && (acc.accountStatus || 'active') !== 'suspended');
  }
  if (payload.role === 'artist') {
    const acc = db.artist_accounts.find((a) => a.id === payload.sub);
    return Boolean(acc && (acc.accountStatus || 'active') !== 'suspended');
  }
  return false;
});

async function readCommunityDb(): Promise<DatabaseSchema> {
  const repo = await getRepo();
  if (repo) {
    return repo.readCommunityTables();
  }
  return readLocalDb();
}

export async function logSecurityEvent(entry: Omit<SecurityAuditLogRecord, 'id' | 'createdAt'>): Promise<void> {
  try {
    const repo = await getRepo();
    if (repo) {
      await repo.insertSecurityLog(entry);
      return;
    }
    await enqueueMutation(async () => {
      const db = readLocalDb();
      db.security_audit_logs.unshift({
        id: crypto.randomUUID(),
        ...entry,
        createdAt: new Date().toISOString(),
      });
      if (db.security_audit_logs.length > 300) {
        db.security_audit_logs = db.security_audit_logs.slice(0, 300);
      }
      writeLocalDb(db);
    });
  } catch {
    // Audit logging must never crash primary request handling
  }
}

export function computeLiveViews(item: {
  status: ReviewStatus;
  baseViews: number;
  liveRatePerSec: number;
  approvedAt?: string;
}): number {
  if (item.status !== 'approved' || !item.approvedAt) {
    return 0;
  }
  const elapsedSec = Math.max(0, (Date.now() - Date.parse(item.approvedAt)) / 1000);
  return Math.max(0, Math.floor(item.baseViews + elapsedSec * item.liveRatePerSec));
}

export function computePostEarningsUsd(post: CreatorPostRecord): number {
  if (post.status !== 'approved') return 0;
  const views = computeLiveViews(post);
  const fromViews = (views / 1000) * post.earningPer1kViewsUsd;
  return Number((post.bonusEarningsUsd + fromViews).toFixed(2));
}

export function getNext26thPayoutInfo(): {
  nextPayoutDateIso: string;
  nextPayoutLabel: string;
  daysUntilPayout: number;
} {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth();
  const day = now.getUTCDate();

  let target = new Date(Date.UTC(year, month, 26));
  if (day > 26) {
    target = new Date(Date.UTC(year, month + 1, 26));
  }
  const msDiff = target.getTime() - Date.UTC(year, month, day);
  const daysUntilPayout = Math.max(0, Math.ceil(msDiff / (1000 * 60 * 60 * 24)));
  const nextPayoutLabel = target.toLocaleDateString('en-US', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
  return {
    nextPayoutDateIso: target.toISOString().slice(0, 10),
    nextPayoutLabel,
    daysUntilPayout,
  };
}

// ---------- MEDIA ASSETS & PERSISTENT STORAGE ----------

export async function saveUploadedMedia(params: {
  buffer: Buffer;
  declaredMime?: string;
  hint: string;
  originalFilename?: string;
  altText?: string;
  uploadedBy?: string;
  allowedKind?: MediaKind;
}): Promise<{ asset: MediaAssetRecord; storageProvider: 'supabase' | 'local_fallback' }> {
  const stored = await storePersistentMediaBuffer({
    buffer: params.buffer,
    declaredMime: params.declaredMime,
    hint: params.hint,
    originalFilename: params.originalFilename,
    allowedKind: params.allowedKind,
  });

  try {
    const repo = await getRepo();
    if (repo) {
      const asset = await repo.insertMediaAsset({
        bucket: stored.bucket,
        storagePath: stored.storagePath,
        publicUrl: stored.publicUrl,
        mediaType: stored.mediaType,
        mimeType: stored.mimeType,
        sizeBytes: stored.sizeBytes,
        originalFilename: params.originalFilename,
        altText: params.altText,
        uploadedBy: params.uploadedBy || 'admin',
      });
      return { asset, storageProvider: stored.storageProvider };
    }

    const asset = await enqueueMutation(async () => {
      const db = readLocalDb();
      const created: MediaAssetRecord = {
        id: crypto.randomUUID(),
        bucket: stored.bucket,
        storagePath: stored.storagePath,
        publicUrl: stored.publicUrl,
        mediaType: stored.mediaType,
        mimeType: stored.mimeType,
        sizeBytes: stored.sizeBytes,
        originalFilename: params.originalFilename,
        altText: params.altText,
        uploadedBy: params.uploadedBy || 'admin',
        createdAt: new Date().toISOString(),
      };
      db.media_assets.unshift(created);
      writeLocalDb(db);
      return created;
    });

    return { asset, storageProvider: stored.storageProvider };
  } catch (err) {
    // Roll back storage upload if DB metadata insert failed
    await deletePersistentMediaObject(stored.bucket, stored.storagePath).catch(() => undefined);
    throw err;
  }
}

export async function savePhotoUpload(
  base64DataUrl: string | undefined,
  creatorSlugHint: string,
): Promise<{ assetId?: string; publicUrl?: string; filename?: string }> {
  if (!base64DataUrl || typeof base64DataUrl !== 'string') return {};
  const { buffer, spec } = parseDataUrlToBuffer(base64DataUrl, 'image');
  const { asset } = await saveUploadedMedia({
    buffer,
    declaredMime: spec.mimeType,
    hint: creatorSlugHint,
    uploadedBy: 'creator-registration',
    allowedKind: 'image',
  });
  return {
    assetId: asset.id,
    publicUrl: asset.publicUrl,
    filename: path.basename(asset.storagePath),
  };
}

function findMediaReferences(db: DatabaseSchema, asset: MediaAssetRecord): string[] {
  const refs: string[] = [];
  const matchesUrl = (url?: string) => Boolean(url && url === asset.publicUrl);

  if (matchesUrl(db.siteConfig.heroImageUrl)) refs.push('Site Hero Banner');
  if (matchesUrl(db.siteConfig.officialShowcaseImageUrl)) refs.push('Official Brand Showcase');
  if (matchesUrl(db.siteConfig.sponsorshipHeroImageUrl)) refs.push('Sponsorship Hero');

  for (const [pageKey, pageCfg] of Object.entries(db.siteConfig.pages || {})) {
    if (matchesUrl((pageCfg as { imageUrl?: string })?.imageUrl)) {
      refs.push(`Page Header (${pageKey})`);
    }
  }
  for (const b of db.homepage_banners) {
    if (b.mediaAssetId === asset.id || b.videoAssetId === asset.id || matchesUrl(b.imageUrl) || matchesUrl(b.videoUrl)) {
      refs.push(`Banner: ${b.title}`);
    }
  }
  for (const p of db.section_posts) {
    if (
      p.featuredImageId === asset.id ||
      p.videoAssetId === asset.id ||
      matchesUrl(p.imageUrl) ||
      matchesUrl(p.videoUrl)
    ) {
      refs.push(`Post: ${p.title}`);
    }
  }
  for (const fc of db.featured_creators) {
    if (fc.mediaAssetId === asset.id || matchesUrl(fc.imageUrl)) {
      refs.push(`Featured Creator: ${fc.name}`);
    }
  }
  for (const c of db.creator_accounts) {
    if (c.photoAssetId === asset.id || matchesUrl(c.photoUrl)) {
      refs.push(`Creator Profile: ${c.stageName}`);
    }
  }
  return refs;
}

export async function listMediaAssets() {
  const db = await readDb();
  return db.media_assets
    .slice()
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .map((asset) => ({
      ...asset,
      usedIn: findMediaReferences(db, asset),
    }));
}

export async function updateMediaAssetMeta(
  assetId: string,
  updates: { originalFilename?: string; altText?: string },
): Promise<MediaAssetRecord | null> {
  const repo = await getRepo();
  if (repo) {
    return repo.updateMediaAsset(assetId, updates);
  }
  return enqueueMutation(async () => {
    const local = readLocalDb();
    const asset = local.media_assets.find((m) => m.id === assetId);
    if (!asset) return null;
    if (updates.originalFilename !== undefined) {
      asset.originalFilename = updates.originalFilename || undefined;
    }
    if (updates.altText !== undefined) {
      asset.altText = updates.altText || undefined;
    }
    writeLocalDb(local);
    return asset;
  });
}

export async function deleteMediaAssetSafe(assetId: string, force = false): Promise<boolean> {
  const db = await readDb();
  const asset = db.media_assets.find((m) => m.id === assetId);
  if (!asset) return false;

  const usedIn = findMediaReferences(db, asset);
  if (usedIn.length > 0 && !force) {
    throw new Error(
      `Cannot delete media while still referenced by: ${usedIn.slice(0, 4).join(', ')}. Replace or detach it first.`,
    );
  }

  const repo = await getRepo();
  if (repo) {
    await repo.deleteMediaAsset(asset.id);
    await deletePersistentMediaObject(asset.bucket, asset.storagePath);
    return true;
  }

  await enqueueMutation(async () => {
    const local = readLocalDb();
    local.media_assets = local.media_assets.filter((m) => m.id !== asset.id);
    writeLocalDb(local);
  });
  await deletePersistentMediaObject(asset.bucket, asset.storagePath);
  return true;
}

// ---------- ADMIN AUTH ----------

export async function getAdminSetupStatus(): Promise<{
  configured: boolean;
  usesEnvSecret: boolean;
  tokenVersion: number;
}> {
  const repo = await getRepo();
  const cred = repo ? await repo.getAdminCredential() : readLocalDb().adminCredential;
  if (cred) {
    return { configured: true, usesEnvSecret: false, tokenVersion: cred.tokenVersion || 1 };
  }
  const envPass = (process.env.ADMIN_PASSCODE || '').trim();
  if (envPass.length > 0) {
    return { configured: true, usesEnvSecret: true, tokenVersion: 1 };
  }
  return { configured: false, usesEnvSecret: false, tokenVersion: 1 };
}

export async function claimFirstRunAdminPasscode(passcode: string): Promise<AdminCredentialRecord> {
  const repo = await getRepo();
  const existingCred = repo ? await repo.getAdminCredential() : readLocalDb().adminCredential;
  const envPass = (process.env.ADMIN_PASSCODE || '').trim();
  if (existingCred || envPass.length > 0) {
    throw new Error('Admin password is already configured. Please sign in.');
  }
  const { hash, salt } = hashPassword(passcode);
  const cred: AdminCredentialRecord = {
    hash,
    salt,
    tokenVersion: 1,
    claimedAt: new Date().toISOString(),
  };

  if (repo) {
    await repo.saveAdminCredential(cred);
    return cred;
  }

  return enqueueMutation(async () => {
    const db = readLocalDb();
    if (db.adminCredential) {
      throw new Error('Admin password is already configured. Please sign in.');
    }
    db.adminCredential = cred;
    writeLocalDb(db);
    return cred;
  });
}

export async function verifyAdminPasscode(passcode: string): Promise<{ valid: boolean; tokenVersion: number }> {
  const repo = await getRepo();
  const cred = repo ? await repo.getAdminCredential() : readLocalDb().adminCredential;
  if (cred) {
    return {
      valid: verifyPassword(passcode, cred.hash, cred.salt),
      tokenVersion: cred.tokenVersion || 1,
    };
  }
  const envPass = (process.env.ADMIN_PASSCODE || '').trim();
  if (envPass.length > 0) {
    return {
      valid: timingSafeCompareStrings(passcode, envPass),
      tokenVersion: 1,
    };
  }
  return { valid: false, tokenVersion: 1 };
}

export async function changeAdminPasscode(
  currentPassword: string,
  newPassword: string,
): Promise<AdminCredentialRecord> {
  const check = await verifyAdminPasscode(currentPassword);
  if (!check.valid) {
    throw new Error('Current admin password is incorrect.');
  }
  if (newPassword.trim().length < 8) {
    throw new Error('New admin password must be at least 8 characters.');
  }
  const { hash, salt } = hashPassword(newPassword.trim());
  const nextCred: AdminCredentialRecord = {
    hash,
    salt,
    tokenVersion: (check.tokenVersion || 1) + 1,
    claimedAt: new Date().toISOString(),
  };

  const repo = await getRepo();
  if (repo) {
    await repo.saveAdminCredential(nextCred);
    return nextCred;
  }

  return enqueueMutation(async () => {
    const db = readLocalDb();
    db.adminCredential = nextCred;
    writeLocalDb(db);
    return nextCred;
  });
}

// ---------- CREATOR ACCOUNTS & POSTS ----------

export function sanitizeCreatorProfile(c: CreatorAccountRecord) {
  const resolvedPhotoUrl = c.photoUrl
    ? c.photoUrl
    : c.photoFilename
      ? `/api/uploads/${c.photoFilename}`
      : undefined;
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
    photoUrl: resolvedPhotoUrl,
    paidOutUsd: c.paidOutUsd,
    manualAdjustmentUsd: Number((c.manualAdjustmentUsd || 0).toFixed(2)),
    accountStatus: c.accountStatus || 'active',
    adminDashboardNote: c.adminDashboardNote,
    createdAt: c.createdAt,
  };
}

function computeCreatorBalances(
  account: CreatorAccountRecord,
  posts: CreatorPostRecord[],
  withdrawals: WithdrawalRequestRecord[],
  platformFeePercent = 35,
) {
  const postEarningsUsd = posts.reduce((acc, p) => acc + computePostEarningsUsd(p), 0);
  const manualAdjustmentUsd = Number((account.manualAdjustmentUsd || 0).toFixed(2));
  const grossBeforeFeeUsd = Number(Math.max(0, postEarningsUsd + manualAdjustmentUsd).toFixed(2));
  const safeFeePercent = Math.max(0, Math.min(95, Number(platformFeePercent || 0)));
  const platformFeeUsd = Number((grossBeforeFeeUsd * (safeFeePercent / 100)).toFixed(2));
  const grossEarningsUsd = Number(Math.max(0, grossBeforeFeeUsd - platformFeeUsd).toFixed(2));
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
    grossBeforeFeeUsd,
    platformFeePercent: safeFeePercent,
    platformFeeUsd,
    manualAdjustmentUsd,
    grossEarningsUsd,
    pendingBalanceUsd,
    pendingWithdrawalsUsd,
    availableToWithdrawUsd,
  };
}

export async function registerCreatorAccount(input: {
  email: string;
  password: string;
  fullName: string;
  stageName: string;
  country: string;
  city: string;
  whatsapp: string;
  bio: string;
  platforms: string[];
  profileLinks: string;
  categories: string[];
  languages: string;
  payoutMethod: string;
  payoutDetails: string;
  ageConfirmed: boolean;
  isMinorWithGuardianConsent: boolean;
  guardianName?: string;
  guardianContact?: string;
  photoDataUrl?: string;
  referralCode?: string;
}) {
  const db = await readDb();
  const normalizedEmail = input.email.toLowerCase();
  if (db.creator_accounts.some((c) => c.email.toLowerCase() === normalizedEmail)) {
    throw new Error('An account with this email already exists. Please sign in.');
  }
  const { hash, salt } = hashPassword(input.password);
  const uploadedPhoto = await savePhotoUpload(input.photoDataUrl, input.stageName || input.fullName);

  const repo = await getRepo();
  const baseRecord: Omit<CreatorAccountRecord, 'id' | 'createdAt'> = {
    referenceId: makeRef('CRT'),
    email: normalizedEmail,
    passwordHash: hash,
    passwordSalt: salt,
    fullName: input.fullName,
    stageName: input.stageName,
    country: input.country,
    city: input.city,
    whatsapp: input.whatsapp,
    bio: input.bio,
    platforms: input.platforms,
    profileLinks: input.profileLinks,
    categories: input.categories,
    languages: input.languages,
    payoutMethod: input.payoutMethod,
    payoutDetails: input.payoutDetails,
    ageConfirmed: input.ageConfirmed,
    isMinorWithGuardianConsent: input.isMinorWithGuardianConsent,
    guardianName: input.guardianName,
    guardianContact: input.guardianContact,
    photoAssetId: uploadedPhoto.assetId,
    photoUrl: uploadedPhoto.publicUrl,
    photoFilename: uploadedPhoto.filename,
    paidOutUsd: 0,
    manualAdjustmentUsd: 0,
    accountStatus: 'active',
  };

  let created: CreatorAccountRecord;
  if (repo) {
    created = await repo.insertCreatorAccount(baseRecord);
  } else {
    created = await enqueueMutation(async () => {
      const local = readLocalDb();
      if (local.creator_accounts.some((c) => c.email.toLowerCase() === normalizedEmail)) {
        throw new Error('An account with this email already exists. Please sign in.');
      }
      const row: CreatorAccountRecord = {
        id: crypto.randomUUID(),
        ...baseRecord,
        createdAt: new Date().toISOString(),
      };
      local.creator_accounts.push(row);
      writeLocalDb(local);
      return row;
    });
  }

  const community = await getCommunityState();
  const handle = normalizeHandle('', created.stageName || created.fullName, created.referenceId);
  community.profilesMeta[created.id] = {
    ...(community.profilesMeta[created.id] || {}),
    handle,
    bio: created.bio || '',
    photoUrl: created.photoUrl,
    photoAssetId: created.photoAssetId,
    slideVerificationStatus: 'pending',
    isVerified: false,
  };
  await saveCommunityState(community);

  if (input.referralCode) {
    const referrer = findReferrerByCode(db, input.referralCode);
    if (referrer && referrer.id !== created.id && referrer.email.toLowerCase() !== normalizedEmail) {
      const aff = await getAffiliationState();
      if (!aff.referrals.some((r) => r.referredUserId === created.id)) {
        aff.referrals.push({
          id: crypto.randomUUID(),
          referrerId: referrer.id,
          referrerRole: referrer.role,
          referredUserId: created.id,
          referredRole: 'creator',
          referredName: created.stageName || created.fullName,
          referredEmail: created.email,
          referralCode: referrer.referenceId,
          createdAt: new Date().toISOString(),
        });
        await saveAffiliationState(aff);
      }
    }
  }

  return enrichCreatorProfile(
    { ...created, photoUrl: sanitizeCreatorProfile(created).photoUrl },
    community,
  );
}

export async function authenticateCreator(email: string, password: string) {
  const db = await readDb();
  const account = db.creator_accounts.find(
    (c) => c.email.toLowerCase() === email.toLowerCase(),
  );
  if (!account || !verifyPassword(password, account.passwordHash, account.passwordSalt)) {
    return null;
  }
  if ((account.accountStatus || 'active') === 'suspended') {
    throw new Error('This creator account is currently suspended. Contact VYBZ NETWORK Admin.');
  }
  const [community, packagesState] = await Promise.all([
    getCommunityState(),
    getPackagesState(),
  ]);
  return enrichCreatorProfile(
    { ...account, photoUrl: sanitizeCreatorProfile(account).photoUrl },
    community,
    packagesState,
  );
}

export async function updateCreatorProfile(
  creatorId: string,
  updates: {
    fullName?: string;
    stageName?: string;
    country?: string;
    city?: string;
    whatsapp?: string;
    bio?: string;
    handle?: string;
    languages?: string;
    profileLinks?: string;
    payoutMethod?: string;
    payoutDetails?: string;
    chatAccessMode?: ChatAccessMode;
    chatFeeUsd?: number;
    chatPayoutMethod?: string;
    chatPayoutDetails?: string;
    photoDataUrl?: string;
  },
) {
  const uploadedPhoto = updates.photoDataUrl
    ? await savePhotoUpload(updates.photoDataUrl, updates.stageName || `creator-${creatorId.slice(0, 6)}`)
    : {};

  const repo = await getRepo();
  let updatedRecord: CreatorAccountRecord | null = null;
  if (repo) {
    const patch: Record<string, unknown> = {};
    if (updates.fullName) patch.full_name = updates.fullName;
    if (updates.stageName) patch.stage_name = updates.stageName;
    if (updates.country) patch.country = updates.country;
    if (updates.city) patch.city = updates.city;
    if (updates.whatsapp !== undefined) patch.whatsapp = updates.whatsapp;
    if (updates.bio !== undefined) patch.bio = updates.bio;
    if (updates.languages !== undefined) patch.languages = updates.languages;
    if (updates.profileLinks !== undefined) patch.profile_links = updates.profileLinks;
    if (updates.payoutMethod !== undefined) patch.payout_method = updates.payoutMethod;
    if (updates.payoutDetails !== undefined) patch.payout_details = updates.payoutDetails;
    if (uploadedPhoto.publicUrl) {
      patch.photo_url = uploadedPhoto.publicUrl;
      patch.photo_asset_id = uploadedPhoto.assetId || null;
    }
    updatedRecord = await repo.updateCreatorAccount(creatorId, patch);
  } else {
    updatedRecord = await enqueueMutation(async () => {
      const db = readLocalDb();
      const account = db.creator_accounts.find((c) => c.id === creatorId);
      if (!account) return null;
      if (updates.fullName) account.fullName = updates.fullName;
      if (updates.stageName) account.stageName = updates.stageName;
      if (updates.country) account.country = updates.country;
      if (updates.city) account.city = updates.city;
      if (updates.whatsapp !== undefined) account.whatsapp = updates.whatsapp;
      if (updates.bio !== undefined) account.bio = updates.bio;
      if (updates.languages !== undefined) account.languages = updates.languages;
      if (updates.profileLinks !== undefined) account.profileLinks = updates.profileLinks;
      if (updates.payoutMethod !== undefined) account.payoutMethod = updates.payoutMethod;
      if (updates.payoutDetails !== undefined) account.payoutDetails = updates.payoutDetails;
      if (uploadedPhoto.publicUrl) {
        account.photoUrl = uploadedPhoto.publicUrl;
        account.photoAssetId = uploadedPhoto.assetId;
        account.photoFilename = uploadedPhoto.filename;
      }
      writeLocalDb(db);
      return account;
    });
  }

  if (!updatedRecord) return null;

  const community = await getCommunityState();
  const prevMeta = community.profilesMeta[creatorId] || {};
  const nextFee =
    updates.chatFeeUsd !== undefined && Number.isFinite(updates.chatFeeUsd)
      ? Math.max(0, Math.min(5000, Number(updates.chatFeeUsd.toFixed(2))))
      : prevMeta.chatFeeUsd || 0;
  const nextMode: ChatAccessMode =
    updates.chatAccessMode !== undefined
      ? updates.chatAccessMode === 'paid' && nextFee > 0
        ? 'paid'
        : 'free'
      : prevMeta.chatAccessMode === 'paid' && nextFee > 0
        ? 'paid'
        : 'free';

  community.profilesMeta[creatorId] = {
    ...prevMeta,
    handle:
      updates.handle !== undefined
        ? normalizeHandle(updates.handle, updatedRecord.stageName, updatedRecord.referenceId)
        : prevMeta.handle || normalizeHandle('', updatedRecord.stageName, updatedRecord.referenceId),
    bio: updates.bio !== undefined ? updates.bio : prevMeta.bio ?? updatedRecord.bio,
    photoUrl: uploadedPhoto.publicUrl || prevMeta.photoUrl || updatedRecord.photoUrl,
    photoAssetId: uploadedPhoto.assetId || prevMeta.photoAssetId || updatedRecord.photoAssetId,
    chatAccessMode: nextMode,
    chatFeeUsd: nextMode === 'paid' ? nextFee : 0,
    chatPayoutMethod:
      updates.chatPayoutMethod !== undefined ? updates.chatPayoutMethod : prevMeta.chatPayoutMethod,
    chatPayoutDetails:
      updates.chatPayoutDetails !== undefined ? updates.chatPayoutDetails : prevMeta.chatPayoutDetails,
  };
  await saveCommunityState(community);

  return enrichCreatorProfile(
    { ...updatedRecord, photoUrl: sanitizeCreatorProfile(updatedRecord).photoUrl },
    community,
    await getPackagesState(),
  );
}

export async function createCreatorPost(input: {
  creatorId: string;
  title: string;
  platform: string;
  contentUrl: string;
  songOrCampaign: string;
  notes: string;
  campaignId?: string;
  soundTitle?: string;
}) {
  const [db, community, packagesState, soundHub] = await Promise.all([
    readDb(),
    getCommunityState(),
    getPackagesState(),
    getSoundHubState(),
  ]);
  const account = db.creator_accounts.find((c) => c.id === input.creatorId);
  if (!account) {
    throw new Error('Creator account not found.');
  }

  const pkg = resolveUserPackageSummary(packagesState, community, account.id);
  if (!pkg.hasSelectedPackage) {
    const err = new Error(
      'Please choose one of the 4 Creator Packages (Free with 35% fee or a Paid Package for 100% earnings) before submitting your content link.',
    ) as Error & { statusCode?: number; requiresPackage?: boolean };
    err.statusCode = 402;
    err.requiresPackage = true;
    throw err;
  }

  let linkedCampaignId = input.campaignId?.trim() || undefined;
  let linkedSoundTitle = input.soundTitle?.trim() || undefined;
  let songOrCampaign = input.songOrCampaign;
  if (linkedCampaignId) {
    const matched = soundHub.campaigns.find((c) => c.id === linkedCampaignId);
    if (matched) {
      linkedSoundTitle = linkedSoundTitle || matched.soundTitle;
      if (!songOrCampaign) songOrCampaign = matched.title;
    } else {
      linkedCampaignId = undefined;
    }
  }

  const basePost: Omit<CreatorPostRecord, 'id' | 'createdAt'> = {
    referenceId: makeRef('PST'),
    creatorId: account.id,
    creatorStageName: account.stageName,
    title: input.title,
    platform: input.platform,
    contentUrl: input.contentUrl,
    songOrCampaign,
    notes: input.notes,
    status: 'pending_review',
    baseViews: 0,
    liveRatePerSec: 0,
    earningPer1kViewsUsd: 1.5,
    bonusEarningsUsd: 0,
  };

  let createdPost: CreatorPostRecord;
  const repo = await getRepo();
  if (repo) {
    createdPost = await repo.insertCreatorPost(basePost);
  } else {
    createdPost = await enqueueMutation(async () => {
      const local = readLocalDb();
      const post: CreatorPostRecord = {
        id: crypto.randomUUID(),
        ...basePost,
        createdAt: new Date().toISOString(),
      };
      local.creator_posts.push(post);
      writeLocalDb(local);
      return post;
    });
  }

  if (linkedCampaignId || linkedSoundTitle) {
    soundHub.postMeta[createdPost.id] = {
      ...(soundHub.postMeta[createdPost.id] || {}),
      campaignId: linkedCampaignId,
      soundTitle: linkedSoundTitle,
    };
    await saveSoundHubState(soundHub);
  }

  return {
    ...enrichCreatorPostWithSoundMeta(createdPost, soundHub),
    liveViews: 0,
    earningsUsd: 0,
  };
}

export async function getCreatorDashboardData(creatorId: string) {
  const repo = await getRepo();
  const [db, community, packagesState, soundHub] = await Promise.all([
    repo ? repo.readCreatorDashboardTables() : Promise.resolve(readLocalDb()),
    getCommunityState(),
    getPackagesState(),
    getSoundHubState(),
  ]);
  const account = db.creator_accounts.find((c) => c.id === creatorId);
  if (!account) return null;

  const pkg = resolveUserPackageSummary(packagesState, community, account.id);
  const rawPosts = db.creator_posts
    .filter((p) => p.creatorId === creatorId)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

  const posts = rawPosts.map((p) => ({
    ...enrichCreatorPostWithSoundMeta(p, soundHub),
    liveViews: computeLiveViews(p),
    earningsUsd: computePostEarningsUsd(p),
  }));

  const totalLiveViews = posts.reduce((acc, p) => acc + p.liveViews, 0);
  const balances = computeCreatorBalances(
    account,
    rawPosts,
    db.withdrawal_requests,
    pkg.platformFeePercent,
  );
  const payouts = db.payouts
    .filter((pay) => pay.creatorId === creatorId)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const withdrawals = db.withdrawal_requests
    .filter((w) => w.creatorId === creatorId)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

  return {
    profile: enrichCreatorProfile(
      { ...account, photoUrl: sanitizeCreatorProfile(account).photoUrl },
      community,
      packagesState,
    ),
    posts,
    stats: {
      totalPosts: posts.length,
      approvedPosts: posts.filter((p) => p.status === 'approved').length,
      pendingPosts: posts.filter((p) => p.status === 'pending_review').length,
      totalLiveViews,
      grossBeforeFeeUsd: balances.grossBeforeFeeUsd,
      platformFeePercent: balances.platformFeePercent,
      platformFeeUsd: balances.platformFeeUsd,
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
  };
}

export async function createCreatorWithdrawalRequest(input: {
  creatorId: string;
  amountUsd: number;
  method: WithdrawalMethod;
  paymentDetails: WithdrawalPaymentDetails;
  creatorNote?: string;
}): Promise<WithdrawalRequestRecord> {
  const [db, community, packagesState] = await Promise.all([
    readDb(),
    getCommunityState(),
    getPackagesState(),
  ]);
  const account = db.creator_accounts.find((c) => c.id === input.creatorId);
  if (!account) {
    throw new Error('Creator account not found.');
  }
  if (account.accountStatus === 'suspended') {
    throw new Error('This creator account is currently paused. Contact VYBZ Admin for assistance.');
  }
  const pkg = resolveUserPackageSummary(packagesState, community, account.id);
  const creatorPosts = db.creator_posts.filter((p) => p.creatorId === account.id);
  const balances = computeCreatorBalances(
    account,
    creatorPosts,
    db.withdrawal_requests,
    pkg.platformFeePercent,
  );
  const roundedAmount = Number(input.amountUsd.toFixed(2));
  if (!Number.isFinite(roundedAmount) || roundedAmount <= 0) {
    throw new Error('Enter a withdrawal amount greater than $0.00.');
  }
  if (roundedAmount > balances.availableToWithdrawUsd) {
    throw new Error(
      `Requested amount ($${roundedAmount.toFixed(2)}) exceeds your available balance ($${balances.availableToWithdrawUsd.toFixed(2)}).`,
    );
  }
  const schedule = getNext26thPayoutInfo();
  const base: Omit<WithdrawalRequestRecord, 'id' | 'createdAt'> = {
    referenceId: makeRef('WDR'),
    creatorId: account.id,
    creatorStageName: account.stageName,
    creatorEmail: account.email,
    amountUsd: roundedAmount,
    method: input.method,
    paymentDetails: input.paymentDetails,
    creatorNote: input.creatorNote || undefined,
    status: 'pending',
    payoutCycleLabel: schedule.nextPayoutLabel,
    payoutRecorded: false,
  };

  const repo = await getRepo();
  if (repo) {
    return repo.insertWithdrawalRequest(base);
  }

  return enqueueMutation(async () => {
    const local = readLocalDb();
    const withdrawal: WithdrawalRequestRecord = {
      id: crypto.randomUUID(),
      ...base,
      createdAt: new Date().toISOString(),
    };
    local.withdrawal_requests.push(withdrawal);
    writeLocalDb(local);
    return withdrawal;
  });
}

// ---------- ARTIST ACCOUNTS & CONTENT SUBMISSIONS ----------

export function sanitizeArtistProfile(a: ArtistAccountRecord) {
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

export async function registerArtistAccount(input: {
  email: string;
  password: string;
  artistName: string;
  stageName: string;
  country: string;
  phoneOrWhatsapp: string;
  socialLinks: string;
  photoDataUrl?: string;
  referralCode?: string;
}) {
  const db = await readDb();
  const normalizedEmail = input.email.toLowerCase();
  if (db.artist_accounts.some((a) => a.email.toLowerCase() === normalizedEmail)) {
    throw new Error('An artist account with this email already exists. Please sign in.');
  }
  const { hash, salt } = hashPassword(input.password);
  const uploadedPhoto = await savePhotoUpload(input.photoDataUrl, input.stageName || input.artistName);
  const base: Omit<ArtistAccountRecord, 'id' | 'createdAt'> = {
    referenceId: makeRef('ART'),
    email: normalizedEmail,
    passwordHash: hash,
    passwordSalt: salt,
    artistName: input.artistName,
    stageName: input.stageName,
    country: input.country,
    phoneOrWhatsapp: input.phoneOrWhatsapp,
    socialLinks: input.socialLinks,
    accountStatus: 'active',
  };

  const repo = await getRepo();
  let created: ArtistAccountRecord;
  if (repo) {
    created = await repo.insertArtistAccount(base);
  } else {
    created = await enqueueMutation(async () => {
      const local = readLocalDb();
      if (local.artist_accounts.some((a) => a.email.toLowerCase() === normalizedEmail)) {
        throw new Error('An artist account with this email already exists. Please sign in.');
      }
      const record: ArtistAccountRecord = {
        id: crypto.randomUUID(),
        ...base,
        createdAt: new Date().toISOString(),
      };
      local.artist_accounts.push(record);
      writeLocalDb(local);
      return record;
    });
  }

  const community = await getCommunityState();
  const handle = normalizeHandle('', created.stageName || created.artistName, created.referenceId);
  community.profilesMeta[created.id] = {
    ...(community.profilesMeta[created.id] || {}),
    handle,
    bio: '',
    photoUrl: uploadedPhoto.publicUrl,
    photoAssetId: uploadedPhoto.assetId,
  };
  await saveCommunityState(community);

  if (input.referralCode) {
    const referrer = findReferrerByCode(db, input.referralCode);
    if (referrer && referrer.id !== created.id && referrer.email.toLowerCase() !== normalizedEmail) {
      const aff = await getAffiliationState();
      if (!aff.referrals.some((r) => r.referredUserId === created.id)) {
        aff.referrals.push({
          id: crypto.randomUUID(),
          referrerId: referrer.id,
          referrerRole: referrer.role,
          referredUserId: created.id,
          referredRole: 'artist',
          referredName: created.stageName || created.artistName,
          referredEmail: created.email,
          referralCode: referrer.referenceId,
          createdAt: new Date().toISOString(),
        });
        await saveAffiliationState(aff);
      }
    }
  }

  return enrichArtistProfile(created, community);
}

export async function authenticateArtist(email: string, password: string) {
  const db = await readDb();
  const account = db.artist_accounts.find(
    (a) => a.email.toLowerCase() === email.toLowerCase(),
  );
  if (!account || !verifyPassword(password, account.passwordHash, account.passwordSalt)) {
    return null;
  }
  if ((account.accountStatus || 'active') === 'suspended') {
    throw new Error('This artist account is currently suspended. Contact VYBZ NETWORK Admin.');
  }
  const [community, packagesState] = await Promise.all([
    getCommunityState(),
    getPackagesState(),
  ]);
  return enrichArtistProfile(account, community, packagesState);
}

export async function updateArtistProfile(
  artistId: string,
  updates: {
    artistName?: string;
    stageName?: string;
    country?: string;
    phoneOrWhatsapp?: string;
    socialLinks?: string;
    bio?: string;
    handle?: string;
    chatAccessMode?: ChatAccessMode;
    chatFeeUsd?: number;
    chatPayoutMethod?: string;
    chatPayoutDetails?: string;
    photoDataUrl?: string;
  },
) {
  const uploadedPhoto = updates.photoDataUrl
    ? await savePhotoUpload(updates.photoDataUrl, updates.stageName || `artist-${artistId.slice(0, 6)}`)
    : {};

  const repo = await getRepo();
  let updatedRecord: ArtistAccountRecord | null = null;
  if (repo) {
    const patch: Record<string, unknown> = {};
    if (updates.artistName) patch.artist_name = updates.artistName;
    if (updates.stageName) patch.stage_name = updates.stageName;
    if (updates.country) patch.country = updates.country;
    if (updates.phoneOrWhatsapp !== undefined) patch.phone_or_whatsapp = updates.phoneOrWhatsapp;
    if (updates.socialLinks !== undefined) patch.social_links = updates.socialLinks;
    updatedRecord = await repo.updateArtistAccount(artistId, patch);
  } else {
    updatedRecord = await enqueueMutation(async () => {
      const db = readLocalDb();
      const artist = db.artist_accounts.find((a) => a.id === artistId);
      if (!artist) return null;
      if (updates.artistName) artist.artistName = updates.artistName;
      if (updates.stageName) artist.stageName = updates.stageName;
      if (updates.country) artist.country = updates.country;
      if (updates.phoneOrWhatsapp !== undefined) artist.phoneOrWhatsapp = updates.phoneOrWhatsapp;
      if (updates.socialLinks !== undefined) artist.socialLinks = updates.socialLinks;
      writeLocalDb(db);
      return artist;
    });
  }

  if (!updatedRecord) return null;

  const community = await getCommunityState();
  const prevMeta = community.profilesMeta[artistId] || {};
  const nextFee =
    updates.chatFeeUsd !== undefined && Number.isFinite(updates.chatFeeUsd)
      ? Math.max(0, Math.min(5000, Number(updates.chatFeeUsd.toFixed(2))))
      : prevMeta.chatFeeUsd || 0;
  const nextMode: ChatAccessMode =
    updates.chatAccessMode !== undefined
      ? updates.chatAccessMode === 'paid' && nextFee > 0
        ? 'paid'
        : 'free'
      : prevMeta.chatAccessMode === 'paid' && nextFee > 0
        ? 'paid'
        : 'free';

  community.profilesMeta[artistId] = {
    ...prevMeta,
    handle:
      updates.handle !== undefined
        ? normalizeHandle(updates.handle, updatedRecord.stageName, updatedRecord.referenceId)
        : prevMeta.handle || normalizeHandle('', updatedRecord.stageName, updatedRecord.referenceId),
    bio: updates.bio !== undefined ? updates.bio : prevMeta.bio || '',
    photoUrl: uploadedPhoto.publicUrl || prevMeta.photoUrl,
    photoAssetId: uploadedPhoto.assetId || prevMeta.photoAssetId,
    chatAccessMode: nextMode,
    chatFeeUsd: nextMode === 'paid' ? nextFee : 0,
    chatPayoutMethod:
      updates.chatPayoutMethod !== undefined ? updates.chatPayoutMethod : prevMeta.chatPayoutMethod,
    chatPayoutDetails:
      updates.chatPayoutDetails !== undefined ? updates.chatPayoutDetails : prevMeta.chatPayoutDetails,
  };
  await saveCommunityState(community);

  return enrichArtistProfile(updatedRecord, community, await getPackagesState());
}

export async function createArtistSubmission(input: {
  artistId: string;
  songTitle: string;
  contentLink: string;
  platform: string;
  objective: string;
  notes: string;
}) {
  const [db, community, packagesState] = await Promise.all([
    readCommunityDb(),
    getCommunityState(),
    getPackagesState(),
  ]);
  const artist = db.artist_accounts.find((a) => a.id === input.artistId);
  if (!artist) {
    throw new Error('Artist account not found.');
  }

  const pkg = resolveUserPackageSummary(packagesState, community, artist.id);
  if (!pkg.hasSelectedPackage) {
    const err = new Error(
      'Please choose one of the 4 Access Packages (Free with 35% fee or a Paid Package for 100% value & open chat) before submitting your music link.',
    ) as Error & { statusCode?: number; requiresPackage?: boolean };
    err.statusCode = 402;
    err.requiresPackage = true;
    throw err;
  }

  const base: Omit<ArtistSubmissionRecord, 'id' | 'createdAt'> = {
    referenceId: makeRef('LNK'),
    artistId: artist.id,
    artistStageName: artist.stageName,
    artistEmail: artist.email,
    songTitle: input.songTitle,
    contentLink: input.contentLink,
    platform: input.platform,
    objective: input.objective,
    notes: input.notes,
    status: 'pending_review',
    baseViews: 0,
    liveRatePerSec: 0,
  };

  const repo = await getRepo();
  if (repo) {
    const submission = await repo.insertArtistSubmission(base);
    return { ...submission, liveViews: 0 };
  }

  return enqueueMutation(async () => {
    const local = readLocalDb();
    const submission: ArtistSubmissionRecord = {
      id: crypto.randomUUID(),
      ...base,
      createdAt: new Date().toISOString(),
    };
    local.artist_submissions.push(submission);
    writeLocalDb(local);
    return { ...submission, liveViews: 0 };
  });
}

export async function getArtistDashboardData(artistId: string) {
  const repo = await getRepo();
  const [db, community, packagesState] = await Promise.all([
    repo ? repo.readArtistDashboardTables() : Promise.resolve(readLocalDb()),
    getCommunityState(),
    getPackagesState(),
  ]);
  const artist = db.artist_accounts.find((a) => a.id === artistId);
  if (!artist) return null;

  const submissions = db.artist_submissions
    .filter((s) => s.artistId === artistId)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .map((s) => ({
      ...s,
      liveViews: computeLiveViews(s),
    }));

  const totalLiveViews = submissions.reduce((acc, s) => acc + s.liveViews, 0);

  return {
    profile: enrichArtistProfile(artist, community, packagesState),
    submissions,
    stats: {
      totalSubmissions: submissions.length,
      approvedSubmissions: submissions.filter((s) => s.status === 'approved').length,
      pendingSubmissions: submissions.filter((s) => s.status === 'pending_review').length,
      totalLiveViews,
    },
  };
}

// ---------- ADMIN OVERVIEW & PUBLIC CONTENT ----------

export async function getAdminOverviewData() {
  const [db, community, affiliation, packagesState, soundHub] = await Promise.all([
    readDb(),
    getCommunityState(),
    getAffiliationState(),
    getPackagesState(),
    getSoundHubState(),
  ]);

  const artistSubmissions = db.artist_submissions
    .slice()
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .map((s) => ({
      ...s,
      liveViews: computeLiveViews(s),
    }));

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
      const pkg = resolveUserPackageSummary(packagesState, community, c.id);
      const rawPosts = db.creator_posts.filter((p) => p.creatorId === c.id);
      const posts = creatorPosts.filter((p) => p.creatorId === c.id);
      const liveViews = posts.reduce((acc, p) => acc + p.liveViews, 0);
      const balances = computeCreatorBalances(
        c,
        rawPosts,
        db.withdrawal_requests,
        pkg.platformFeePercent,
      );
      return {
        ...enrichCreatorProfile(
          { ...c, photoUrl: sanitizeCreatorProfile(c).photoUrl },
          community,
          packagesState,
        ),
        postCount: posts.length,
        liveViews,
        grossBeforeFeeUsd: balances.grossBeforeFeeUsd,
        platformFeePercent: balances.platformFeePercent,
        platformFeeUsd: balances.platformFeeUsd,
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
      const liveViews = subs.reduce((acc, s) => acc + s.liveViews, 0);
      return {
        ...enrichArtistProfile(a, community, packagesState),
        submissionCount: subs.length,
        liveViews,
      };
    });

  const withdrawalRequests = db.withdrawal_requests
    .slice()
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const affiliationWithdrawals = affiliation.withdrawals
    .slice()
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const packageOrders = packagesState.orders
    .slice()
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const pendingPackageOrders = packageOrders.filter((o) => o.status === 'pending_admin').length;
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
    .map((m) => ({
      ...m,
      usedIn: findMediaReferences(db, m),
    }));

  return {
    persistence: await getPersistenceDiagnostics(),
    siteConfig: db.siteConfig,
    categories: db.categories,
    mediaAssets,
    homepageBanners: db.homepage_banners.slice().sort((a, b) => a.sortOrder - b.sortOrder),
    featuredCreators: db.featured_creators.map((fc) => ({
      ...fc,
      isVerified: Boolean(community.profilesMeta[`fc:${fc.id}`]?.isVerified),
    })),
    sectionPosts: db.section_posts
      .slice()
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)),
    securityLogs: db.security_audit_logs.slice(0, 150),
    payoutSchedule: getNext26thPayoutInfo(),
    summary: {
      totalCreators: creators.length,
      pendingCreatorVerifications: creators.filter(
        (c) => (c.slideVerificationStatus || 'pending') === 'pending',
      ).length,
      verifiedCreatorsCount: creators.filter((c) => Boolean(c.isVerified)).length,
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
    soundCampaigns: buildPublicSoundCampaigns(soundHub, db.creator_posts, {
      includeAllStatuses: true,
    }),
    winners: buildPublicWinnersList(soundHub, true),
    artistSubmissions,
    creatorPosts,
    creators,
    artists,
    payouts: db.payouts.slice().sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)),
    withdrawalRequests,
    affiliationWithdrawals,
    chatUnlockRequests,
    chatPaymentInstructions: community.chatPaymentInstructions || DEFAULT_CHAT_PAYMENT_INSTRUCTIONS,
    collaborationRequests: db.collaboration_requests.slice().reverse(),
    industryPartners: db.industry_partners.slice().reverse(),
    sponsorshipInquiries: db.sponsorship_inquiries.slice().reverse(),
    contactMessages: db.contact_messages.slice().reverse(),
    newsletterSubscribers: db.newsletter_subscribers.slice().reverse(),
  };
}

export async function getPublicSiteContent() {
  const db = await readDb();
  return {
    siteConfig: db.siteConfig,
    categories: db.categories,
    homepageBanners: db.homepage_banners
      .filter((b) => b.isActive)
      .sort((a, b) => a.sortOrder - b.sortOrder),
    sectionPosts: db.section_posts
      .filter((p) => p.status === 'published' && p.isActive)
      .sort((a, b) => {
        if (a.isFeatured !== b.isFeatured) return a.isFeatured ? -1 : 1;
        return Date.parse(b.createdAt) - Date.parse(a.createdAt);
      }),
  };
}

export async function getPublicPostBySlugOrId(slugOrId: string): Promise<AdminSectionPost | null> {
  const db = await readDb();
  const post = db.section_posts.find(
    (p) =>
      p.status === 'published' &&
      p.isActive &&
      (p.slug === slugOrId || p.id === slugOrId),
  );
  return post || null;
}

function pickPortraitTone(id: string): 'gold' | 'cobalt' | 'ember' | 'stone' {
  const tones: Array<'cobalt' | 'gold' | 'ember'> = ['cobalt', 'gold', 'ember'];
  let sum = 0;
  for (let i = 0; i < id.length; i += 1) {
    sum += id.charCodeAt(i);
  }
  return tones[sum % tones.length];
}

export async function getPublicFeaturedCreators(): Promise<PublicCreatorProfile[]> {
  const [db, community] = await Promise.all([readDb(), getCommunityState()]);

  // Build live slide profiles exclusively from Admin-verified active Creator accounts.
  // Pending, rejected, or suspended creator accounts stay strictly hidden from public slide & directory.
  const verifiedAccountProfiles: PublicCreatorProfile[] = db.creator_accounts
    .slice()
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
        portraitTone: pickPortraitTone(account.id),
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

  const manualFeaturedProfiles: PublicCreatorProfile[] = db.featured_creators.map((fc) => ({
    ...fc,
    isVerified: Boolean(community.profilesMeta[`fc:${fc.id}`]?.isVerified),
  }));

  return [...verifiedAccountProfiles, ...manualFeaturedProfiles];
}

// ---------- FEATURED CREATORS CRUD ----------

export async function createFeaturedCreatorProfile(input: {
  name: string;
  primaryRole: string;
  categories: string[];
  isIllustrativeSample?: boolean;
  isVerified?: boolean;
  mediaAssetId?: string;
  imageUrl?: string;
  portraitTone?: 'gold' | 'cobalt' | 'ember' | 'stone';
  countryLabel?: string;
  audienceStatsLabel?: string;
  languagesLabel?: string;
  previousCampaignsLabel?: string;
  portfolioSummary: string;
  availableFormats: string[];
  safeguardingNote?: string;
}): Promise<PublicCreatorProfile> {
  const slugBase = makeSlug(input.name, 'creator');
  const isSample = Boolean(input.isIllustrativeSample);
  const baseProfile: Omit<PublicCreatorProfile, 'id'> = {
    slug: `${slugBase}-${crypto.randomBytes(2).toString('hex')}`,
    name: input.name,
    primaryRole: input.primaryRole,
    categories: input.categories.length > 0 ? input.categories : ['Entertainment'],
    isIllustrativeSample: isSample,
    mediaAssetId: input.mediaAssetId || undefined,
    imageUrl: input.imageUrl || undefined,
    portraitTone: input.portraitTone || 'gold',
    countryLabel: input.countryLabel || 'Verified creator profile',
    audienceStatsLabel: input.audienceStatsLabel || 'Direct campaign booking available',
    languagesLabel: input.languagesLabel || 'Multilingual',
    previousCampaignsLabel: input.previousCampaignsLabel || 'Official VYBZ showcase creator',
    portfolioSummary: input.portfolioSummary,
    availableFormats:
      input.availableFormats.length > 0
        ? input.availableFormats
        : ['Custom Campaign Integration', 'Music Release Spotlight'],
    safeguardingNote:
      input.safeguardingNote || 'Managed directly through VYBZ NETWORK verification & collaboration team.',
    disclaimer: isSample
      ? 'Illustrative sample profile only. Does not indicate confirmed membership, endorsement, availability, or pricing.'
      : 'Featured creator profile managed by VYBZ NETWORK Admin. Collaboration inquiries reviewed individually.',
  };

  const repo = await getRepo();
  let created: PublicCreatorProfile;
  if (repo) {
    created = await repo.insertFeaturedCreator(baseProfile);
  } else {
    created = await enqueueMutation(async () => {
      const db = readLocalDb();
      const profile: PublicCreatorProfile = {
        id: `featured-${crypto.randomUUID().slice(0, 8)}`,
        ...baseProfile,
      };
      db.featured_creators.push(profile);
      writeLocalDb(db);
      return profile;
    });
  }

  const shouldVerify = typeof input.isVerified === 'boolean' ? input.isVerified : !isSample;
  const community = await getCommunityState();
  community.profilesMeta[`fc:${created.id}`] = {
    ...(community.profilesMeta[`fc:${created.id}`] || {}),
    isVerified: shouldVerify,
    verifiedAt: shouldVerify ? new Date().toISOString() : undefined,
  };
  await saveCommunityState(community);
  return { ...created, isVerified: shouldVerify };
}

export async function updateFeaturedCreatorProfile(
  id: string,
  updates: Partial<{
    name: string;
    primaryRole: string;
    categories: string[];
    isIllustrativeSample: boolean;
    isVerified: boolean;
    mediaAssetId: string;
    imageUrl: string;
    portraitTone: 'gold' | 'cobalt' | 'ember' | 'stone';
    countryLabel: string;
    audienceStatsLabel: string;
    languagesLabel: string;
    previousCampaignsLabel: string;
    portfolioSummary: string;
    availableFormats: string[];
    safeguardingNote: string;
    disclaimer: string;
  }>,
): Promise<PublicCreatorProfile | null> {
  const normalizedIsSample =
    typeof updates.isIllustrativeSample === 'boolean' ? updates.isIllustrativeSample : false;
  const { isVerified: desiredVerified, ...recordUpdates } = updates;

  const repo = await getRepo();
  let updated: PublicCreatorProfile | null = null;
  if (repo) {
    updated = await repo.updateFeaturedCreator(id, {
      ...recordUpdates,
      isIllustrativeSample: normalizedIsSample,
    });
  } else {
    updated = await enqueueMutation(async () => {
      const db = readLocalDb();
      const target = db.featured_creators.find((c) => c.id === id);
      if (!target) return null;
      if (updates.name) target.name = updates.name;
      if (updates.primaryRole) target.primaryRole = updates.primaryRole;
      if (updates.categories && updates.categories.length > 0) target.categories = updates.categories;
      target.isIllustrativeSample = normalizedIsSample;
      if (updates.mediaAssetId !== undefined) target.mediaAssetId = updates.mediaAssetId || undefined;
      if (updates.imageUrl !== undefined) target.imageUrl = updates.imageUrl || undefined;
      if (updates.portraitTone) target.portraitTone = updates.portraitTone;
      if (updates.countryLabel !== undefined) target.countryLabel = updates.countryLabel;
      if (updates.audienceStatsLabel !== undefined) target.audienceStatsLabel = updates.audienceStatsLabel;
      if (updates.languagesLabel !== undefined) target.languagesLabel = updates.languagesLabel;
      if (updates.previousCampaignsLabel !== undefined) {
        target.previousCampaignsLabel = updates.previousCampaignsLabel;
      }
      if (updates.portfolioSummary !== undefined) target.portfolioSummary = updates.portfolioSummary;
      if (updates.availableFormats && updates.availableFormats.length > 0) {
        target.availableFormats = updates.availableFormats;
      }
      if (updates.safeguardingNote !== undefined) target.safeguardingNote = updates.safeguardingNote || undefined;
      if (updates.disclaimer !== undefined) {
        target.disclaimer = updates.disclaimer;
      } else if (!normalizedIsSample && target.disclaimer.toLowerCase().includes('illustrative sample')) {
        target.disclaimer =
          'Featured creator profile managed by VYBZ NETWORK Admin. Collaboration inquiries reviewed individually.';
      }
      writeLocalDb(db);
      return target;
    });
  }

  if (!updated) return null;
  const community = await getCommunityState();
  const prevMeta = community.profilesMeta[`fc:${id}`] || {};
  const nextVerified =
    typeof desiredVerified === 'boolean' ? desiredVerified : Boolean(prevMeta.isVerified);
  if (typeof desiredVerified === 'boolean') {
    community.profilesMeta[`fc:${id}`] = {
      ...prevMeta,
      isVerified: nextVerified,
      verifiedAt: nextVerified ? prevMeta.verifiedAt || new Date().toISOString() : undefined,
    };
    await saveCommunityState(community);
  }
  return { ...updated, isVerified: nextVerified };
}

export async function deleteFeaturedCreatorProfile(id: string): Promise<boolean> {
  const repo = await getRepo();
  let deleted = false;
  if (repo) {
    deleted = await repo.deleteFeaturedCreator(id);
  } else {
    deleted = await enqueueMutation(async () => {
      const db = readLocalDb();
      const before = db.featured_creators.length;
      db.featured_creators = db.featured_creators.filter((c) => c.id !== id);
      if (db.featured_creators.length === before) return false;
      writeLocalDb(db);
      return true;
    });
  }
  if (deleted) {
    const community = await getCommunityState();
    if (community.profilesMeta[`fc:${id}`]) {
      delete community.profilesMeta[`fc:${id}`];
      await saveCommunityState(community);
    }
  }
  return deleted;
}

// ---------- SITE CONFIG, CATEGORIES, BANNERS & SECTION POSTS ----------

export async function updateSiteContentConfig(
  updates: Partial<SiteContentConfig>,
): Promise<SiteContentConfig> {
  const db = await readDb();
  const nextConfig = mergeSiteConfig(db.siteConfig, updates);
  const repo = await getRepo();
  if (repo) {
    return repo.saveSiteConfig(nextConfig);
  }
  return enqueueMutation(async () => {
    const local = readLocalDb();
    local.siteConfig = mergeSiteConfig(local.siteConfig, updates);
    writeLocalDb(local);
    return local.siteConfig;
  });
}

export async function createCategory(input: {
  name: string;
  description?: string;
}): Promise<CategoryRecord> {
  const slug = makeSlug(input.name, 'category');
  const db = await readDb();
  if (db.categories.some((c) => c.slug === slug)) {
    throw new Error(`Category "${input.name}" already exists.`);
  }
  const repo = await getRepo();
  if (repo) {
    return repo.insertCategory({
      name: input.name,
      slug,
      description: input.description,
      sortOrder: db.categories.length + 1,
    });
  }
  return enqueueMutation(async () => {
    const local = readLocalDb();
    const record: CategoryRecord = {
      id: `cat-${crypto.randomUUID().slice(0, 8)}`,
      name: input.name,
      slug,
      description: input.description || undefined,
      sortOrder: local.categories.length + 1,
      createdAt: new Date().toISOString(),
    };
    local.categories.push(record);
    writeLocalDb(local);
    return record;
  });
}

export async function updateCategory(
  id: string,
  updates: { name?: string; description?: string; sortOrder?: number },
): Promise<CategoryRecord | null> {
  const db = await readDb();
  const existing = db.categories.find((c) => c.id === id);
  if (!existing) return null;

  const nextName = updates.name !== undefined ? updates.name : existing.name;
  const nextSlug = updates.name !== undefined ? makeSlug(nextName, 'category') : existing.slug;
  if (
    updates.name !== undefined &&
    db.categories.some((c) => c.id !== id && c.slug === nextSlug)
  ) {
    throw new Error(`Category "${nextName}" already exists.`);
  }

  const repo = await getRepo();
  if (repo) {
    return repo.updateCategory(id, {
      name: nextName,
      slug: nextSlug,
      description: updates.description,
      sortOrder: updates.sortOrder,
    });
  }
  return enqueueMutation(async () => {
    const local = readLocalDb();
    const target = local.categories.find((c) => c.id === id);
    if (!target) return null;
    if (updates.name !== undefined) {
      target.name = nextName;
      target.slug = nextSlug;
    }
    if (updates.description !== undefined) target.description = updates.description || undefined;
    if (updates.sortOrder !== undefined) target.sortOrder = updates.sortOrder;
    writeLocalDb(local);
    return target;
  });
}

export async function deleteCategory(id: string): Promise<boolean> {
  const repo = await getRepo();
  if (repo) return repo.deleteCategory(id);
  return enqueueMutation(async () => {
    const db = readLocalDb();
    const before = db.categories.length;
    db.categories = db.categories.filter((c) => c.id !== id);
    if (db.categories.length === before) return false;
    writeLocalDb(db);
    return true;
  });
}

export async function upsertHomepageBanner(input: {
  id?: string;
  bannerKey: string;
  eyebrow?: string;
  title: string;
  subtitle?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  mediaAssetId?: string;
  imageUrl?: string;
  videoAssetId?: string;
  videoUrl?: string;
  isActive: boolean;
  sortOrder?: number;
}): Promise<HomepageBannerRecord> {
  const repo = await getRepo();
  if (repo) {
    return repo.upsertBanner({
      id: input.id,
      bannerKey: input.bannerKey,
      eyebrow: input.eyebrow,
      title: input.title,
      subtitle: input.subtitle,
      ctaLabel: input.ctaLabel,
      ctaUrl: input.ctaUrl,
      mediaAssetId: input.mediaAssetId,
      imageUrl: input.imageUrl,
      videoAssetId: input.videoAssetId,
      videoUrl: input.videoUrl,
      isActive: input.isActive,
      sortOrder: input.sortOrder ?? 0,
    });
  }
  return enqueueMutation(async () => {
    const db = readLocalDb();
    const now = new Date().toISOString();
    const existing = db.homepage_banners.find(
      (b) => (input.id && b.id === input.id) || b.bannerKey === input.bannerKey,
    );
    if (existing) {
      existing.eyebrow = input.eyebrow;
      existing.title = input.title;
      existing.subtitle = input.subtitle;
      existing.ctaLabel = input.ctaLabel;
      existing.ctaUrl = input.ctaUrl;
      existing.mediaAssetId = input.mediaAssetId;
      existing.imageUrl = input.imageUrl;
      existing.videoAssetId = input.videoAssetId;
      existing.videoUrl = input.videoUrl;
      existing.isActive = input.isActive;
      existing.sortOrder = input.sortOrder ?? existing.sortOrder;
      existing.updatedAt = now;
      writeLocalDb(db);
      return existing;
    }
    const created: HomepageBannerRecord = {
      id: crypto.randomUUID(),
      bannerKey: input.bannerKey,
      eyebrow: input.eyebrow,
      title: input.title,
      subtitle: input.subtitle,
      ctaLabel: input.ctaLabel,
      ctaUrl: input.ctaUrl,
      mediaAssetId: input.mediaAssetId,
      imageUrl: input.imageUrl,
      videoAssetId: input.videoAssetId,
      videoUrl: input.videoUrl,
      isActive: input.isActive,
      sortOrder: input.sortOrder ?? db.homepage_banners.length,
      createdAt: now,
      updatedAt: now,
    };
    db.homepage_banners.push(created);
    writeLocalDb(db);
    return created;
  });
}

export async function deleteHomepageBanner(id: string): Promise<boolean> {
  const repo = await getRepo();
  if (repo) return repo.deleteBanner(id);
  return enqueueMutation(async () => {
    const db = readLocalDb();
    const before = db.homepage_banners.length;
    db.homepage_banners = db.homepage_banners.filter((b) => b.id !== id);
    if (db.homepage_banners.length === before) return false;
    writeLocalDb(db);
    return true;
  });
}

export async function createAdminSectionPost(input: {
  section: SectionTarget;
  badge: string;
  title: string;
  description: string;
  body?: string;
  categoryId?: string;
  categoryName?: string;
  tags?: string[];
  featuredImageId?: string;
  imageUrl?: string;
  videoAssetId?: string;
  videoUrl?: string;
  linkLabel?: string;
  linkUrl?: string;
  status?: PostPublishStatus;
  isActive?: boolean;
  isFeatured?: boolean;
}): Promise<AdminSectionPost> {
  const db = await readDb();
  const nowMs = Date.now();
  const duplicate = db.section_posts.find(
    (p) =>
      p.section === input.section &&
      p.title.trim().toLowerCase() === input.title.trim().toLowerCase() &&
      nowMs - Date.parse(p.createdAt) < 15_000,
  );
  if (duplicate) {
    throw new Error('Duplicate post submission detected. This post was already saved moments ago.');
  }

  const status: PostPublishStatus = input.status || (input.isActive === false ? 'draft' : 'published');
  const isActive = status === 'published' && input.isActive !== false;
  const resolvedCategory = input.categoryId
    ? db.categories.find((c) => c.id === input.categoryId)
    : input.categoryName
      ? db.categories.find((c) => c.name.toLowerCase() === input.categoryName!.toLowerCase())
      : undefined;

  const slug = `${makeSlug(input.title, 'post')}-${crypto.randomBytes(2).toString('hex')}`;
  const nowIso = new Date().toISOString();

  // Match media asset ID automatically if imageUrl/videoUrl points to a known asset
  const matchedImageAsset =
    input.featuredImageId ||
    (input.imageUrl ? db.media_assets.find((m) => m.publicUrl === input.imageUrl)?.id : undefined);
  const matchedVideoAsset =
    input.videoAssetId ||
    (input.videoUrl ? db.media_assets.find((m) => m.publicUrl === input.videoUrl)?.id : undefined);

  const basePost: Omit<AdminSectionPost, 'id' | 'createdAt' | 'updatedAt'> = {
    slug,
    section: input.section,
    badge: input.badge,
    title: input.title,
    description: input.description,
    body: input.body || undefined,
    categoryId: resolvedCategory?.id,
    categoryName: resolvedCategory?.name || input.categoryName || undefined,
    tags: Array.isArray(input.tags) ? input.tags : [],
    featuredImageId: matchedImageAsset,
    imageUrl: input.imageUrl || undefined,
    videoAssetId: matchedVideoAsset,
    videoUrl: input.videoUrl || undefined,
    linkLabel: input.linkLabel || undefined,
    linkUrl: input.linkUrl || undefined,
    status,
    isActive,
    isFeatured: Boolean(input.isFeatured),
    publishedAt: status === 'published' ? nowIso : undefined,
  };

  const repo = await getRepo();
  if (repo) {
    return repo.insertSectionPost(basePost);
  }

  return enqueueMutation(async () => {
    const local = readLocalDb();
    const post: AdminSectionPost = {
      id: crypto.randomUUID(),
      ...basePost,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    local.section_posts.push(post);
    writeLocalDb(local);
    return post;
  });
}

export async function updateAdminSectionPost(
  postId: string,
  updates: Partial<{
    section: SectionTarget;
    badge: string;
    title: string;
    description: string;
    body: string;
    categoryId: string;
    categoryName: string;
    tags: string[];
    featuredImageId: string;
    imageUrl: string;
    videoAssetId: string;
    videoUrl: string;
    linkLabel: string;
    linkUrl: string;
    status: PostPublishStatus;
    isActive: boolean;
    isFeatured: boolean;
  }>,
): Promise<AdminSectionPost | null> {
  const db = await readDb();
  const existing = db.section_posts.find((p) => p.id === postId);
  if (!existing) return null;

  const nextStatus: PostPublishStatus =
    updates.status !== undefined
      ? updates.status
      : typeof updates.isActive === 'boolean'
        ? updates.isActive
          ? 'published'
          : 'draft'
        : existing.status;

  const nextIsActive = nextStatus === 'published';
  const nextPublishedAt =
    nextStatus === 'published' && !existing.publishedAt
      ? new Date().toISOString()
      : existing.publishedAt;

  const resolvedCategory = updates.categoryId
    ? db.categories.find((c) => c.id === updates.categoryId)
    : undefined;

  const nextImageUrl = updates.imageUrl !== undefined ? updates.imageUrl || undefined : existing.imageUrl;
  const nextFeaturedImageId =
    updates.imageUrl === ''
      ? undefined
      : updates.featuredImageId !== undefined
        ? updates.featuredImageId || undefined
        : updates.imageUrl
          ? db.media_assets.find((m) => m.publicUrl === updates.imageUrl)?.id || existing.featuredImageId
          : existing.featuredImageId;

  const nextVideoUrl = updates.videoUrl !== undefined ? updates.videoUrl || undefined : existing.videoUrl;
  const nextVideoAssetId =
    updates.videoUrl === ''
      ? undefined
      : updates.videoAssetId !== undefined
        ? updates.videoAssetId || undefined
        : updates.videoUrl
          ? db.media_assets.find((m) => m.publicUrl === updates.videoUrl)?.id || existing.videoAssetId
          : existing.videoAssetId;

  const patch: Partial<AdminSectionPost> = {
    section: updates.section ?? existing.section,
    badge: updates.badge !== undefined ? updates.badge : existing.badge,
    title: updates.title !== undefined ? updates.title : existing.title,
    description: updates.description !== undefined ? updates.description : existing.description,
    body: updates.body !== undefined ? updates.body || undefined : existing.body,
    categoryId:
      updates.categoryId !== undefined
        ? resolvedCategory?.id || undefined
        : existing.categoryId,
    categoryName:
      updates.categoryId !== undefined
        ? resolvedCategory?.name
        : updates.categoryName !== undefined
          ? updates.categoryName || undefined
          : existing.categoryName,
    tags: updates.tags !== undefined ? updates.tags : existing.tags,
    featuredImageId: nextFeaturedImageId,
    imageUrl: nextImageUrl,
    videoAssetId: nextVideoAssetId,
    videoUrl: nextVideoUrl,
    linkLabel: updates.linkLabel !== undefined ? updates.linkLabel || undefined : existing.linkLabel,
    linkUrl: updates.linkUrl !== undefined ? updates.linkUrl || undefined : existing.linkUrl,
    status: nextStatus,
    isActive: nextIsActive,
    isFeatured: updates.isFeatured !== undefined ? updates.isFeatured : existing.isFeatured,
    publishedAt: nextPublishedAt,
    updatedAt: new Date().toISOString(),
  };

  const repo = await getRepo();
  if (repo) {
    return repo.updateSectionPost(postId, patch);
  }

  return enqueueMutation(async () => {
    const local = readLocalDb();
    const target = local.section_posts.find((p) => p.id === postId);
    if (!target) return null;
    Object.assign(target, patch);
    writeLocalDb(local);
    return target;
  });
}

export async function deleteAdminSectionPost(postId: string): Promise<boolean> {
  // Safe deletion: deletes ONLY the post record and NEVER removes referenced media assets/files
  const repo = await getRepo();
  if (repo) {
    return repo.deleteSectionPost(postId);
  }
  return enqueueMutation(async () => {
    const db = readLocalDb();
    const before = db.section_posts.length;
    db.section_posts = db.section_posts.filter((p) => p.id !== postId);
    if (db.section_posts.length === before) return false;
    writeLocalDb(db);
    return true;
  });
}

// ---------- REVIEWS, PAYOUTS & INQUIRIES ----------

export async function reviewArtistSubmission(
  submissionId: string,
  decision: {
    status: ReviewStatus;
    adminNote?: string;
    baseViews?: number;
    liveRatePerSec?: number;
    songTitle?: string;
    platform?: string;
    contentLink?: string;
    objective?: string;
    notes?: string;
    syncApprovedAt?: string;
  },
) {
  const db = await readDb();
  const target = db.artist_submissions.find((s) => s.id === submissionId);
  if (!target) return null;

  const approvedAt =
    decision.status === 'approved'
      ? decision.syncApprovedAt || target.approvedAt || new Date().toISOString()
      : undefined;
  const baseViews =
    decision.status === 'approved'
      ? typeof decision.baseViews === 'number' && decision.baseViews >= 0
        ? decision.baseViews
        : target.baseViews > 0
          ? target.baseViews
          : 1
      : 0;
  const liveRatePerSec =
    decision.status === 'approved'
      ? typeof decision.liveRatePerSec === 'number' && decision.liveRatePerSec >= 0
        ? decision.liveRatePerSec
        : target.liveRatePerSec >= 0 && decision.syncApprovedAt
          ? target.liveRatePerSec
          : target.liveRatePerSec > 0
            ? target.liveRatePerSec
            : 0.4
      : 0;

  const repo = await getRepo();
  if (repo) {
    const updated = await repo.updateArtistSubmission(submissionId, {
      status: decision.status,
      admin_note: decision.adminNote !== undefined ? decision.adminNote : target.adminNote || null,
      song_title: decision.songTitle || target.songTitle,
      platform: decision.platform || target.platform,
      content_link: decision.contentLink || target.contentLink,
      objective: decision.objective !== undefined ? decision.objective : target.objective,
      notes: decision.notes !== undefined ? decision.notes : target.notes,
      approved_at: approvedAt || null,
      base_views: baseViews,
      live_rate_per_sec: liveRatePerSec,
    });
    return updated ? { ...updated, liveViews: computeLiveViews(updated) } : null;
  }

  return enqueueMutation(async () => {
    const local = readLocalDb();
    const row = local.artist_submissions.find((s) => s.id === submissionId);
    if (!row) return null;
    row.status = decision.status;
    if (decision.adminNote !== undefined) row.adminNote = decision.adminNote;
    if (decision.songTitle) row.songTitle = decision.songTitle;
    if (decision.platform) row.platform = decision.platform;
    if (decision.contentLink) row.contentLink = decision.contentLink;
    if (decision.objective !== undefined) row.objective = decision.objective;
    if (decision.notes !== undefined) row.notes = decision.notes;
    row.approvedAt = approvedAt;
    row.baseViews = baseViews;
    row.liveRatePerSec = liveRatePerSec;
    writeLocalDb(local);
    return { ...row, liveViews: computeLiveViews(row) };
  });
}

export async function deleteArtistSubmission(submissionId: string): Promise<boolean> {
  const repo = await getRepo();
  if (repo) return repo.deleteArtistSubmission(submissionId);
  return enqueueMutation(async () => {
    const db = readLocalDb();
    const before = db.artist_submissions.length;
    db.artist_submissions = db.artist_submissions.filter((s) => s.id !== submissionId);
    if (db.artist_submissions.length === before) return false;
    writeLocalDb(db);
    return true;
  });
}

export async function reviewCreatorPost(
  postId: string,
  decision: {
    status: ReviewStatus;
    adminNote?: string;
    baseViews?: number;
    liveRatePerSec?: number;
    bonusEarningsUsd?: number;
    earningPer1kViewsUsd?: number;
    title?: string;
    platform?: string;
    contentUrl?: string;
    songOrCampaign?: string;
    notes?: string;
    syncApprovedAt?: string;
    qualityRating?: PostQualityRating;
    qualityFeedback?: string;
    prizeAwardedUsd?: number;
    campaignId?: string;
    soundTitle?: string;
  },
) {
  const [db, soundHub] = await Promise.all([readDb(), getSoundHubState()]);
  const target = db.creator_posts.find((p) => p.id === postId);
  if (!target) return null;

  const hasQualityUpdate =
    decision.qualityRating !== undefined ||
    decision.qualityFeedback !== undefined ||
    decision.prizeAwardedUsd !== undefined ||
    decision.campaignId !== undefined ||
    decision.soundTitle !== undefined;

  if (hasQualityUpdate) {
    const prevMeta = soundHub.postMeta[postId] || {};
    soundHub.postMeta[postId] = {
      ...prevMeta,
      ...(decision.qualityRating !== undefined ? { qualityRating: decision.qualityRating } : {}),
      ...(decision.qualityFeedback !== undefined ? { qualityFeedback: decision.qualityFeedback } : {}),
      ...(decision.prizeAwardedUsd !== undefined
        ? { prizeAwardedUsd: Math.max(0, Number(decision.prizeAwardedUsd.toFixed(2))) }
        : {}),
      ...(decision.campaignId !== undefined ? { campaignId: decision.campaignId || undefined } : {}),
      ...(decision.soundTitle !== undefined ? { soundTitle: decision.soundTitle || undefined } : {}),
    };
    await saveSoundHubState(soundHub);
  }

  const approvedAt =
    decision.status === 'approved'
      ? decision.syncApprovedAt || target.approvedAt || new Date().toISOString()
      : undefined;
  const baseViews =
    decision.status === 'approved'
      ? typeof decision.baseViews === 'number' && decision.baseViews >= 0
        ? decision.baseViews
        : target.baseViews > 0
          ? target.baseViews
          : 1
      : 0;
  const liveRatePerSec =
    decision.status === 'approved'
      ? typeof decision.liveRatePerSec === 'number' && decision.liveRatePerSec >= 0
        ? decision.liveRatePerSec
        : target.liveRatePerSec >= 0 && decision.syncApprovedAt
          ? target.liveRatePerSec
          : target.liveRatePerSec > 0
            ? target.liveRatePerSec
            : 0.5
      : 0;
  const bonusEarningsUsd =
    decision.status === 'approved'
      ? typeof decision.bonusEarningsUsd === 'number' && decision.bonusEarningsUsd >= 0
        ? decision.bonusEarningsUsd
        : target.bonusEarningsUsd === 0
          ? 3.0
          : target.bonusEarningsUsd
      : 0;
  const earningPer1kViewsUsd =
    decision.status === 'approved' &&
    typeof decision.earningPer1kViewsUsd === 'number' &&
    decision.earningPer1kViewsUsd >= 0
      ? decision.earningPer1kViewsUsd
      : target.earningPer1kViewsUsd;

  const repo = await getRepo();
  if (repo) {
    const updated = await repo.updateCreatorPost(postId, {
      status: decision.status,
      admin_note: decision.adminNote !== undefined ? decision.adminNote : target.adminNote || null,
      title: decision.title || target.title,
      platform: decision.platform || target.platform,
      content_url: decision.contentUrl || target.contentUrl,
      song_or_campaign:
        decision.songOrCampaign !== undefined ? decision.songOrCampaign : target.songOrCampaign,
      notes: decision.notes !== undefined ? decision.notes : target.notes,
      approved_at: approvedAt || null,
      base_views: baseViews,
      live_rate_per_sec: liveRatePerSec,
      bonus_earnings_usd: bonusEarningsUsd,
      earning_per_1k_views_usd: earningPer1kViewsUsd,
    });
    return updated
      ? {
          ...enrichCreatorPostWithSoundMeta(updated, soundHub),
          liveViews: computeLiveViews(updated),
          earningsUsd: computePostEarningsUsd(updated),
        }
      : null;
  }

  return enqueueMutation(async () => {
    const local = readLocalDb();
    const row = local.creator_posts.find((p) => p.id === postId);
    if (!row) return null;
    row.status = decision.status;
    if (decision.adminNote !== undefined) row.adminNote = decision.adminNote;
    if (decision.title) row.title = decision.title;
    if (decision.platform) row.platform = decision.platform;
    if (decision.contentUrl) row.contentUrl = decision.contentUrl;
    if (decision.songOrCampaign !== undefined) row.songOrCampaign = decision.songOrCampaign;
    if (decision.notes !== undefined) row.notes = decision.notes;
    row.approvedAt = approvedAt;
    row.baseViews = baseViews;
    row.liveRatePerSec = liveRatePerSec;
    row.bonusEarningsUsd = bonusEarningsUsd;
    row.earningPer1kViewsUsd = earningPer1kViewsUsd;
    writeLocalDb(local);
    return {
      ...enrichCreatorPostWithSoundMeta(row, soundHub),
      liveViews: computeLiveViews(row),
      earningsUsd: computePostEarningsUsd(row),
    };
  });
}

export async function deleteCreatorPost(postId: string): Promise<boolean> {
  const repo = await getRepo();
  if (repo) return repo.deleteCreatorPost(postId);
  return enqueueMutation(async () => {
    const db = readLocalDb();
    const before = db.creator_posts.length;
    db.creator_posts = db.creator_posts.filter((p) => p.id !== postId);
    if (db.creator_posts.length === before) return false;
    writeLocalDb(db);
    return true;
  });
}

export async function deleteCreatorAccount(creatorId: string): Promise<boolean> {
  const repo = await getRepo();
  let deleted = false;
  if (repo) {
    deleted = await repo.deleteCreatorAccount(creatorId);
  } else {
    deleted = await enqueueMutation(async () => {
      const db = readLocalDb();
      const before = db.creator_accounts.length;
      db.creator_accounts = db.creator_accounts.filter((c) => c.id !== creatorId);
      if (db.creator_accounts.length === before) return false;
      db.creator_posts = db.creator_posts.filter((p) => p.creatorId !== creatorId);
      writeLocalDb(db);
      return true;
    });
  }
  if (deleted) {
    const community = await getCommunityState();
    if (community.profilesMeta[creatorId]) {
      delete community.profilesMeta[creatorId];
      await saveCommunityState(community);
    }
  }
  return deleted;
}

export async function deleteArtistAccount(artistId: string): Promise<boolean> {
  const repo = await getRepo();
  if (repo) return repo.deleteArtistAccount(artistId);
  return enqueueMutation(async () => {
    const db = readLocalDb();
    const before = db.artist_accounts.length;
    db.artist_accounts = db.artist_accounts.filter((a) => a.id !== artistId);
    if (db.artist_accounts.length === before) return false;
    db.artist_submissions = db.artist_submissions.filter((s) => s.artistId !== artistId);
    writeLocalDb(db);
    return true;
  });
}

export async function reviewInquiryRecord(
  kind: 'collaboration' | 'partner' | 'sponsor',
  id: string,
  status: ReviewStatus,
  adminNote?: string,
) {
  const repo = await getRepo();
  if (repo) {
    const table =
      kind === 'collaboration'
        ? 'collaboration_requests'
        : kind === 'partner'
          ? 'industry_partners'
          : 'sponsorship_inquiries';
    const patch: Record<string, unknown> = { status };
    if (adminNote !== undefined) patch.admin_note = adminNote;
    return repo.updateGeneric(table, id, patch);
  }
  return enqueueMutation(async () => {
    const db = readLocalDb();
    const list =
      kind === 'collaboration'
        ? db.collaboration_requests
        : kind === 'partner'
          ? db.industry_partners
          : db.sponsorship_inquiries;
    const target = list.find((item) => item.id === id);
    if (!target) return null;
    target.status = status;
    if (adminNote !== undefined) target.adminNote = adminNote;
    writeLocalDb(db);
    return target;
  });
}

export async function deleteInquiryRecord(
  kind: 'collaboration' | 'partner' | 'sponsor',
  id: string,
): Promise<boolean> {
  const repo = await getRepo();
  if (repo) {
    const table =
      kind === 'collaboration'
        ? 'collaboration_requests'
        : kind === 'partner'
          ? 'industry_partners'
          : 'sponsorship_inquiries';
    return repo.deleteGeneric(table, id);
  }
  return enqueueMutation(async () => {
    const db = readLocalDb();
    if (kind === 'collaboration') {
      const before = db.collaboration_requests.length;
      db.collaboration_requests = db.collaboration_requests.filter((i) => i.id !== id);
      if (db.collaboration_requests.length === before) return false;
    } else if (kind === 'partner') {
      const before = db.industry_partners.length;
      db.industry_partners = db.industry_partners.filter((i) => i.id !== id);
      if (db.industry_partners.length === before) return false;
    } else {
      const before = db.sponsorship_inquiries.length;
      db.sponsorship_inquiries = db.sponsorship_inquiries.filter((i) => i.id !== id);
      if (db.sponsorship_inquiries.length === before) return false;
    }
    writeLocalDb(db);
    return true;
  });
}

export async function updateContactMessageRecord(
  id: string,
  updates: { status?: 'received' | 'replied' | 'archived'; adminNote?: string },
) {
  const repo = await getRepo();
  if (repo) {
    const patch: Record<string, unknown> = {};
    if (updates.status) {
      patch.status = updates.status;
      if (updates.status === 'replied') patch.replied_at = new Date().toISOString();
    }
    if (updates.adminNote !== undefined) patch.admin_note = updates.adminNote;
    return repo.updateGeneric('contact_messages', id, patch);
  }
  return enqueueMutation(async () => {
    const db = readLocalDb();
    const target = db.contact_messages.find((m) => m.id === id);
    if (!target) return null;
    if (updates.status) {
      target.status = updates.status;
      if (updates.status === 'replied') {
        target.repliedAt = new Date().toISOString();
      }
    }
    if (updates.adminNote !== undefined) target.adminNote = updates.adminNote;
    writeLocalDb(db);
    return target;
  });
}

export async function deleteContactMessageRecord(id: string): Promise<boolean> {
  const repo = await getRepo();
  if (repo) return repo.deleteGeneric('contact_messages', id);
  return enqueueMutation(async () => {
    const db = readLocalDb();
    const before = db.contact_messages.length;
    db.contact_messages = db.contact_messages.filter((m) => m.id !== id);
    if (db.contact_messages.length === before) return false;
    writeLocalDb(db);
    return true;
  });
}

export async function createNewsletterSubscriber(input: {
  email: string;
  name?: string;
  source?: string;
}): Promise<{ referenceId: string; createdAt: string; alreadySubscribed: boolean }> {
  const db = await readDb();
  const normalized = input.email.toLowerCase();
  const existing = db.newsletter_subscribers.find((s) => s.email.toLowerCase() === normalized);
  if (existing) {
    if (input.name && !existing.name) {
      const repo = await getRepo();
      if (repo) {
        await repo.updateGeneric('newsletter_subscribers', existing.id, { name: input.name });
      } else {
        await enqueueMutation(async () => {
          const local = readLocalDb();
          const row = local.newsletter_subscribers.find((s) => s.id === existing.id);
          if (row) {
            row.name = input.name;
            writeLocalDb(local);
          }
        });
      }
    }
    return {
      referenceId: existing.referenceId,
      createdAt: existing.createdAt,
      alreadySubscribed: true,
    };
  }
  const now = new Date().toISOString();
  const referenceId = makeRef('NWS');
  const repo = await getRepo();
  if (repo) {
    await repo.insertGeneric('newsletter_subscribers', {
      reference_id: referenceId,
      email: normalized,
      name: input.name || null,
      source: input.source || 'footer',
      status: 'subscribed',
    });
    return { referenceId, createdAt: now, alreadySubscribed: false };
  }
  return enqueueMutation(async () => {
    const local = readLocalDb();
    local.newsletter_subscribers.push({
      id: crypto.randomUUID(),
      referenceId,
      email: normalized,
      name: input.name || undefined,
      source: input.source || 'footer',
      status: 'subscribed',
      createdAt: now,
    });
    writeLocalDb(local);
    return { referenceId, createdAt: now, alreadySubscribed: false };
  });
}

export async function updateNewsletterSubscriber(
  id: string,
  updates: { status?: 'subscribed' | 'replied'; adminNote?: string },
) {
  const repo = await getRepo();
  if (repo) {
    const patch: Record<string, unknown> = {};
    if (updates.status) patch.status = updates.status;
    if (updates.adminNote !== undefined) patch.admin_note = updates.adminNote;
    return repo.updateGeneric('newsletter_subscribers', id, patch);
  }
  return enqueueMutation(async () => {
    const db = readLocalDb();
    const target = db.newsletter_subscribers.find((s) => s.id === id);
    if (!target) return null;
    if (updates.status) target.status = updates.status;
    if (updates.adminNote !== undefined) target.adminNote = updates.adminNote;
    writeLocalDb(db);
    return target;
  });
}

export async function deleteNewsletterSubscriber(id: string): Promise<boolean> {
  const repo = await getRepo();
  if (repo) return repo.deleteGeneric('newsletter_subscribers', id);
  return enqueueMutation(async () => {
    const db = readLocalDb();
    const before = db.newsletter_subscribers.length;
    db.newsletter_subscribers = db.newsletter_subscribers.filter((s) => s.id !== id);
    if (db.newsletter_subscribers.length === before) return false;
    writeLocalDb(db);
    return true;
  });
}

export async function adminUpdateCreatorAccount(
  creatorId: string,
  updates: {
    manualAdjustmentUsd?: number;
    accountStatus?: 'active' | 'suspended';
    adminDashboardNote?: string;
    stageName?: string;
    fullName?: string;
    email?: string;
    country?: string;
    city?: string;
    whatsapp?: string;
    bio?: string;
    platforms?: string[];
    categories?: string[];
    languages?: string;
    profileLinks?: string;
    payoutMethod?: string;
    payoutDetails?: string;
    slideVerificationStatus?: SlideVerificationStatus;
    verificationNote?: string;
  },
) {
  const repo = await getRepo();
  let updatedRecord: CreatorAccountRecord | null = null;
  if (repo) {
    const patch: Record<string, unknown> = {};
    if (typeof updates.manualAdjustmentUsd === 'number' && Number.isFinite(updates.manualAdjustmentUsd)) {
      patch.manual_adjustment_usd = Number(updates.manualAdjustmentUsd.toFixed(2));
    }
    if (updates.accountStatus === 'active' || updates.accountStatus === 'suspended') {
      patch.account_status = updates.accountStatus;
    }
    if (updates.adminDashboardNote !== undefined) {
      patch.admin_dashboard_note = updates.adminDashboardNote || null;
    }
    if (updates.stageName) patch.stage_name = updates.stageName;
    if (updates.fullName) patch.full_name = updates.fullName;
    if (updates.email) patch.email = updates.email.toLowerCase();
    if (updates.country !== undefined) patch.country = updates.country;
    if (updates.city !== undefined) patch.city = updates.city;
    if (updates.whatsapp !== undefined) patch.whatsapp = updates.whatsapp;
    if (updates.bio !== undefined) patch.bio = updates.bio;
    if (updates.platforms !== undefined) patch.platforms = updates.platforms;
    if (updates.categories !== undefined) patch.categories = updates.categories;
    if (updates.languages !== undefined) patch.languages = updates.languages;
    if (updates.profileLinks !== undefined) patch.profile_links = updates.profileLinks;
    if (updates.payoutMethod !== undefined) patch.payout_method = updates.payoutMethod;
    if (updates.payoutDetails !== undefined) patch.payout_details = updates.payoutDetails;
    updatedRecord = await repo.updateCreatorAccount(creatorId, patch);
  } else {
    updatedRecord = await enqueueMutation(async () => {
      const db = readLocalDb();
      const creator = db.creator_accounts.find((c) => c.id === creatorId);
      if (!creator) return null;
      if (typeof updates.manualAdjustmentUsd === 'number' && Number.isFinite(updates.manualAdjustmentUsd)) {
        creator.manualAdjustmentUsd = Number(updates.manualAdjustmentUsd.toFixed(2));
      }
      if (updates.accountStatus === 'active' || updates.accountStatus === 'suspended') {
        creator.accountStatus = updates.accountStatus;
      }
      if (updates.adminDashboardNote !== undefined) {
        creator.adminDashboardNote = updates.adminDashboardNote || undefined;
      }
      if (updates.stageName) creator.stageName = updates.stageName;
      if (updates.fullName) creator.fullName = updates.fullName;
      if (updates.email) creator.email = updates.email.toLowerCase();
      if (updates.country !== undefined) creator.country = updates.country;
      if (updates.city !== undefined) creator.city = updates.city;
      if (updates.whatsapp !== undefined) creator.whatsapp = updates.whatsapp;
      if (updates.bio !== undefined) creator.bio = updates.bio;
      if (updates.platforms !== undefined) creator.platforms = updates.platforms;
      if (updates.categories !== undefined) creator.categories = updates.categories;
      if (updates.languages !== undefined) creator.languages = updates.languages;
      if (updates.profileLinks !== undefined) creator.profileLinks = updates.profileLinks;
      if (updates.payoutMethod !== undefined) creator.payoutMethod = updates.payoutMethod;
      if (updates.payoutDetails !== undefined) creator.payoutDetails = updates.payoutDetails;
      writeLocalDb(db);
      return creator;
    });
  }

  if (!updatedRecord) return null;

  const community = await getCommunityState();
  const prevMeta = community.profilesMeta[creatorId] || {};
  let metaDirty = false;
  const nextMeta = { ...prevMeta };

  if (updates.bio !== undefined) {
    nextMeta.bio = updates.bio;
    metaDirty = true;
  }
  if (updates.slideVerificationStatus && ['pending', 'approved', 'rejected'].includes(updates.slideVerificationStatus)) {
    nextMeta.slideVerificationStatus = updates.slideVerificationStatus;
    nextMeta.isVerified = updates.slideVerificationStatus === 'approved';
    nextMeta.verifiedAt =
      updates.slideVerificationStatus === 'approved'
        ? prevMeta.verifiedAt || new Date().toISOString()
        : undefined;
    metaDirty = true;
  }
  if (updates.verificationNote !== undefined) {
    nextMeta.verificationNote = updates.verificationNote || undefined;
    metaDirty = true;
  }
  if (metaDirty) {
    community.profilesMeta[creatorId] = nextMeta;
    await saveCommunityState(community);
  }

  return enrichCreatorProfile(
    { ...updatedRecord, photoUrl: sanitizeCreatorProfile(updatedRecord).photoUrl },
    community,
  );
}

export async function adminReviewCreatorVerification(
  creatorId: string,
  decision: {
    status: SlideVerificationStatus;
    note?: string;
  },
) {
  const db = await readDb();
  const account = db.creator_accounts.find((c) => c.id === creatorId);
  if (!account) return null;

  // Approving a creator onto the slide also ensures account access is active.
  let activeAccount = account;
  if (decision.status === 'approved' && (account.accountStatus || 'active') === 'suspended') {
    const reactivated = await adminUpdateCreatorAccount(creatorId, { accountStatus: 'active' });
    if (reactivated) {
      activeAccount = { ...account, accountStatus: 'active' };
    }
  }

  const community = await getCommunityState();
  const prevMeta = community.profilesMeta[creatorId] || {};
  const isApproved = decision.status === 'approved';
  community.profilesMeta[creatorId] = {
    ...prevMeta,
    handle: prevMeta.handle || normalizeHandle('', activeAccount.stageName || activeAccount.fullName, activeAccount.referenceId),
    bio: prevMeta.bio !== undefined ? prevMeta.bio : activeAccount.bio,
    photoUrl: prevMeta.photoUrl || sanitizeCreatorProfile(activeAccount).photoUrl,
    slideVerificationStatus: decision.status,
    isVerified: isApproved,
    verifiedAt: isApproved ? prevMeta.verifiedAt || new Date().toISOString() : undefined,
    verificationNote: decision.note !== undefined ? decision.note || undefined : prevMeta.verificationNote,
  };
  await saveCommunityState(community);

  return enrichCreatorProfile(
    { ...activeAccount, photoUrl: sanitizeCreatorProfile(activeAccount).photoUrl },
    community,
  );
}

export async function adminUpdateArtistAccount(
  artistId: string,
  updates: {
    accountStatus?: 'active' | 'suspended';
    adminDashboardNote?: string;
    stageName?: string;
    artistName?: string;
    email?: string;
    country?: string;
    phoneOrWhatsapp?: string;
    socialLinks?: string;
  },
) {
  const repo = await getRepo();
  if (repo) {
    const patch: Record<string, unknown> = {};
    if (updates.accountStatus === 'active' || updates.accountStatus === 'suspended') {
      patch.account_status = updates.accountStatus;
    }
    if (updates.adminDashboardNote !== undefined) {
      patch.admin_dashboard_note = updates.adminDashboardNote || null;
    }
    if (updates.stageName) patch.stage_name = updates.stageName;
    if (updates.artistName) patch.artist_name = updates.artistName;
    if (updates.email) patch.email = updates.email.toLowerCase();
    if (updates.country !== undefined) patch.country = updates.country;
    if (updates.phoneOrWhatsapp !== undefined) patch.phone_or_whatsapp = updates.phoneOrWhatsapp;
    if (updates.socialLinks !== undefined) patch.social_links = updates.socialLinks;
    const updated = await repo.updateArtistAccount(artistId, patch);
    return updated ? sanitizeArtistProfile(updated) : null;
  }

  return enqueueMutation(async () => {
    const db = readLocalDb();
    const artist = db.artist_accounts.find((a) => a.id === artistId);
    if (!artist) return null;
    if (updates.accountStatus === 'active' || updates.accountStatus === 'suspended') {
      artist.accountStatus = updates.accountStatus;
    }
    if (updates.adminDashboardNote !== undefined) {
      artist.adminDashboardNote = updates.adminDashboardNote || undefined;
    }
    if (updates.stageName) artist.stageName = updates.stageName;
    if (updates.artistName) artist.artistName = updates.artistName;
    if (updates.email) artist.email = updates.email.toLowerCase();
    if (updates.country !== undefined) artist.country = updates.country;
    if (updates.phoneOrWhatsapp !== undefined) artist.phoneOrWhatsapp = updates.phoneOrWhatsapp;
    if (updates.socialLinks !== undefined) artist.socialLinks = updates.socialLinks;
    writeLocalDb(db);
    return sanitizeArtistProfile(artist);
  });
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

export async function reviewWithdrawalRequest(
  withdrawalId: string,
  decision: {
    status: WithdrawalStatus;
    adminNote?: string;
    transactionRef?: string;
  },
): Promise<WithdrawalRequestRecord | null> {
  const db = await readDb();
  const target = db.withdrawal_requests.find((w) => w.id === withdrawalId);
  if (!target) return null;
  const creator = db.creator_accounts.find((c) => c.id === target.creatorId);

  const repo = await getRepo();
  if (repo) {
    let payoutRecorded = Boolean(target.payoutRecorded);
    if (decision.status === 'completed' && !payoutRecorded && creator) {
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
    } else if (decision.status !== 'completed' && payoutRecorded && creator) {
      await repo.updateCreatorAccount(creator.id, {
        paid_out_usd: Number(Math.max(0, creator.paidOutUsd - target.amountUsd).toFixed(2)),
      });
      await repo.deletePayoutByReference(target.referenceId);
      payoutRecorded = false;
    }

    return repo.updateWithdrawalRequest(withdrawalId, {
      status: decision.status,
      admin_note: decision.adminNote !== undefined ? decision.adminNote || null : target.adminNote || null,
      transaction_ref:
        decision.transactionRef !== undefined
          ? decision.transactionRef || null
          : target.transactionRef || null,
      payout_recorded: payoutRecorded,
    });
  }

  return enqueueMutation(async () => {
    const local = readLocalDb();
    const row = local.withdrawal_requests.find((w) => w.id === withdrawalId);
    if (!row) return null;
    const localCreator = local.creator_accounts.find((c) => c.id === row.creatorId);

    row.status = decision.status;
    if (decision.adminNote !== undefined) row.adminNote = decision.adminNote || undefined;
    if (decision.transactionRef !== undefined) {
      row.transactionRef = decision.transactionRef || undefined;
    }
    row.updatedAt = new Date().toISOString();

    if (decision.status === 'completed' && !row.payoutRecorded && localCreator) {
      localCreator.paidOutUsd = Number((localCreator.paidOutUsd + row.amountUsd).toFixed(2));
      local.payouts.push({
        id: crypto.randomUUID(),
        referenceId: row.referenceId,
        creatorId: localCreator.id,
        creatorStageName: localCreator.stageName,
        amountUsd: row.amountUsd,
        payoutDateLabel: row.payoutCycleLabel || getNext26thPayoutInfo().nextPayoutLabel,
        method: formatWithdrawalMethodSummary(row),
        status: 'paid',
        createdAt: new Date().toISOString(),
      });
      row.payoutRecorded = true;
    } else if (decision.status !== 'completed' && row.payoutRecorded && localCreator) {
      localCreator.paidOutUsd = Number(Math.max(0, localCreator.paidOutUsd - row.amountUsd).toFixed(2));
      local.payouts = local.payouts.filter((p) => p.referenceId !== row.referenceId);
      row.payoutRecorded = false;
    }

    writeLocalDb(local);
    return row;
  });
}

export async function recordMonthlyPayoutForCreator(creatorId: string) {
  const [db, community, packagesState] = await Promise.all([
    readDb(),
    getCommunityState(),
    getPackagesState(),
  ]);
  const creator = db.creator_accounts.find((c) => c.id === creatorId);
  if (!creator) return null;

  const pkg = resolveUserPackageSummary(packagesState, community, creator.id);
  const creatorPosts = db.creator_posts.filter((p) => p.creatorId === creatorId);
  const balances = computeCreatorBalances(
    creator,
    creatorPosts,
    db.withdrawal_requests,
    pkg.platformFeePercent,
  );
  const amountDue = balances.availableToWithdrawUsd;
  if (amountDue <= 0) {
    throw new Error('No available unpaid balance due for this creator.');
  }

  const now = new Date();
  const monthYear = now.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

  const basePayout: Omit<PayoutRecord, 'id' | 'createdAt'> = {
    referenceId: makeRef('PAY'),
    creatorId: creator.id,
    creatorStageName: creator.stageName,
    amountUsd: amountDue,
    payoutDateLabel: `26 ${monthYear}`,
    method: `${creator.payoutMethod || 'Mobile Money'}: ${creator.payoutDetails || creator.whatsapp}`,
    status: 'paid',
  };

  const repo = await getRepo();
  if (repo) {
    await repo.updateCreatorAccount(creator.id, {
      paid_out_usd: Number((creator.paidOutUsd + amountDue).toFixed(2)),
    });
    return repo.insertPayout(basePayout);
  }

  return enqueueMutation(async () => {
    const local = readLocalDb();
    const localCreator = local.creator_accounts.find((c) => c.id === creatorId);
    if (!localCreator) return null;
    const payout: PayoutRecord = {
      id: crypto.randomUUID(),
      ...basePayout,
      createdAt: now.toISOString(),
    };
    localCreator.paidOutUsd = Number((localCreator.paidOutUsd + amountDue).toFixed(2));
    local.payouts.push(payout);
    writeLocalDb(local);
    return payout;
  });
}

// ---------- OTHER PUBLIC INQUIRIES ----------

export async function createCollaborationRequest(input: {
  creatorId: string;
  creatorName: string;
  requesterName: string;
  requesterEmail: string;
  requesterOrganization: string;
  country: string;
  collaborationFormat: string;
  campaignBrief: string;
  proposedTimeline: string;
  proposedBudget: string;
}): Promise<{ referenceId: string; createdAt: string }> {
  const now = new Date().toISOString();
  const referenceId = makeRef('COL');
  const repo = await getRepo();
  if (repo) {
    await repo.insertGeneric('collaboration_requests', {
      reference_id: referenceId,
      creator_id: input.creatorId,
      creator_name: input.creatorName,
      requester_name: input.requesterName,
      requester_email: input.requesterEmail,
      requester_organization: input.requesterOrganization,
      country: input.country,
      collaboration_format: input.collaborationFormat,
      campaign_brief: input.campaignBrief,
      proposed_timeline: input.proposedTimeline,
      proposed_budget: input.proposedBudget,
      status: 'pending_review',
    });
    return { referenceId, createdAt: now };
  }
  return enqueueMutation(async () => {
    const db = readLocalDb();
    db.collaboration_requests.push({
      id: crypto.randomUUID(),
      referenceId,
      ...input,
      status: 'pending_review',
      createdAt: now,
    });
    writeLocalDb(db);
    return { referenceId, createdAt: now };
  });
}

export async function createIndustryPartnerInquiry(input: {
  organizationName: string;
  website: string;
  contactPerson: string;
  email: string;
  country: string;
  organizationType: string;
  proposedCollaboration: string;
  additionalInfo: string;
}): Promise<{ referenceId: string; createdAt: string }> {
  const now = new Date().toISOString();
  const referenceId = makeRef('PRT');
  const repo = await getRepo();
  if (repo) {
    await repo.insertGeneric('industry_partners', {
      reference_id: referenceId,
      organization_name: input.organizationName,
      website: input.website,
      contact_person: input.contactPerson,
      email: input.email,
      country: input.country,
      organization_type: input.organizationType,
      proposed_collaboration: input.proposedCollaboration,
      additional_info: input.additionalInfo,
      status: 'pending_review',
    });
    return { referenceId, createdAt: now };
  }
  return enqueueMutation(async () => {
    const db = readLocalDb();
    db.industry_partners.push({
      id: crypto.randomUUID(),
      referenceId,
      ...input,
      status: 'pending_review',
      createdAt: now,
    });
    writeLocalDb(db);
    return { referenceId, createdAt: now };
  });
}

export async function createSponsorshipInquiry(input: {
  companyName: string;
  contactPerson: string;
  email: string;
  country: string;
  programme: string;
  proposedBudget: string;
  message: string;
}): Promise<{ referenceId: string; createdAt: string }> {
  const now = new Date().toISOString();
  const referenceId = makeRef('SPN');
  const repo = await getRepo();
  if (repo) {
    await repo.insertGeneric('sponsorship_inquiries', {
      reference_id: referenceId,
      company_name: input.companyName,
      contact_person: input.contactPerson,
      email: input.email,
      country: input.country,
      programme: input.programme,
      proposed_budget: input.proposedBudget,
      message: input.message,
      status: 'pending_review',
    });
    return { referenceId, createdAt: now };
  }
  return enqueueMutation(async () => {
    const db = readLocalDb();
    db.sponsorship_inquiries.push({
      id: crypto.randomUUID(),
      referenceId,
      ...input,
      status: 'pending_review',
      createdAt: now,
    });
    writeLocalDb(db);
    return { referenceId, createdAt: now };
  });
}

export async function createContactMessage(input: {
  inquiryType: string;
  fullName: string;
  email: string;
  organizationOrRole: string;
  whatsapp?: string;
  subject: string;
  message: string;
}): Promise<{ referenceId: string; createdAt: string }> {
  const now = new Date().toISOString();
  const referenceId = makeRef('MSG');
  const repo = await getRepo();
  if (repo) {
    await repo.insertGeneric('contact_messages', {
      reference_id: referenceId,
      inquiry_type: input.inquiryType,
      full_name: input.fullName,
      email: input.email,
      organization_or_role: input.organizationOrRole,
      whatsapp: input.whatsapp || null,
      subject: input.subject,
      message: input.message,
      status: 'received',
    });
    return { referenceId, createdAt: now };
  }
  return enqueueMutation(async () => {
    const db = readLocalDb();
    db.contact_messages.push({
      id: crypto.randomUUID(),
      referenceId,
      ...input,
      status: 'received',
      createdAt: now,
    });
    writeLocalDb(db);
    return { referenceId, createdAt: now };
  });
}

// ---------- COMMUNITY (TIKTOK PROFILES, FOLLOW, CHAT), AFFILIATION & PASSWORD RESET ----------

export async function getCommunityUsers(viewerId?: string, query?: string) {
  const [db, community, packagesState] = await Promise.all([
    readCommunityDb(),
    getCommunityState(),
    getPackagesState(),
  ]);
  return buildCommunityUsersList(db, community, viewerId, query, packagesState);
}

export async function getCommunityUserProfile(targetId: string, viewerId?: string) {
  const [db, community, packagesState] = await Promise.all([
    readCommunityDb(),
    getCommunityState(),
    getPackagesState(),
  ]);
  return buildCommunityUserDetail(db, community, targetId, viewerId, packagesState);
}

export async function toggleCommunityFollow(followerId: string, targetId: string) {
  if (!followerId || !targetId || followerId === targetId) {
    throw new Error('You cannot follow your own account.');
  }
  const [db, community] = await Promise.all([readCommunityDb(), getCommunityState()]);
  const target = findCommunityUserAccount(db, targetId);
  if (!target) {
    throw new Error('User profile not found.');
  }

  const idx = community.follows.findIndex(
    (f) => f.followerId === followerId && f.followingId === targetId,
  );
  let following: boolean;
  if (idx >= 0) {
    community.follows.splice(idx, 1);
    following = false;
  } else {
    community.follows.push({
      followerId,
      followingId: targetId,
      createdAt: new Date().toISOString(),
    });
    following = true;
  }

  await saveCommunityState(community);
  const followersCount = community.follows.filter((f) => f.followingId === targetId).length;
  const followingCount = community.follows.filter((f) => f.followerId === targetId).length;
  return { following, followersCount, followingCount };
}

export async function getUserMessageThreads(viewerId: string) {
  const [db, community] = await Promise.all([readCommunityDb(), getCommunityState()]);
  return getDirectMessageThreads(db, community, viewerId);
}

export async function getUserThreadWithPeer(viewerId: string, peerId: string) {
  const [db, community, packagesState] = await Promise.all([
    readCommunityDb(),
    getCommunityState(),
    getPackagesState(),
  ]);
  const detail = buildCommunityUserDetail(db, community, peerId, viewerId, packagesState);
  if (!detail) return null;

  let changed = false;
  const nowIso = new Date().toISOString();
  const messages = community.messages
    .filter(
      (m) =>
        (m.senderId === viewerId && m.recipientId === peerId) ||
        (m.senderId === peerId && m.recipientId === viewerId),
    )
    .map((m) => {
      if (m.senderId === peerId && m.recipientId === viewerId && !m.readAt) {
        changed = true;
        return { ...m, readAt: nowIso };
      }
      return m;
    })
    .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));

  if (changed) {
    community.messages = community.messages.map((m) =>
      m.senderId === peerId && m.recipientId === viewerId && !m.readAt
        ? { ...m, readAt: nowIso }
        : m,
    );
    await saveCommunityState(community);
  }

  const chatAccess = getChatPairAccess(community, viewerId, peerId, packagesState);
  return { peer: detail.user, messages, chatAccess };
}

export async function sendUserDirectMessage(senderId: string, recipientId: string, text: string) {
  if (!senderId || !recipientId || senderId === recipientId) {
    throw new Error('Select another member to message.');
  }
  const cleanMsg = text.trim().slice(0, 1500);
  if (!cleanMsg) {
    throw new Error('Message text cannot be empty.');
  }

  const [db, community, packagesState] = await Promise.all([
    readCommunityDb(),
    getCommunityState(),
    getPackagesState(),
  ]);
  const sender = findCommunityUserAccount(db, senderId);
  const recipient = findCommunityUserAccount(db, recipientId);
  if (!sender || !recipient) {
    throw new Error('Recipient account not found.');
  }

  const chatAccess = getChatPairAccess(community, senderId, recipientId, packagesState);
  if (!chatAccess.allowed) {
    const err = new Error(
      chatAccess.status === 'pending_admin'
        ? `Your package upgrade payment ($${chatAccess.feeUsd.toFixed(2)}) is awaiting Admin verification. Open Chat unlocks immediately after approval.`
        : 'Direct 1-on-1 chat is closed on the Free tier. Choose a Paid Package to unlock open chat with all creators & artists and keep 100% earnings.',
    ) as Error & {
      statusCode?: number;
      requiresPackageUpgrade?: boolean;
      chatAccess?: typeof chatAccess;
    };
    err.statusCode = 402;
    err.requiresPackageUpgrade = true;
    err.chatAccess = chatAccess;
    throw err;
  }

  const msg = {
    id: crypto.randomUUID(),
    senderId,
    recipientId,
    text: cleanMsg,
    createdAt: new Date().toISOString(),
  };

  community.messages.push(msg);
  if (community.messages.length > 5000) {
    community.messages = community.messages.slice(-5000);
  }
  await saveCommunityState(community);
  return msg;
}

export async function deleteUserDirectMessage(actorId: string, messageId: string) {
  const community = await getCommunityState();
  const { deleted } = deleteMessageFromCommunity(community, actorId, messageId);
  if (!deleted) return false;
  await saveCommunityState(community);
  return true;
}

export async function clearUserMessageThread(actorId: string, peerId: string) {
  const community = await getCommunityState();
  const { removedCount } = clearThreadFromCommunity(community, actorId, peerId);
  if (removedCount > 0) {
    await saveCommunityState(community);
  }
  return { removedCount };
}

export async function getChatPaymentInfo(viewerId?: string, targetUserId?: string) {
  const [community, packagesState] = await Promise.all([getCommunityState(), getPackagesState()]);
  const instructions = packagesState.paymentInstructions || community.chatPaymentInstructions || DEFAULT_CHAT_PAYMENT_INSTRUCTIONS;
  const pairAccess =
    viewerId && targetUserId ? getChatPairAccess(community, viewerId, targetUserId, packagesState) : null;
  const myRequests = viewerId
    ? (community.chatUnlockRequests || []).filter((r) => r.requesterId === viewerId)
    : [];
  return { instructions, pairAccess, myRequests };
}

export async function submitChatUnlockPayment(input: {
  requesterId: string;
  targetUserId: string;
  method: WithdrawalMethod;
  paymentDetails: WithdrawalPaymentDetails;
  transactionRef?: string;
  payerNote?: string;
}): Promise<ChatUnlockRequestRecord> {
  const [db, community] = await Promise.all([readCommunityDb(), getCommunityState()]);
  const requester = findCommunityUserAccount(db, input.requesterId);
  const target = findCommunityUserAccount(db, input.targetUserId);
  if (!requester || !target) {
    throw new Error('Member account not found or suspended.');
  }
  if (requester.id === target.id) {
    throw new Error('You do not need to unlock chat with yourself.');
  }
  const access = getChatPairAccess(community, requester.id, target.id);
  if (access.allowed) {
    throw new Error('Chat with this member is already unlocked.');
  }
  if (access.status === 'pending_admin') {
    throw new Error('You already have a pending chat membership payment awaiting Admin approval.');
  }

  const record = createChatUnlockRequestRecord({
    requesterId: requester.id,
    requesterRole: requester.role,
    requesterName: requester.stageName,
    targetUserId: target.id,
    targetRole: target.role,
    targetName: target.stageName,
    amountUsd: access.feeUsd,
    method: input.method,
    paymentDetails: input.paymentDetails,
    transactionRef: input.transactionRef,
    payerNote: input.payerNote,
  });

  if (!Array.isArray(community.chatUnlockRequests)) {
    community.chatUnlockRequests = [];
  }
  community.chatUnlockRequests.push(record);
  await saveCommunityState(community);
  return record;
}

export async function reviewChatUnlockRequest(
  id: string,
  decision: { status: ChatUnlockStatus; adminNote?: string },
): Promise<ChatUnlockRequestRecord | null> {
  const community = await getCommunityState();
  const list = Array.isArray(community.chatUnlockRequests) ? community.chatUnlockRequests : [];
  const row = list.find((r) => r.id === id);
  if (!row) return null;
  row.status = decision.status;
  if (decision.adminNote !== undefined) row.adminNote = decision.adminNote || undefined;
  row.updatedAt = new Date().toISOString();
  community.chatUnlockRequests = list;
  await saveCommunityState(community);
  return row;
}

export async function updateChatPaymentInstructions(instructions: string) {
  const community = await getCommunityState();
  community.chatPaymentInstructions =
    instructions.trim() || DEFAULT_CHAT_PAYMENT_INSTRUCTIONS;
  await saveCommunityState(community);
  return community.chatPaymentInstructions;
}

export async function getUserAffiliationDashboard(userId: string) {
  const [db, affiliation] = await Promise.all([readCommunityDb(), getAffiliationState()]);
  const account = findCommunityUserAccount(db, userId);
  if (!account) return null;
  return buildAffiliationDashboard(db, affiliation, userId, account.referenceId);
}

export async function createUserAffiliationWithdrawal(input: {
  userId: string;
  amountUsd: number;
  method: WithdrawalMethod;
  paymentDetails: WithdrawalPaymentDetails;
  note?: string;
}): Promise<AffiliationWithdrawalRecord> {
  const [db, affiliation] = await Promise.all([readDb(), getAffiliationState()]);
  const account = findCommunityUserAccount(db, input.userId);
  if (!account) {
    throw new Error('Account not found or suspended.');
  }

  const summary = buildAffiliationDashboard(db, affiliation, input.userId, account.referenceId);
  const roundedAmount = Number(input.amountUsd.toFixed(2));
  if (!Number.isFinite(roundedAmount) || roundedAmount <= 0) {
    throw new Error('Enter any withdrawal amount greater than $0.00.');
  }
  if (roundedAmount > summary.availableBalanceUsd) {
    throw new Error(
      `Requested amount ($${roundedAmount.toFixed(2)}) exceeds your available affiliation bonus ($${summary.availableBalanceUsd.toFixed(2)}).`,
    );
  }

  const record = createAffWithdrawalRecord({
    userId: account.id,
    userRole: account.role,
    stageName: account.stageName,
    email: account.email,
    amountUsd: roundedAmount,
    method: input.method,
    paymentDetails: input.paymentDetails,
    note: input.note,
  });

  affiliation.withdrawals.push(record);
  await saveAffiliationState(affiliation);
  return record;
}

export async function reviewAffiliationWithdrawal(
  id: string,
  decision: {
    status: WithdrawalStatus;
    adminNote?: string;
    transactionRef?: string;
  },
): Promise<AffiliationWithdrawalRecord | null> {
  const affiliation = await getAffiliationState();
  const row = affiliation.withdrawals.find((w) => w.id === id);
  if (!row) return null;
  row.status = decision.status;
  if (decision.adminNote !== undefined) row.adminNote = decision.adminNote || undefined;
  if (decision.transactionRef !== undefined) row.transactionRef = decision.transactionRef || undefined;
  row.updatedAt = new Date().toISOString();
  await saveAffiliationState(affiliation);
  return row;
}

export async function requestOfficialPasswordReset(input: {
  email: string;
  role: 'creator' | 'artist';
  resendApiKey?: string;
  fromEmail?: string;
  appUrl?: string;
  pepper: string;
}) {
  if (!input.resendApiKey || !input.resendApiKey.trim()) {
    throw new Error(
      'Official email password recovery requires RESEND_API_KEY to be configured on the server. Please contact VYBZ Admin.',
    );
  }

  const normalizedEmail = input.email.trim().toLowerCase();
  const db = await readDb();
  const account =
    input.role === 'creator'
      ? db.creator_accounts.find((c) => c.email.toLowerCase() === normalizedEmail)
      : db.artist_accounts.find((a) => a.email.toLowerCase() === normalizedEmail);

  if (!account) {
    return;
  }

  const code = generateSixDigitCode();
  const codeHash = await hashPasswordResetCode(normalizedEmail, input.role, code, input.pepper);
  const now = Date.now();
  const resets = normalizePasswordResets(
    await getSettingJson<PasswordResetRecord[]>('vybz_password_resets', []),
  ).filter((r) => Date.parse(r.expiresAt) > now && !(r.email === normalizedEmail && r.role === input.role));

  resets.push({
    id: crypto.randomUUID(),
    email: normalizedEmail,
    role: input.role,
    codeHash,
    expiresAt: new Date(now + 15 * 60 * 1000).toISOString(),
    attempts: 0,
    createdAt: new Date(now).toISOString(),
  });

  await saveSettingJson('vybz_password_resets', resets);

  await sendPasswordResetEmailViaResend({
    resendApiKey: input.resendApiKey.trim(),
    fromEmail: (input.fromEmail || 'VYBZ NETWORK <noreply@vybznetwork.com>').trim(),
    toEmail: account.email,
    recipientName: account.stageName,
    role: input.role,
    code,
    appUrl: input.appUrl,
  });
}

export async function completeOfficialPasswordReset(input: {
  email: string;
  role: 'creator' | 'artist';
  code: string;
  newPassword: string;
  pepper: string;
}) {
  const normalizedEmail = input.email.trim().toLowerCase();
  const resets = normalizePasswordResets(
    await getSettingJson<PasswordResetRecord[]>('vybz_password_resets', []),
  );
  const entry = resets.find(
    (r) => r.email === normalizedEmail && r.role === input.role && !r.usedAt,
  );
  if (!entry) {
    throw new Error('No active reset request found. Please request a new code.');
  }
  if (Date.parse(entry.expiresAt) <= Date.now()) {
    throw new Error('Verification code has expired. Please request a new code.');
  }
  if (entry.attempts >= 5) {
    throw new Error('Too many invalid attempts. Please request a new code.');
  }

  const submittedHash = await hashPasswordResetCode(
    normalizedEmail,
    input.role,
    input.code,
    input.pepper,
  );
  if (!timingSafeCompareStrings(submittedHash, entry.codeHash)) {
    entry.attempts += 1;
    await saveSettingJson('vybz_password_resets', resets);
    throw new Error('Invalid verification code. Please check your email and try again.');
  }

  entry.usedAt = new Date().toISOString();
  await saveSettingJson('vybz_password_resets', resets);

  const { hash, salt } = hashPassword(input.newPassword);
  const db = await readDb();
  const repo = await getRepo();

  if (input.role === 'creator') {
    const account = db.creator_accounts.find((c) => c.email.toLowerCase() === normalizedEmail);
    if (!account) throw new Error('Account not found.');
    if (repo) {
      await repo.updateCreatorAccount(account.id, { password_hash: hash, password_salt: salt });
      return;
    }
    await enqueueMutation(async () => {
      const local = readLocalDb();
      const target = local.creator_accounts.find((c) => c.id === account.id);
      if (target) {
        target.passwordHash = hash;
        target.passwordSalt = salt;
        writeLocalDb(local);
      }
    });
  } else {
    const account = db.artist_accounts.find((a) => a.email.toLowerCase() === normalizedEmail);
    if (!account) throw new Error('Account not found.');
    if (repo) {
      await repo.updateArtistAccount(account.id, { password_hash: hash, password_salt: salt });
      return;
    }
    await enqueueMutation(async () => {
      const local = readLocalDb();
      const target = local.artist_accounts.find((a) => a.id === account.id);
      if (target) {
        target.passwordHash = hash;
        target.passwordSalt = salt;
        writeLocalDb(local);
      }
    });
  }
}

export async function adminSetUserPassword(
  role: 'creator' | 'artist',
  id: string,
  newPassword: string,
): Promise<boolean> {
  const { hash, salt } = hashPassword(newPassword);
  const repo = await getRepo();
  if (repo) {
    if (role === 'creator') {
      return Boolean(
        await repo.updateCreatorAccount(id, { password_hash: hash, password_salt: salt }),
      );
    }
    return Boolean(await repo.updateArtistAccount(id, { password_hash: hash, password_salt: salt }));
  }

  return enqueueMutation(async () => {
    const local = readLocalDb();
    if (role === 'creator') {
      const target = local.creator_accounts.find((c) => c.id === id);
      if (!target) return false;
      target.passwordHash = hash;
      target.passwordSalt = salt;
      writeLocalDb(local);
      return true;
    }
    const target = local.artist_accounts.find((a) => a.id === id);
    if (!target) return false;
    target.passwordHash = hash;
    target.passwordSalt = salt;
    writeLocalDb(local);
    return true;
  });
}

// ---------- 4-TIER PACKAGES, 35% FEE CUT & OPEN CHAT MANAGEMENT ----------

export async function getPublicPackagesData(viewerId?: string) {
  const [packagesState, community] = await Promise.all([
    getPackagesState(),
    getCommunityState(),
  ]);
  return {
    plans: packagesState.plans,
    paymentInstructions: packagesState.paymentInstructions,
    paymentMethods: packagesState.paymentMethods || [],
    myPackage: viewerId ? resolveUserPackageSummary(packagesState, community, viewerId) : null,
  };
}

export async function selectFreePackageForUser(userId: string) {
  const [db, community, packagesState] = await Promise.all([
    readCommunityDb(),
    getCommunityState(),
    getPackagesState(),
  ]);
  const account = findCommunityUserAccount(db, userId);
  if (!account) {
    throw new Error('Member account not found or suspended.');
  }

  const freePlan = packagesState.plans.find((p) => p.id === 'free');
  if (!freePlan || !freePlan.isActive) {
    throw new Error('The Free tier is currently disabled by Admin. Please choose a Paid package.');
  }

  const prevMeta = community.profilesMeta[userId] || {};
  community.profilesMeta[userId] = {
    ...prevMeta,
    selectedPackageId: 'free',
    packageActivatedAt: new Date().toISOString(),
  };
  await saveCommunityState(community);

  return resolveUserPackageSummary(packagesState, community, userId);
}

export async function submitPackageUpgradeOrder(input: {
  userId: string;
  packageId: PackageTierId;
  method: PackagePaymentMethod;
  paymentDetails: PackagePaymentDetails;
  customAmountUsd?: number;
  transactionRef?: string;
  payerNote?: string;
}): Promise<PackageOrderRecord> {
  const [db, community, packagesState] = await Promise.all([
    readCommunityDb(),
    getCommunityState(),
    getPackagesState(),
  ]);
  const account = findCommunityUserAccount(db, input.userId);
  if (!account) {
    throw new Error('Member account not found or suspended.');
  }

  const plan = packagesState.plans.find((p) => p.id === input.packageId);
  if (!plan || !plan.isActive || plan.id === 'free') {
    throw new Error('Please choose a valid active Paid or Custom package.');
  }

  const isCustomAmount = Boolean(
    (plan.isCustomQuote || plan.priceUsd <= 0) &&
      typeof input.customAmountUsd === 'number' &&
      Number.isFinite(input.customAmountUsd) &&
      input.customAmountUsd > 0,
  );
  const amountUsd = isCustomAmount
    ? Number(Math.min(100000, input.customAmountUsd!).toFixed(2))
    : plan.priceUsd;
  if (amountUsd <= 0) {
    throw new Error(`Please enter your proposed USD amount for ${plan.name}.`);
  }

  const alreadyPending = packagesState.orders.find(
    (o) =>
      o.userId === account.id &&
      o.packageId === plan.id &&
      o.status === 'pending_admin',
  );
  if (alreadyPending) {
    throw new Error(
      `You already have a pending upgrade payment (${alreadyPending.referenceId}) for ${plan.name} awaiting Admin confirmation.`,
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
    method: input.method,
    paymentDetails: input.paymentDetails,
    transactionRef: input.transactionRef || undefined,
    payerNote: input.payerNote || undefined,
    status: 'pending_admin',
    createdAt: new Date().toISOString(),
  };

  packagesState.orders.push(order);
  if (packagesState.orders.length > 2000) {
    packagesState.orders = packagesState.orders.slice(-2000);
  }
  await savePackagesState(packagesState);
  return order;
}

export async function adminUpdatePackageConfig(input: {
  plans?: Partial<PackagePlanRecord>[];
  paymentInstructions?: string;
  paymentMethods?: Partial<PackagePaymentMethodConfig>[];
}) {
  const packagesState = await getPackagesState();
  packagesState.schemaVersion = CURRENT_PACKAGES_SCHEMA_VERSION;
  if (Array.isArray(input.plans) && input.plans.length > 0) {
    const merged = packagesState.plans.map((existing) => {
      const incoming = input.plans!.find((p) => p && p.id === existing.id);
      return incoming ? { ...existing, ...incoming, id: existing.id } : existing;
    });
    packagesState.plans = normalizePackagePlans(merged, false);
  }
  if (typeof input.paymentInstructions === 'string') {
    packagesState.paymentInstructions = input.paymentInstructions.trim() || packagesState.paymentInstructions;
  }
  if (Array.isArray(input.paymentMethods)) {
    packagesState.paymentMethods = normalizePackagePaymentMethods(input.paymentMethods);
  }
  await savePackagesState(packagesState);
  return packagesState;
}

export async function adminReviewPackageOrder(
  orderId: string,
  decision: { status: PackageOrderStatus; adminNote?: string },
) {
  const packagesState = await getPackagesState();
  const order = packagesState.orders.find((o) => o.id === orderId);
  if (!order) return null;

  order.status = decision.status;
  if (decision.adminNote !== undefined) order.adminNote = decision.adminNote || undefined;
  order.updatedAt = new Date().toISOString();
  await savePackagesState(packagesState);

  if (decision.status === 'approved') {
    const community = await getCommunityState();
    const prevMeta = community.profilesMeta[order.userId] || {};
    community.profilesMeta[order.userId] = {
      ...prevMeta,
      selectedPackageId: order.packageId,
      packageActivatedAt: new Date().toISOString(),
      chatOverrideMode: prevMeta.chatOverrideMode === 'locked' ? 'auto' : prevMeta.chatOverrideMode,
    };
    await saveCommunityState(community);
  }

  return order;
}

export async function adminUpdateUserPackageControl(
  role: 'creator' | 'artist',
  userId: string,
  updates: {
    packageId?: PackageTierId | null;
    chatOverrideMode?: PackageChatOverrideMode;
    platformFeeOverridePercent?: number | null;
  },
) {
  const [db, community, packagesState] = await Promise.all([
    readDb(),
    getCommunityState(),
    getPackagesState(),
  ]);
  const exists =
    role === 'creator'
      ? db.creator_accounts.some((c) => c.id === userId)
      : db.artist_accounts.some((a) => a.id === userId);
  if (!exists) return null;

  const prevMeta = community.profilesMeta[userId] || {};
  const nextMeta = { ...prevMeta };

  if (updates.packageId !== undefined) {
    if (updates.packageId === null) {
      delete nextMeta.selectedPackageId;
      delete nextMeta.packageActivatedAt;
    } else if (isValidPackageTierId(updates.packageId)) {
      nextMeta.selectedPackageId = updates.packageId;
      nextMeta.packageActivatedAt = new Date().toISOString();
    }
  }

  if (
    updates.chatOverrideMode === 'auto' ||
    updates.chatOverrideMode === 'open' ||
    updates.chatOverrideMode === 'locked'
  ) {
    nextMeta.chatOverrideMode = updates.chatOverrideMode;
  }

  if (updates.platformFeeOverridePercent !== undefined) {
    if (updates.platformFeeOverridePercent === null) {
      delete nextMeta.platformFeeOverridePercent;
    } else if (
      typeof updates.platformFeeOverridePercent === 'number' &&
      Number.isFinite(updates.platformFeeOverridePercent) &&
      updates.platformFeeOverridePercent >= 0 &&
      updates.platformFeeOverridePercent <= 95
    ) {
      nextMeta.platformFeeOverridePercent = Number(updates.platformFeeOverridePercent.toFixed(2));
    }
  }

  community.profilesMeta[userId] = nextMeta;
  await saveCommunityState(community);

  return resolveUserPackageSummary(packagesState, community, userId);
}

// ---------- SOUND CAMPAIGNS ("WORK WITH ARTISTS"), TOP 20 LEADERBOARD & WINNERS ----------

export async function getPublicSoundCampaignsData(options?: {
  includeAllStatuses?: boolean;
  artistId?: string;
}) {
  const [db, soundHub] = await Promise.all([readDb(), getSoundHubState()]);
  return buildPublicSoundCampaigns(soundHub, db.creator_posts, options);
}

export async function createSoundCampaign(input: {
  artistId?: string;
  artistStageName: string;
  artistHandle?: string;
  title: string;
  soundTitle: string;
  soundUrl: string;
  coverImageUrl?: string;
  accentColor?: string;
  prizePoolUsd: number;
  endsAt: string;
  soundsCount?: number;
  requirements: string;
  inspirationNotes?: string;
  status?: SoundCampaignStatus;
  isFeatured?: boolean;
}) {
  const soundHub = await getSoundHubState();
  const nowIso = new Date().toISOString();
  const record: SoundCampaignRecord = {
    id: crypto.randomUUID(),
    referenceId: makeRef('SND'),
    artistId: input.artistId || undefined,
    artistStageName: input.artistStageName,
    artistHandle: input.artistHandle || undefined,
    title: input.title,
    soundTitle: input.soundTitle,
    soundUrl: input.soundUrl,
    coverImageUrl: input.coverImageUrl || undefined,
    accentColor:
      input.accentColor && /^#[0-9a-fA-F]{6}$/.test(input.accentColor)
        ? input.accentColor
        : '#3d281f',
    prizePoolUsd: Math.max(0, Number(input.prizePoolUsd.toFixed(2))),
    endsAt: input.endsAt,
    soundsCount:
      typeof input.soundsCount === 'number' && Number.isFinite(input.soundsCount)
        ? Math.max(1, Math.min(50, Math.floor(input.soundsCount)))
        : 1,
    requirements: input.requirements,
    inspirationNotes: input.inspirationNotes || undefined,
    status: input.status || 'pending_review',
    isFeatured: Boolean(input.isFeatured),
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  soundHub.campaigns.unshift(record);
  await saveSoundHubState(soundHub);
  return record;
}

export async function updateSoundCampaign(
  id: string,
  updates: Partial<{
    title: string;
    soundTitle: string;
    soundUrl: string;
    artistStageName: string;
    artistHandle: string;
    coverImageUrl: string;
    accentColor: string;
    prizePoolUsd: number;
    endsAt: string;
    soundsCount: number;
    requirements: string;
    inspirationNotes: string;
    status: SoundCampaignStatus;
    adminNote: string;
    isFeatured: boolean;
  }>,
) {
  const soundHub = await getSoundHubState();
  const target = soundHub.campaigns.find((c) => c.id === id);
  if (!target) return null;

  if (updates.title !== undefined) target.title = updates.title;
  if (updates.soundTitle !== undefined) target.soundTitle = updates.soundTitle;
  if (updates.soundUrl !== undefined) target.soundUrl = updates.soundUrl;
  if (updates.artistStageName !== undefined) target.artistStageName = updates.artistStageName;
  if (updates.artistHandle !== undefined) target.artistHandle = updates.artistHandle || undefined;
  if (updates.coverImageUrl !== undefined) target.coverImageUrl = updates.coverImageUrl || undefined;
  if (updates.accentColor && /^#[0-9a-fA-F]{6}$/.test(updates.accentColor)) {
    target.accentColor = updates.accentColor;
  }
  if (typeof updates.prizePoolUsd === 'number' && Number.isFinite(updates.prizePoolUsd)) {
    target.prizePoolUsd = Math.max(0, Number(updates.prizePoolUsd.toFixed(2)));
  }
  if (updates.endsAt !== undefined) target.endsAt = updates.endsAt;
  if (typeof updates.soundsCount === 'number' && Number.isFinite(updates.soundsCount)) {
    target.soundsCount = Math.max(1, Math.min(50, Math.floor(updates.soundsCount)));
  }
  if (updates.requirements !== undefined) target.requirements = updates.requirements;
  if (updates.inspirationNotes !== undefined) {
    target.inspirationNotes = updates.inspirationNotes || undefined;
  }
  if (updates.status !== undefined) target.status = updates.status;
  if (updates.adminNote !== undefined) target.adminNote = updates.adminNote || undefined;
  if (typeof updates.isFeatured === 'boolean') target.isFeatured = updates.isFeatured;
  target.updatedAt = new Date().toISOString();

  await saveSoundHubState(soundHub);
  return target;
}

export async function deleteSoundCampaign(id: string): Promise<boolean> {
  const soundHub = await getSoundHubState();
  const before = soundHub.campaigns.length;
  soundHub.campaigns = soundHub.campaigns.filter((c) => c.id !== id);
  if (soundHub.campaigns.length === before) return false;
  await saveSoundHubState(soundHub);
  return true;
}

export async function getLeaderboardTop20() {
  const [db, community, soundHub] = await Promise.all([
    readDb(),
    getCommunityState(),
    getSoundHubState(),
  ]);
  return buildTop20Leaderboard(db.creator_accounts, db.creator_posts, community, soundHub);
}

export async function getPublicWinners(includeUnpublished = false) {
  const soundHub = await getSoundHubState();
  return buildPublicWinnersList(soundHub, includeUnpublished);
}

export async function createWinnerPost(input: {
  creatorId?: string;
  creatorName: string;
  handle: string;
  photoUrl?: string;
  isVerified?: boolean;
  country: string;
  campaignTitle: string;
  soundTitle: string;
  videoUrl?: string;
  amountWonUsd: number;
  viewsCount: number;
  quote?: string;
  awardedAt?: string;
  isPublished?: boolean;
}) {
  const soundHub = await getSoundHubState();
  const nowIso = new Date().toISOString();
  const cleanHandle = input.handle.startsWith('@') ? input.handle : `@${input.handle}`;
  const record: WinnerPostRecord = {
    id: crypto.randomUUID(),
    referenceId: makeRef('WIN'),
    creatorId: input.creatorId || undefined,
    creatorName: input.creatorName,
    handle: cleanHandle,
    photoUrl: input.photoUrl || undefined,
    isVerified: Boolean(input.isVerified),
    country: input.country || 'Pan-Africa',
    campaignTitle: input.campaignTitle,
    soundTitle: input.soundTitle,
    videoUrl: input.videoUrl || undefined,
    amountWonUsd: Math.max(0, Number(input.amountWonUsd.toFixed(2))),
    viewsCount: Math.max(0, Math.floor(input.viewsCount)),
    quote: input.quote || undefined,
    awardedAt: input.awardedAt || nowIso,
    isPublished: input.isPublished !== false,
    createdAt: nowIso,
  };
  soundHub.winners.unshift(record);
  await saveSoundHubState(soundHub);
  return record;
}

export async function updateWinnerPost(
  id: string,
  updates: Partial<{
    creatorName: string;
    handle: string;
    photoUrl: string;
    isVerified: boolean;
    country: string;
    campaignTitle: string;
    soundTitle: string;
    videoUrl: string;
    amountWonUsd: number;
    viewsCount: number;
    quote: string;
    isPublished: boolean;
  }>,
) {
  const soundHub = await getSoundHubState();
  const target = soundHub.winners.find((w) => w.id === id);
  if (!target) return null;
  if (updates.creatorName !== undefined) target.creatorName = updates.creatorName;
  if (updates.handle !== undefined) {
    target.handle = updates.handle.startsWith('@') ? updates.handle : `@${updates.handle}`;
  }
  if (updates.photoUrl !== undefined) target.photoUrl = updates.photoUrl || undefined;
  if (typeof updates.isVerified === 'boolean') target.isVerified = updates.isVerified;
  if (updates.country !== undefined) target.country = updates.country;
  if (updates.campaignTitle !== undefined) target.campaignTitle = updates.campaignTitle;
  if (updates.soundTitle !== undefined) target.soundTitle = updates.soundTitle;
  if (updates.videoUrl !== undefined) target.videoUrl = updates.videoUrl || undefined;
  if (typeof updates.amountWonUsd === 'number' && Number.isFinite(updates.amountWonUsd)) {
    target.amountWonUsd = Math.max(0, Number(updates.amountWonUsd.toFixed(2)));
  }
  if (typeof updates.viewsCount === 'number' && Number.isFinite(updates.viewsCount)) {
    target.viewsCount = Math.max(0, Math.floor(updates.viewsCount));
  }
  if (updates.quote !== undefined) target.quote = updates.quote || undefined;
  if (typeof updates.isPublished === 'boolean') target.isPublished = updates.isPublished;
  await saveSoundHubState(soundHub);
  return target;
}

export async function deleteWinnerPost(id: string): Promise<boolean> {
  const soundHub = await getSoundHubState();
  const before = soundHub.winners.length;
  soundHub.winners = soundHub.winners.filter((w) => w.id !== id);
  if (soundHub.winners.length === before) return false;
  await saveSoundHubState(soundHub);
  return true;
}

export async function promoteCreatorPostToWinner(
  postId: string,
  options?: { amountWonUsd?: number; quote?: string },
) {
  const [db, community, soundHub] = await Promise.all([
    readDb(),
    getCommunityState(),
    getSoundHubState(),
  ]);
  const post = db.creator_posts.find((p) => p.id === postId);
  if (!post) return null;
  const creator = db.creator_accounts.find((c) => c.id === post.creatorId);
  const meta = creator ? community.profilesMeta[creator.id] || {} : {};
  const postMeta = soundHub.postMeta[post.id] || {};
  const liveViews = computeLiveViews(post);
  const amountWonUsd =
    typeof options?.amountWonUsd === 'number' && Number.isFinite(options.amountWonUsd)
      ? Math.max(0, options.amountWonUsd)
      : postMeta.prizeAwardedUsd ?? computePostEarningsUsd(post);

  const rawHandle = (meta.handle || creator?.stageName || post.creatorStageName || 'creator')
    .toLowerCase()
    .replace(/[^a-z0-9._]/g, '');

  return createWinnerPost({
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
    quote: options?.quote,
    isPublished: true,
  });
}

export async function getSocialState() {
  const { EMPTY_SOCIAL_STATE, normalizeSocialState, SETTING_KEY_SOCIAL } = await import('./social.js');
  const raw = await getSettingJson(SETTING_KEY_SOCIAL, EMPTY_SOCIAL_STATE);
  return normalizeSocialState(raw);
}

export async function saveSocialState(state: unknown): Promise<void> {
  const { SETTING_KEY_SOCIAL } = await import('./social.js');
  await saveSettingJson(SETTING_KEY_SOCIAL, state);
}
