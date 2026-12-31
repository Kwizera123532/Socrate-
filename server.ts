import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import {
  UPLOAD_DIR,
  adminReviewCreatorVerification,
  adminReviewPackageOrder,
  adminSetUserPassword,
  adminUpdateArtistAccount,
  adminUpdateCreatorAccount,
  adminUpdatePackageConfig,
  adminUpdateUserPackageControl,
  authenticateArtist,
  authenticateCreator,
  changeAdminPasscode,
  claimFirstRunAdminPasscode,
  clearUserMessageThread,
  completeOfficialPasswordReset,
  createAdminSectionPost,
  createArtistSubmission,
  createCategory,
  createCollaborationRequest,
  createContactMessage,
  createCreatorPost,
  createCreatorWithdrawalRequest,
  createFeaturedCreatorProfile,
  createIndustryPartnerInquiry,
  createNewsletterSubscriber,
  createSoundCampaign,
  createSponsorshipInquiry,
  createUserAffiliationWithdrawal,
  createWinnerPost,
  deleteAdminSectionPost,
  deleteArtistAccount,
  deleteArtistSubmission,
  deleteCategory,
  deleteContactMessageRecord,
  deleteCreatorAccount,
  deleteCreatorPost,
  deleteFeaturedCreatorProfile,
  deleteHomepageBanner,
  deleteInquiryRecord,
  deleteMediaAssetSafe,
  deleteNewsletterSubscriber,
  deleteSoundCampaign,
  deleteUserDirectMessage,
  deleteWinnerPost,
  getAdminOverviewData,
  getAdminSetupStatus,
  getArtistDashboardData,
  getChatPaymentInfo,
  getCommunityUserProfile,
  getCommunityUsers,
  getCreatorDashboardData,
  getLeaderboardTop20,
  getPersistenceDiagnostics,
  getPublicFeaturedCreators,
  getPublicPackagesData,
  getPublicPostBySlugOrId,
  getPublicSiteContent,
  getPublicSoundCampaignsData,
  getPublicWinners,
  getSocialState,
  getUserAffiliationDashboard,
  saveSocialState,
  getUserMessageThreads,
  getUserThreadWithPeer,
  listMediaAssets,
  logSecurityEvent,
  promoteCreatorPostToWinner,
  recordMonthlyPayoutForCreator,
  registerArtistAccount,
  registerCreatorAccount,
  requestOfficialPasswordReset,
  reviewAffiliationWithdrawal,
  reviewArtistSubmission,
  reviewChatUnlockRequest,
  reviewCreatorPost,
  reviewInquiryRecord,
  reviewWithdrawalRequest,
  saveUploadedMedia,
  selectFreePackageForUser,
  sendUserDirectMessage,
  submitChatUnlockPayment,
  submitPackageUpgradeOrder,
  toggleCommunityFollow,
  updateAdminSectionPost,
  updateArtistProfile,
  updateCategory,
  updateChatPaymentInstructions,
  updateContactMessageRecord,
  updateCreatorProfile,
  updateFeaturedCreatorProfile,
  updateMediaAssetMeta,
  updateNewsletterSubscriber,
  updateSiteContentConfig,
  updateSoundCampaign,
  updateWinnerPost,
  upsertHomepageBanner,
  verifyAdminPasscode,
  ChatAccessMode,
  ChatUnlockStatus,
  PackageChatOverrideMode,
  PackageOrderStatus,
  PackageTierId,
  PostPublishStatus,
  ReviewStatus,
  SectionTarget,
  SiteContentConfig,
  SlideVerificationStatus,
  WithdrawalMethod,
  WithdrawalPaymentDetails,
  WithdrawalStatus,
} from './server/db.js';
import type { PackagePaymentMethod, PostQualityRating, SoundCampaignStatus } from './server/dbTypes.js';
import {
  isValidPackagePaymentMethod,
  isValidPackageTierId,
  isValidPaidPackageTierId,
  validatePackagePaymentDetails,
} from './server/packages.js';
import {
  AuthenticatedRequest,
  createSessionToken,
  getSessionSecretDiagnostics,
  requireAuth,
  verifySessionToken,
} from './server/auth.js';
import { validateWithdrawalPaymentDetails } from './server/communityAffiliation.js';
import { askDobeAssistant } from './server/dobeAi.js';
import { fetchVideoLinkMetrics } from './server/linkMetrics.js';
import {
  EXTENSION_TO_MIME,
  MAX_VIDEO_BYTES,
  MediaKind,
  parseDataUrlToBuffer,
} from './server/media.js';
import {
  cleanText,
  cleanTextArray,
  createRateLimiter,
  getClientIp,
  isValidHttpUrl,
  isValidLinkUrl,
  isValidMediaUrl,
  securityHeadersMiddleware,
} from './server/security.js';

const PORT = Number(process.env.PORT) || 3000;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_VIDEO_BYTES,
    files: 1,
  },
});

const authRateLimiter = createRateLimiter({
  keyPrefix: 'auth',
  windowMs: 5 * 60_000,
  maxRequests: 25,
  message: 'Too many authentication attempts. Please wait a few minutes before retrying.',
});

const uploadRateLimiter = createRateLimiter({
  keyPrefix: 'upload',
  windowMs: 5 * 60_000,
  maxRequests: 40,
  message: 'Upload rate limit reached. Please wait a few minutes and try again.',
});

const publicWriteLimiter = createRateLimiter({
  keyPrefix: 'public-write',
  windowMs: 5 * 60_000,
  maxRequests: 30,
  message: 'Too many submissions in a short window. Please wait a few minutes.',
});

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

async function createServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', true);
  app.use(securityHeadersMiddleware);
  app.use(express.json({ limit: '16mb' }));

  app.get('/api/health', async (_req: Request, res: Response) => {
    const persistence = await getPersistenceDiagnostics();
    const sessionSecret = getSessionSecretDiagnostics();
    res.json({
      ok: true,
      service: 'vybz-network-api',
      phase: 3,
      persistence: {
        mode: persistence.mode,
        supabaseConfigured: persistence.supabaseConfigured,
        supabaseSchemaReady: persistence.supabaseSchemaReady,
        diagnosticReason: persistence.diagnosticReason,
        mediaBucket: persistence.mediaBucket,
      },
      security: {
        sessionSecretEnvConfigured: sessionSecret.envConfigured,
        sessionSecretStrongLength: sessionSecret.strongLength,
        sessionSecretSource: sessionSecret.source,
      },
    });
  });

  // Safe local fallback media route with strict filename, MIME & path boundary checks
  app.get('/api/uploads/:filename', (req: Request, res: Response) => {
    const filename = String(req.params.filename || '');
    const match = filename.match(/^[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp|gif|mp4|webm|mov)$/);
    if (!match) {
      res.status(400).json({ error: 'Invalid filename.' });
      return;
    }
    const ext = match[1].toLowerCase();
    const resolved = path.resolve(UPLOAD_DIR, filename);
    if (!resolved.startsWith(UPLOAD_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'File not found.' });
      return;
    }
    const mime = EXTENSION_TO_MIME[ext] || 'application/octet-stream';
    res.setHeader('Content-Type', mime);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.sendFile(resolved);
  });

  // Public catalog of featured creator showcase profiles
  app.get('/api/creators/public', async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.setHeader('Cache-Control', 'no-store');
      const q = cleanText(req.query.q, 100).toLowerCase();
      const category = cleanText(req.query.category, 60).toLowerCase();
      const allCreators = await getPublicFeaturedCreators();

      const filtered = allCreators.filter((profile) => {
        const matchesCategory =
          !category ||
          category === 'all' ||
          profile.categories.some((c) => c.toLowerCase() === category);
        const matchesQuery =
          !q ||
          profile.name.toLowerCase().includes(q) ||
          profile.primaryRole.toLowerCase().includes(q) ||
          profile.portfolioSummary.toLowerCase().includes(q) ||
          profile.categories.some((c) => c.toLowerCase().includes(q));
        return matchesCategory && matchesQuery;
      });

      const hasSamples = filtered.some((p) => p.isIllustrativeSample);
      res.json({
        profiles: filtered,
        notice: hasSamples
          ? 'Includes illustrative sample profiles. Edit or replace them anytime in the Admin Dashboard.'
          : 'Curated featured creator profiles managed by VYBZ NETWORK.',
      });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/transparency-ledger', (_req: Request, res: Response) => {
    res.json({
      status: 'pre_launch_governance',
      currency: 'USD',
      fundsReceived: null,
      intendedUse: 'Creator campaign stipends, micro-grants, connectivity, and free workshops',
      fundsSpent: null,
      creatorsBenefiting: null,
      opportunitiesDelivered: null,
      complianceNotice:
        'Donation processing is intentionally inactive pending formal legal structure, financial controls, and fundraising compliance.',
    });
  });

  app.get('/api/site-content', async (_req: Request, res: Response, next: NextFunction) => {
    try {
      res.setHeader('Cache-Control', 'no-store');
      const content = await getPublicSiteContent();
      res.json(content);
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/posts/:slugOrId', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const slugOrId = cleanText(req.params.slugOrId, 160);
      if (!slugOrId) {
        res.status(400).json({ error: 'Post identifier is required.' });
        return;
      }
      const post = await getPublicPostBySlugOrId(slugOrId);
      if (!post) {
        res.status(404).json({ error: 'Article not found.' });
        return;
      }
      res.json({ post });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/dobe-chat', publicWriteLimiter, async (req: Request, res: Response) => {
    try {
      const rawMessages = Array.isArray(req.body?.messages) ? req.body.messages : [];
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
        res.status(400).json({ error: 'Please write a message to Chat with Team.' });
        return;
      }

      const result = await askDobeAssistant(process.env.GEMINI_API_KEY, messages);
      res.json({ ok: true, reply: result.reply, showSupport: result.showSupport });
    } catch (err) {
      res.status(502).json({
        error:
          err instanceof Error
            ? err.message
            : 'VYBZ Team Concierge could not respond right now. Please try again shortly.',
      });
    }
  });

  // ==================== CREATOR ACCOUNTS & DASHBOARD ====================

  app.post('/api/creators/register', authRateLimiter, async (req: Request, res: Response) => {
    try {
      const email = cleanText(req.body.email, 160);
      const password = typeof req.body.password === 'string' ? req.body.password : '';
      const confirmPassword =
        typeof req.body.confirmPassword === 'string' ? req.body.confirmPassword : undefined;
      const fullName = cleanText(req.body.fullName || req.body.name || req.body.stageName, 120);
      const stageName = cleanText(req.body.stageName, 120) || fullName;
      const country = cleanText(req.body.country, 100) || 'Pan-Africa';
      const city = cleanText(req.body.city, 100) || 'Africa';
      const whatsapp = cleanText(req.body.whatsapp, 60) || '';
      const bio = cleanText(req.body.bio, 600);
      const rawPlatforms = cleanTextArray(req.body.platforms, 10, 50);
      const platforms = rawPlatforms.length > 0 ? rawPlatforms : ['TikTok'];
      const profileLinks = cleanText(req.body.profileLinks, 800);
      const rawCategories = cleanTextArray(req.body.categories, 10, 60);
      const categories = rawCategories.length > 0 ? rawCategories : ['Entertainment & Culture'];
      const languages = cleanText(req.body.languages, 200);
      const payoutMethod = cleanText(req.body.payoutMethod, 80) || 'Mobile Money';
      const payoutDetails = cleanText(req.body.payoutDetails, 160);
      const ageConfirmed = req.body.ageConfirmed === undefined ? true : Boolean(req.body.ageConfirmed);
      const isMinorWithGuardianConsent = Boolean(req.body.isMinorWithGuardianConsent);
      const guardianName = cleanText(req.body.guardianName, 120);
      const guardianContact = cleanText(req.body.guardianContact, 120);
      const referralCode = cleanText(req.body.referralCode, 40);
      const photoDataUrl =
        typeof req.body.photoDataUrl === 'string' && req.body.photoDataUrl.length > 0
          ? req.body.photoDataUrl
          : undefined;

      if (!EMAIL_REGEX.test(email) || password.length < 6) {
        res.status(400).json({ error: 'Valid email and password (minimum 6 characters) are required.' });
        return;
      }
      if (confirmPassword !== undefined && password !== confirmPassword) {
        res.status(400).json({ error: 'Passwords do not match. Please confirm your password.' });
        return;
      }
      if (!fullName) {
        res.status(400).json({ error: 'Please enter your full name.' });
        return;
      }
      if (!ageConfirmed) {
        res.status(400).json({ error: 'Age confirmation or parent/guardian authorization is required.' });
        return;
      }
      if (isMinorWithGuardianConsent && (!guardianName || !guardianContact)) {
        res.status(400).json({ error: 'Guardian name and contact details are required for minor creators.' });
        return;
      }

      const profile = await registerCreatorAccount({
        email,
        password,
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
        photoDataUrl,
        referralCode: referralCode || undefined,
      });

      const token = createSessionToken({
        sub: profile.id,
        role: 'creator',
        email: profile.email,
        name: profile.stageName,
      });

      res.status(201).json({ ok: true, token, profile });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to create creator account.' });
    }
  });

  app.post('/api/creators/login', authRateLimiter, async (req: Request, res: Response) => {
    try {
      const email = cleanText(req.body.email, 160);
      const password = typeof req.body.password === 'string' ? req.body.password : '';
      const profile = await authenticateCreator(email, password);
      if (!profile) {
        res.status(401).json({ error: 'Invalid creator email or password.' });
        return;
      }
      const token = createSessionToken({
        sub: profile.id,
        role: 'creator',
        email: profile.email,
        name: profile.stageName,
      });
      res.json({ ok: true, token, profile });
    } catch (err) {
      res.status(403).json({ error: err instanceof Error ? err.message : 'Creator sign-in blocked.' });
    }
  });

  app.get('/api/creators/me/dashboard', requireAuth(['creator']), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const data = await getCreatorDashboardData(req.auth!.sub);
      if (!data) {
        res.status(404).json({ error: 'Creator account not found.' });
        return;
      }
      res.json(data);
    } catch (err) {
      next(err);
    }
  });

  app.patch('/api/creators/me', requireAuth(['creator']), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const photoDataUrl =
        typeof req.body.photoDataUrl === 'string' && req.body.photoDataUrl.length > 0
          ? req.body.photoDataUrl
          : undefined;
      const chatAccessMode =
        req.body.chatAccessMode === 'paid'
          ? ('paid' as ChatAccessMode)
          : req.body.chatAccessMode === 'free'
            ? ('free' as ChatAccessMode)
            : undefined;
      const chatFeeUsd =
        typeof req.body.chatFeeUsd === 'number' || typeof req.body.chatFeeUsd === 'string'
          ? Number(req.body.chatFeeUsd)
          : undefined;
      const updated = await updateCreatorProfile(req.auth!.sub, {
        fullName: cleanText(req.body.fullName, 120) || undefined,
        stageName: cleanText(req.body.stageName, 120) || undefined,
        country: cleanText(req.body.country, 100) || undefined,
        city: cleanText(req.body.city, 100) || undefined,
        whatsapp: typeof req.body.whatsapp === 'string' ? cleanText(req.body.whatsapp, 60) : undefined,
        bio: typeof req.body.bio === 'string' ? cleanText(req.body.bio, 600) : undefined,
        handle: typeof req.body.handle === 'string' ? cleanText(req.body.handle, 40) : undefined,
        languages: typeof req.body.languages === 'string' ? cleanText(req.body.languages, 200) : undefined,
        profileLinks: typeof req.body.profileLinks === 'string' ? cleanText(req.body.profileLinks, 800) : undefined,
        payoutMethod: typeof req.body.payoutMethod === 'string' ? cleanText(req.body.payoutMethod, 80) : undefined,
        payoutDetails: typeof req.body.payoutDetails === 'string' ? cleanText(req.body.payoutDetails, 160) : undefined,
        chatAccessMode,
        chatFeeUsd: chatFeeUsd !== undefined && Number.isFinite(chatFeeUsd) ? chatFeeUsd : undefined,
        chatPayoutMethod:
          typeof req.body.chatPayoutMethod === 'string' ? cleanText(req.body.chatPayoutMethod, 80) : undefined,
        chatPayoutDetails:
          typeof req.body.chatPayoutDetails === 'string' ? cleanText(req.body.chatPayoutDetails, 240) : undefined,
        photoDataUrl,
      });
      if (!updated) {
        res.status(404).json({ error: 'Creator account not found.' });
        return;
      }
      res.json({ ok: true, profile: updated });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/creators/me/posts', requireAuth(['creator']), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const title = cleanText(req.body.title, 160);
      const platform = cleanText(req.body.platform, 60);
      const contentUrl = cleanText(req.body.contentUrl, 400);
      const songOrCampaign = cleanText(req.body.songOrCampaign, 160);
      const notes = cleanText(req.body.notes, 600);
      const campaignId = cleanText(req.body.campaignId, 120) || undefined;
      const soundTitle = cleanText(req.body.soundTitle, 160) || undefined;

      if (!title || !platform || !isValidHttpUrl(contentUrl)) {
        res.status(400).json({ error: 'Please provide a post title, platform, and valid http(s) link.' });
        return;
      }

      const post = await createCreatorPost({
        creatorId: req.auth!.sub,
        title,
        platform,
        contentUrl,
        songOrCampaign,
        notes,
        campaignId,
        soundTitle,
      });

      res.status(201).json({
        ok: true,
        post,
        message: 'TikTok video link submitted for Admin quality review (15 min – 24 hrs). Approved videos start live counts & earnings.',
      });
    } catch (err) {
      const e = err as Error & { statusCode?: number; requiresPackage?: boolean };
      if (e.statusCode === 402 || e.requiresPackage) {
        res.status(402).json({ error: e.message, requiresPackage: true });
        return;
      }
      res.status(400).json({ error: err instanceof Error ? err.message : 'Could not submit creator post.' });
    }
  });

  app.post('/api/creators/me/withdrawals', requireAuth(['creator']), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const amountUsd = Number(req.body?.amountUsd);
      const method = cleanText(req.body?.method, 30) as WithdrawalMethod;
      const creatorNote = cleanText(req.body?.creatorNote, 500);
      const rawDetails = (req.body?.paymentDetails || {}) as Record<string, unknown>;

      if (!['mpesa', 'wire_transfer', 'paypal'].includes(method)) {
        res.status(400).json({ error: 'Select M-Pesa, Wire Transfer, or PayPal.' });
        return;
      }

      const paymentDetails: WithdrawalPaymentDetails = {};
      if (method === 'mpesa') {
        paymentDetails.mpesaFullName = cleanText(rawDetails.mpesaFullName, 120);
        paymentDetails.mpesaPhone = cleanText(rawDetails.mpesaPhone, 60);
        paymentDetails.mpesaNetwork = cleanText(rawDetails.mpesaNetwork, 80);
        if (!paymentDetails.mpesaFullName || !paymentDetails.mpesaPhone || !paymentDetails.mpesaNetwork) {
          res.status(400).json({ error: 'Please complete M-Pesa registered name, phone number, and network/country.' });
          return;
        }
      } else if (method === 'wire_transfer') {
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
          res.status(400).json({
            error: 'Please complete account holder name, bank name, account number/IBAN, SWIFT/BIC code, and bank country.',
          });
          return;
        }
      } else {
        paymentDetails.paypalEmail = cleanText(rawDetails.paypalEmail, 160);
        paymentDetails.paypalAccountName = cleanText(rawDetails.paypalAccountName, 120);
        if (!EMAIL_REGEX.test(paymentDetails.paypalEmail) || !paymentDetails.paypalAccountName) {
          res.status(400).json({ error: 'Please enter a valid PayPal email address and account holder name.' });
          return;
        }
      }

      const withdrawal = await createCreatorWithdrawalRequest({
        creatorId: req.auth!.sub,
        amountUsd,
        method,
        paymentDetails,
        creatorNote,
      });

      res.status(201).json({
        ok: true,
        withdrawal,
        message: `Withdrawal request (${withdrawal.referenceId}) sent to Pending Withdrawals for Admin approval ahead of the ${withdrawal.payoutCycleLabel} payout cycle.`,
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to submit withdrawal request.' });
    }
  });

  // ==================== ARTIST ACCOUNTS & LINK SUBMISSIONS ====================

  app.post('/api/artists/register', authRateLimiter, async (req: Request, res: Response) => {
    try {
      const email = cleanText(req.body.email, 160);
      const password = typeof req.body.password === 'string' ? req.body.password : '';
      const confirmPassword =
        typeof req.body.confirmPassword === 'string' ? req.body.confirmPassword : undefined;
      const artistName = cleanText(req.body.artistName || req.body.fullName || req.body.name || req.body.stageName, 120);
      const stageName = cleanText(req.body.stageName, 120) || artistName;
      const country = cleanText(req.body.country, 100) || 'Pan-Africa';
      const phoneOrWhatsapp = cleanText(req.body.phoneOrWhatsapp, 60) || '';
      const socialLinks = cleanText(req.body.socialLinks, 600);
      const referralCode = cleanText(req.body.referralCode, 40);
      const photoDataUrl =
        typeof req.body.photoDataUrl === 'string' && req.body.photoDataUrl.length > 0
          ? req.body.photoDataUrl
          : undefined;

      if (!EMAIL_REGEX.test(email) || password.length < 6) {
        res.status(400).json({ error: 'Valid email and password (minimum 6 characters) are required.' });
        return;
      }
      if (confirmPassword !== undefined && password !== confirmPassword) {
        res.status(400).json({ error: 'Passwords do not match. Please confirm your password.' });
        return;
      }
      if (!artistName) {
        res.status(400).json({ error: 'Please enter your full name or stage name.' });
        return;
      }

      const profile = await registerArtistAccount({
        email,
        password,
        artistName,
        stageName,
        country,
        phoneOrWhatsapp,
        socialLinks,
        photoDataUrl,
        referralCode: referralCode || undefined,
      });

      const token = createSessionToken({
        sub: profile.id,
        role: 'artist',
        email: profile.email,
        name: profile.stageName,
      });

      res.status(201).json({ ok: true, token, profile });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to create artist account.' });
    }
  });

  app.post('/api/artists/login', authRateLimiter, async (req: Request, res: Response) => {
    try {
      const email = cleanText(req.body.email, 160);
      const password = typeof req.body.password === 'string' ? req.body.password : '';
      const profile = await authenticateArtist(email, password);
      if (!profile) {
        res.status(401).json({ error: 'Invalid artist email or password.' });
        return;
      }
      const token = createSessionToken({
        sub: profile.id,
        role: 'artist',
        email: profile.email,
        name: profile.stageName,
      });
      res.json({ ok: true, token, profile });
    } catch (err) {
      res.status(403).json({ error: err instanceof Error ? err.message : 'Artist sign-in blocked.' });
    }
  });

  app.get('/api/artists/me/dashboard', requireAuth(['artist']), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const data = await getArtistDashboardData(req.auth!.sub);
      if (!data) {
        res.status(404).json({ error: 'Artist account not found.' });
        return;
      }
      res.json(data);
    } catch (err) {
      next(err);
    }
  });

  app.patch('/api/artists/me', requireAuth(['artist']), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const photoDataUrl =
        typeof req.body.photoDataUrl === 'string' && req.body.photoDataUrl.length > 0
          ? req.body.photoDataUrl
          : undefined;
      const chatAccessMode =
        req.body.chatAccessMode === 'paid'
          ? ('paid' as ChatAccessMode)
          : req.body.chatAccessMode === 'free'
            ? ('free' as ChatAccessMode)
            : undefined;
      const chatFeeUsd =
        typeof req.body.chatFeeUsd === 'number' || typeof req.body.chatFeeUsd === 'string'
          ? Number(req.body.chatFeeUsd)
          : undefined;
      const updated = await updateArtistProfile(req.auth!.sub, {
        artistName: cleanText(req.body.artistName, 120) || undefined,
        stageName: cleanText(req.body.stageName, 120) || undefined,
        country: cleanText(req.body.country, 100) || undefined,
        phoneOrWhatsapp:
          typeof req.body.phoneOrWhatsapp === 'string' ? cleanText(req.body.phoneOrWhatsapp, 60) : undefined,
        socialLinks:
          typeof req.body.socialLinks === 'string' ? cleanText(req.body.socialLinks, 600) : undefined,
        bio: typeof req.body.bio === 'string' ? cleanText(req.body.bio, 600) : undefined,
        handle: typeof req.body.handle === 'string' ? cleanText(req.body.handle, 40) : undefined,
        chatAccessMode,
        chatFeeUsd: chatFeeUsd !== undefined && Number.isFinite(chatFeeUsd) ? chatFeeUsd : undefined,
        chatPayoutMethod:
          typeof req.body.chatPayoutMethod === 'string' ? cleanText(req.body.chatPayoutMethod, 80) : undefined,
        chatPayoutDetails:
          typeof req.body.chatPayoutDetails === 'string' ? cleanText(req.body.chatPayoutDetails, 240) : undefined,
        photoDataUrl,
      });
      if (!updated) {
        res.status(404).json({ error: 'Artist account not found.' });
        return;
      }
      res.json({ ok: true, profile: updated });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/artists/me/submissions', requireAuth(['artist']), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const songTitle = cleanText(req.body.songTitle, 160);
      const contentLink = cleanText(req.body.contentLink, 400);
      const platform = cleanText(req.body.platform, 80);
      const objective = cleanText(req.body.objective, 160);
      const notes = cleanText(req.body.notes, 1000);

      if (!songTitle || !isValidHttpUrl(contentLink) || !platform || !objective) {
        res.status(400).json({
          error: 'Please enter a song/content title, valid http(s) content link, platform, and objective.',
        });
        return;
      }

      const submission = await createArtistSubmission({
        artistId: req.auth!.sub,
        songTitle,
        contentLink,
        platform,
        objective,
        notes,
      });

      res.status(201).json({
        ok: true,
        submission,
        message:
          'Link sent directly to Admin. Review takes 15 minutes up to 24 hours. Live counts start immediately after Admin approval.',
      });
    } catch (err) {
      const e = err as Error & { statusCode?: number; requiresPackage?: boolean };
      if (e.statusCode === 402 || e.requiresPackage) {
        res.status(402).json({ error: e.message, requiresPackage: true });
        return;
      }
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to submit link.' });
    }
  });

  // ==================== PASSWORD RECOVERY, COMMUNITY, CHAT & AFFILIATION ====================

  app.post('/api/auth/forgot-password', authRateLimiter, async (req: Request, res: Response) => {
    try {
      const email = cleanText(req.body?.email, 160).toLowerCase();
      const role = req.body?.role === 'artist' ? 'artist' : 'creator';
      if (!EMAIL_REGEX.test(email)) {
        res.status(400).json({ error: 'Please enter a valid account email address.' });
        return;
      }
      const pepper = (process.env.SESSION_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || 'vybz-reset').trim();
      await requestOfficialPasswordReset({
        email,
        role,
        resendApiKey: process.env.RESEND_API_KEY,
        fromEmail: process.env.EMAIL_FROM,
        appUrl: process.env.APP_URL,
        pepper,
      });
      res.json({
        ok: true,
        message:
          'If an account matches this email, an official 6-digit password reset code has been sent.',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to initiate password reset.';
      res.status(msg.includes('RESEND_API_KEY') ? 503 : 400).json({ error: msg });
    }
  });

  app.post('/api/auth/reset-password', authRateLimiter, async (req: Request, res: Response) => {
    try {
      const email = cleanText(req.body?.email, 160).toLowerCase();
      const role = req.body?.role === 'artist' ? 'artist' : 'creator';
      const code = cleanText(req.body?.code, 16);
      const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
      const confirmPassword =
        typeof req.body?.confirmPassword === 'string' ? req.body.confirmPassword : newPassword;

      if (!EMAIL_REGEX.test(email) || !code || newPassword.length < 6) {
        res.status(400).json({
          error: 'Valid email, 6-digit code, and new password (minimum 6 characters) are required.',
        });
        return;
      }
      if (newPassword !== confirmPassword) {
        res.status(400).json({ error: 'Passwords do not match.' });
        return;
      }
      const pepper = (process.env.SESSION_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || 'vybz-reset').trim();
      await completeOfficialPasswordReset({ email, role, code, newPassword, pepper });
      res.json({ ok: true, message: 'Password updated successfully. You can now sign in.' });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to reset password.' });
    }
  });

  const getOptionalViewerId = (req: Request): string | undefined => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) return undefined;
    const payload = verifySessionToken(authHeader.slice(7).trim());
    return payload?.sub;
  };

  const peerPrivacyError =
    'Direct peer chat and member browsing are disabled for privacy. Use Sound Campaigns and the Top 20 Leaderboard instead.';

  app.get('/api/community/users', (_req: Request, res: Response) => {
    res.status(403).json({ error: peerPrivacyError, disabled: true });
  });

  app.get('/api/community/users/:id', (_req: Request, res: Response) => {
    res.status(403).json({ error: peerPrivacyError, disabled: true });
  });

  app.post('/api/community/follow/:targetId', (_req: Request, res: Response) => {
    res.status(403).json({ error: peerPrivacyError, disabled: true });
  });

  app.get('/api/community/messages', (_req: Request, res: Response) => {
    res.status(403).json({ error: peerPrivacyError, disabled: true });
  });

  app.get('/api/community/messages/:peerId', (_req: Request, res: Response) => {
    res.status(403).json({ error: peerPrivacyError, disabled: true });
  });

  app.post('/api/community/messages', (_req: Request, res: Response) => {
    res.status(403).json({ error: peerPrivacyError, disabled: true });
  });

  // ==================== SOUND CAMPAIGNS ("WORK WITH ARTISTS"), TOP 20 LEADERBOARD & WINNERS ====================

  app.get('/api/sound-campaigns', async (_req: Request, res: Response, next: NextFunction) => {
    try {
      res.setHeader('Cache-Control', 'no-store');
      const campaigns = await getPublicSoundCampaignsData({ includeAllStatuses: false });
      res.json({ campaigns });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/artists/me/sound-campaigns', requireAuth(['artist']), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      res.setHeader('Cache-Control', 'no-store');
      const campaigns = await getPublicSoundCampaignsData({ artistId: req.auth!.sub });
      res.json({ campaigns });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/artists/me/sound-campaigns', requireAuth(['artist']), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const title = cleanText(req.body?.title, 140);
      const soundTitle = cleanText(req.body?.soundTitle, 140);
      const soundUrl = cleanText(req.body?.soundUrl, 500);
      const rawCover = typeof req.body?.coverImageUrl === 'string' ? cleanText(req.body.coverImageUrl, 500) : '';
      const coverImageUrl = rawCover && (isValidMediaUrl(rawCover) || isValidHttpUrl(rawCover)) ? rawCover : undefined;
      const accentColor = cleanText(req.body?.accentColor, 20) || '#3d281f';
      const prizePoolUsd = Number(req.body?.prizePoolUsd || 0);
      const daysInput = Number(req.body?.durationDays || 14);
      const rawEndsAt = cleanText(req.body?.endsAt, 60);
      const endsAt =
        rawEndsAt && Number.isFinite(Date.parse(rawEndsAt))
          ? new Date(rawEndsAt).toISOString()
          : new Date(Date.now() + Math.max(1, Math.min(180, Math.floor(daysInput || 14))) * 86400000).toISOString();
      const soundsCount = Number(req.body?.soundsCount || 1);
      const requirements = cleanText(req.body?.requirements, 1200);
      const inspirationNotes = cleanText(req.body?.inspirationNotes, 800) || undefined;

      if (!title || !soundTitle || !isValidHttpUrl(soundUrl)) {
        res.status(400).json({ error: 'Please provide a campaign title, sound title, and valid http(s) TikTok sound link.' });
        return;
      }

      const artistDash = await getArtistDashboardData(req.auth!.sub);
      const campaign = await createSoundCampaign({
        artistId: req.auth!.sub,
        artistStageName: artistDash?.profile.stageName || req.auth!.name || 'Artist',
        artistHandle: artistDash?.profile.handle || undefined,
        title,
        soundTitle,
        soundUrl,
        coverImageUrl,
        accentColor,
        prizePoolUsd: Number.isFinite(prizePoolUsd) ? Math.max(0, prizePoolUsd) : 0,
        endsAt,
        soundsCount: Number.isFinite(soundsCount) ? soundsCount : 1,
        requirements: requirements || 'Use this official sound on TikTok, post publicly, and paste your video link on VYBZ for quality review.',
        inspirationNotes,
        status: 'active',
        isFeatured: false,
      });

      res.status(201).json({
        ok: true,
        campaign,
        message:
          'Your sound is now LIVE in Work with Artists! All creators can immediately use it on TikTok and earn money.',
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to submit sound campaign.' });
    }
  });

  app.get('/api/leaderboard/top-creators', async (_req: Request, res: Response, next: NextFunction) => {
    try {
      res.setHeader('Cache-Control', 'no-store');
      const leaders = await getLeaderboardTop20();
      res.json({ leaders, updatedAt: new Date().toISOString() });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/winners', async (_req: Request, res: Response, next: NextFunction) => {
    try {
      res.setHeader('Cache-Control', 'no-store');
      const winners = await getPublicWinners(false);
      res.json({ winners });
    } catch (err) {
      next(err);
    }
  });

  // ==================== 4-TIER PACKAGES & ESCROW UPGRADES ====================

  app.get('/api/packages', async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.setHeader('Cache-Control', 'no-store');
      const viewerId = getOptionalViewerId(req);
      const data = await getPublicPackagesData(viewerId);
      res.json(data);
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/account/package/select-free', requireAuth(['creator', 'artist']), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const summary = await selectFreePackageForUser(req.auth!.sub);
      res.json({
        ok: true,
        packageSummary: summary,
        message: `Free Plan active (${summary.platformFeePercent}% platform fee applies per payout). Upgrade anytime to keep 100%!`,
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to activate Free package.' });
    }
  });

  app.post('/api/account/package/purchase', requireAuth(['creator', 'artist']), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const packageId = cleanText(req.body?.packageId, 30) as PackageTierId;
      const method = cleanText(req.body?.method, 30) as PackagePaymentMethod;
      const transactionRef = cleanText(req.body?.transactionRef, 120);
      const payerNote = cleanText(req.body?.payerNote, 400);
      const rawCustomAmount = req.body?.customAmountUsd;
      const customAmountUsd =
        rawCustomAmount !== undefined && rawCustomAmount !== null && rawCustomAmount !== ''
          ? Number(rawCustomAmount)
          : undefined;
      const rawDetails = (req.body?.paymentDetails || {}) as Record<string, unknown>;

      if (!isValidPaidPackageTierId(packageId)) {
        res.status(400).json({ error: 'Select one of the Paid or Custom packages.' });
        return;
      }
      if (!isValidPackagePaymentMethod(method)) {
        res.status(400).json({ error: 'Select a valid payment method (Mobile Money, Wire Transfer, PayPal, or Card/Other).' });
        return;
      }
      const validated = validatePackagePaymentDetails(method, rawDetails);
      if (validated.error || !validated.details) {
        res.status(400).json({ error: validated.error || 'Please provide payment sender details.' });
        return;
      }

      const order = await submitPackageUpgradeOrder({
        userId: req.auth!.sub,
        packageId,
        method,
        paymentDetails: validated.details,
        customAmountUsd:
          typeof customAmountUsd === 'number' && Number.isFinite(customAmountUsd)
            ? customAmountUsd
            : undefined,
        transactionRef,
        payerNote,
      });

      res.status(201).json({
        ok: true,
        order,
        message: `Payment submitted (${order.referenceId}) for ${order.packageName} ($${order.amountUsd.toFixed(2)}). Once Admin verifies, your membership activates immediately!`,
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to submit package order.' });
    }
  });

  app.delete('/api/community/messages/thread/:peerId', (_req: Request, res: Response) => {
    res.status(403).json({ error: peerPrivacyError, disabled: true });
  });

  app.delete('/api/community/messages/:messageId', (_req: Request, res: Response) => {
    res.status(403).json({ error: peerPrivacyError, disabled: true });
  });

  app.get('/api/community/chat-payment-info', (_req: Request, res: Response) => {
    res.status(403).json({ error: peerPrivacyError, disabled: true });
  });

  app.post('/api/community/chat-unlock', (_req: Request, res: Response) => {
    res.status(403).json({ error: peerPrivacyError, disabled: true });
  });

  app.get('/api/affiliation/me', requireAuth(['creator', 'artist']), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const data = await getUserAffiliationDashboard(req.auth!.sub);
      if (!data) {
        res.status(404).json({ error: 'Account not found.' });
        return;
      }
      res.json(data);
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/affiliation/withdraw', requireAuth(['creator', 'artist']), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const amountUsd = Number(req.body?.amountUsd);
      const method = cleanText(req.body?.method, 30) as WithdrawalMethod;
      const note = cleanText(req.body?.note, 400);
      const rawDetails = (req.body?.paymentDetails || {}) as Record<string, unknown>;

      if (!['mpesa', 'wire_transfer', 'paypal'].includes(method)) {
        res.status(400).json({ error: 'Select M-Pesa, Wire Transfer, or PayPal.' });
        return;
      }
      const validated = validateWithdrawalPaymentDetails(method, rawDetails);
      if (validated.error || !validated.details) {
        res.status(400).json({ error: validated.error || 'Invalid payment details.' });
        return;
      }

      const withdrawal = await createUserAffiliationWithdrawal({
        userId: req.auth!.sub,
        amountUsd,
        method,
        paymentDetails: validated.details,
        note,
      });

      res.status(201).json({
        ok: true,
        withdrawal,
        message: `Affiliation bonus withdrawal (${withdrawal.referenceId}) submitted for immediate Admin processing.`,
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to process affiliation withdrawal.' });
    }
  });

  // ==================== ADMIN AUTH & PERSISTENT MEDIA/CMS ====================

  app.get('/api/admin/setup-status', async (_req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(await getAdminSetupStatus());
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/admin/claim', authRateLimiter, async (req: Request, res: Response) => {
    try {
      const passcode = typeof req.body.passcode === 'string' ? req.body.passcode.trim() : '';
      if (passcode.length < 8) {
        res.status(400).json({ error: 'Admin password must be at least 8 characters.' });
        return;
      }
      const cred = await claimFirstRunAdminPasscode(passcode);
      await logSecurityEvent({
        eventType: 'admin_password_claimed',
        actorRole: 'admin',
        actorId: 'admin',
        ipAddress: getClientIp(req),
        path: req.path,
      });
      const token = createSessionToken({
        sub: 'admin',
        role: 'admin',
        email: 'admin@vybz.local',
        name: 'VYBZ Admin',
        ver: cred.tokenVersion || 1,
      });
      res.status(201).json({ ok: true, token });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to claim admin password.' });
    }
  });

  app.post('/api/admin/login', authRateLimiter, async (req: Request, res: Response, next: NextFunction) => {
    try {
      const passcode = typeof req.body.passcode === 'string' ? req.body.passcode.trim() : '';
      const status = await getAdminSetupStatus();
      if (!status.configured) {
        res.status(400).json({ error: 'Admin password is not configured yet. Set it up first.' });
        return;
      }
      const verified = await verifyAdminPasscode(passcode);
      if (!verified.valid) {
        await logSecurityEvent({
          eventType: 'admin_login_failed',
          actorRole: 'anonymous',
          ipAddress: getClientIp(req),
          path: req.path,
        });
        res.status(401).json({ error: 'Invalid admin password.' });
        return;
      }
      await logSecurityEvent({
        eventType: 'admin_login_success',
        actorRole: 'admin',
        actorId: 'admin',
        ipAddress: getClientIp(req),
        path: req.path,
      });
      const token = createSessionToken({
        sub: 'admin',
        role: 'admin',
        email: 'admin@vybz.local',
        name: 'VYBZ Admin',
        ver: verified.tokenVersion,
      });
      res.json({ ok: true, token });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/admin/change-password', requireAuth(['admin']), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
      const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword.trim() : '';
      const cred = await changeAdminPasscode(currentPassword, newPassword);
      await logSecurityEvent({
        eventType: 'admin_password_changed',
        actorRole: 'admin',
        actorId: req.auth?.sub,
        ipAddress: getClientIp(req),
        path: req.path,
      });
      const token = createSessionToken({
        sub: 'admin',
        role: 'admin',
        email: 'admin@vybz.local',
        name: 'VYBZ Admin',
        ver: cred.tokenVersion,
      });
      res.json({ ok: true, token, message: 'Admin password changed successfully.' });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to change admin password.' });
    }
  });

  // Primary persistent media upload endpoint (supports multipart/form-data file OR JSON dataUrl)
  const handleAdminMediaUpload = async (req: AuthenticatedRequest, res: Response) => {
    try {
      const hint = cleanText(req.body?.hint || req.body?.label, 40) || 'site';
      const altText = cleanText(req.body?.altText, 240) || undefined;
      const requestedKind =
        req.body?.kind === 'image' || req.body?.kind === 'video'
          ? (req.body.kind as MediaKind)
          : undefined;

      let buffer: Buffer;
      let declaredMime: string | undefined;
      let originalFilename: string | undefined;

      if (req.file) {
        buffer = req.file.buffer;
        declaredMime = req.file.mimetype;
        originalFilename = cleanText(req.file.originalname, 160) || undefined;
      } else if (typeof req.body?.dataUrl === 'string' && req.body.dataUrl.length > 0) {
        const parsed = parseDataUrlToBuffer(req.body.dataUrl, requestedKind);
        buffer = parsed.buffer;
        declaredMime = parsed.spec.mimeType;
      } else {
        res.status(400).json({
          error: 'Please select a valid image (JPEG, PNG, WebP, GIF) or video (MP4, WebM, MOV) file.',
        });
        return;
      }

      const { asset, storageProvider } = await saveUploadedMedia({
        buffer,
        declaredMime,
        hint,
        originalFilename,
        altText,
        uploadedBy: req.auth?.sub || 'admin',
        allowedKind: requestedKind,
      });

      await logSecurityEvent({
        eventType: 'media_uploaded',
        actorRole: 'admin',
        actorId: req.auth?.sub,
        ipAddress: getClientIp(req),
        path: req.path,
        details: {
          assetId: asset.id,
          mediaType: asset.mediaType,
          mimeType: asset.mimeType,
          sizeBytes: asset.sizeBytes,
          storageProvider,
        },
      });

      res.status(201).json({
        ok: true,
        mediaAsset: asset,
        imageUrl: asset.publicUrl,
        mediaUrl: asset.publicUrl,
        mediaType: asset.mediaType,
        storageProvider,
      });
    } catch (err) {
      await logSecurityEvent({
        eventType: 'upload_rejected',
        actorRole: 'admin',
        actorId: req.auth?.sub,
        ipAddress: getClientIp(req),
        path: req.path,
        details: { reason: err instanceof Error ? err.message : 'Upload rejected' },
      });
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to upload media.' });
    }
  };

  app.post(
    '/api/admin/upload-media',
    uploadRateLimiter,
    requireAuth(['admin']),
    upload.single('file'),
    handleAdminMediaUpload,
  );

  // Backward-compatible image upload route backed by the same persistent storage pipeline
  app.post(
    '/api/admin/upload-image',
    uploadRateLimiter,
    requireAuth(['admin']),
    upload.single('file'),
    handleAdminMediaUpload,
  );

  app.get('/api/admin/media', requireAuth(['admin']), async (_req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const assets = await listMediaAssets();
      res.json({ assets });
    } catch (err) {
      next(err);
    }
  });

  app.patch('/api/admin/media/:id', requireAuth(['admin']), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id || '');
      const updates: { originalFilename?: string; altText?: string } = {};
      if (typeof req.body?.originalFilename === 'string') {
        updates.originalFilename = cleanText(req.body.originalFilename, 160);
      }
      if (typeof req.body?.altText === 'string') {
        updates.altText = cleanText(req.body.altText, 240);
      }
      const updated = await updateMediaAssetMeta(id, updates);
      if (!updated) {
        res.status(404).json({ error: 'Media asset not found.' });
        return;
      }
      await logSecurityEvent({
        eventType: 'media_updated',
        actorRole: 'admin',
        actorId: req.auth?.sub,
        ipAddress: getClientIp(req),
        path: req.path,
        details: { assetId: id },
      });
      res.json({ ok: true, mediaAsset: updated });
    } catch (err) {
      next(err);
    }
  });

  app.delete('/api/admin/media/:id', requireAuth(['admin']), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const id = String(req.params.id || '');
      const force = req.query.force === 'true';
      const deleted = await deleteMediaAssetSafe(id, force);
      if (!deleted) {
        res.status(404).json({ error: 'Media asset not found.' });
        return;
      }
      await logSecurityEvent({
        eventType: 'media_deleted',
        actorRole: 'admin',
        actorId: req.auth?.sub,
        ipAddress: getClientIp(req),
        path: req.path,
        details: { assetId: id, force },
      });
      res.json({ ok: true });
    } catch (err) {
      res.status(409).json({ error: err instanceof Error ? err.message : 'Cannot delete referenced media asset.' });
    }
  });

  app.get('/api/admin/overview', requireAuth(['admin']), async (_req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      res.json(await getAdminOverviewData());
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/admin/fetch-link-metrics', requireAuth(['admin']), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const rawUrl = cleanText(req.body?.url, 600);
      if (!rawUrl) {
        res.status(400).json({ error: 'Video URL is required.' });
        return;
      }
      const metrics = await fetchVideoLinkMetrics(rawUrl, process.env.YOUTUBE_API_KEY);
      await logSecurityEvent({
        eventType: 'link_metrics_checked',
        actorRole: 'admin',
        actorId: req.auth?.sub,
        ipAddress: getClientIp(req),
        path: req.path,
        details: {
          platform: metrics.platform,
          viewsAvailable: metrics.viewsAvailable,
          source: metrics.source,
        },
      });
      res.json({ ok: true, metrics });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to check video link.' });
    }
  });

  app.post('/api/admin/sync-link-views', requireAuth(['admin']), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const targetType = cleanText(req.body?.targetType, 40);
      const id = cleanText(req.body?.id, 80);
      const keepLiveRate = Boolean(req.body?.keepLiveRate);
      const approveIfPending = Boolean(req.body?.approveIfPending);

      if (!['artist_submission', 'creator_post', 'all'].includes(targetType)) {
        res.status(400).json({ error: 'Invalid sync targetType.' });
        return;
      }

      const overview = await getAdminOverviewData();
      const nowIso = new Date().toISOString();

      if (targetType === 'artist_submission') {
        const sub = overview.artistSubmissions.find((s) => s.id === id);
        if (!sub) {
          res.status(404).json({ error: 'Artist submission not found.' });
          return;
        }
        const metrics = await fetchVideoLinkMetrics(sub.contentLink, process.env.YOUTUBE_API_KEY);
        if (!metrics.viewsAvailable || metrics.viewCount === null) {
          res.json({ ok: false, synced: false, metrics, error: metrics.message });
          return;
        }
        if (sub.status === 'rejected') {
          res.status(400).json({ error: 'Declined links cannot be synced until moved to Pending or Approved.' });
          return;
        }
        const nextStatus: ReviewStatus =
          sub.status === 'approved' || approveIfPending ? 'approved' : sub.status;
        if (nextStatus !== 'approved') {
          res.json({
            ok: false,
            synced: false,
            metrics,
            error: `Fetched ${metrics.viewCount.toLocaleString()} live views. Approve this link first (or click Approve & Sync) to activate live tracking.`,
          });
          return;
        }
        const updated = await reviewArtistSubmission(sub.id, {
          status: 'approved',
          baseViews: metrics.viewCount,
          liveRatePerSec: keepLiveRate ? sub.liveRatePerSec : 0,
          syncApprovedAt: nowIso,
        });
        await logSecurityEvent({
          eventType: 'link_views_synced',
          actorRole: 'admin',
          actorId: req.auth?.sub,
          ipAddress: getClientIp(req),
          path: req.path,
          details: { targetType, id: sub.id, viewCount: metrics.viewCount, platform: metrics.platform },
        });
        res.json({ ok: true, synced: true, metrics, record: updated });
        return;
      }

      if (targetType === 'creator_post') {
        const post = overview.creatorPosts.find((p) => p.id === id);
        if (!post) {
          res.status(404).json({ error: 'Creator post not found.' });
          return;
        }
        const metrics = await fetchVideoLinkMetrics(post.contentUrl, process.env.YOUTUBE_API_KEY);
        if (!metrics.viewsAvailable || metrics.viewCount === null) {
          res.json({ ok: false, synced: false, metrics, error: metrics.message });
          return;
        }
        if (post.status === 'rejected') {
          res.status(400).json({ error: 'Declined posts cannot be synced until moved to Pending or Approved.' });
          return;
        }
        const nextStatus: ReviewStatus =
          post.status === 'approved' || approveIfPending ? 'approved' : post.status;
        if (nextStatus !== 'approved') {
          res.json({
            ok: false,
            synced: false,
            metrics,
            error: `Fetched ${metrics.viewCount.toLocaleString()} live views. Approve this post first (or click Approve & Sync) to activate live tracking.`,
          });
          return;
        }
        const updated = await reviewCreatorPost(post.id, {
          status: 'approved',
          baseViews: metrics.viewCount,
          liveRatePerSec: keepLiveRate ? post.liveRatePerSec : 0,
          syncApprovedAt: nowIso,
        });
        await logSecurityEvent({
          eventType: 'link_views_synced',
          actorRole: 'admin',
          actorId: req.auth?.sub,
          ipAddress: getClientIp(req),
          path: req.path,
          details: { targetType, id: post.id, viewCount: metrics.viewCount, platform: metrics.platform },
        });
        res.json({ ok: true, synced: true, metrics, record: updated });
        return;
      }

      // Batch sync all approved artist submissions & creator posts (up to 25 items)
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
        ...overview.artistSubmissions
          .filter((s) => s.status === 'approved')
          .map((s) => ({ type: 'artist_submission' as const, item: s, url: s.contentLink, title: s.songTitle })),
        ...overview.creatorPosts
          .filter((p) => p.status === 'approved')
          .map((p) => ({ type: 'creator_post' as const, item: p, url: p.contentUrl, title: p.title })),
      ].slice(0, 25);

      for (const entry of targets) {
        try {
          const metrics = await fetchVideoLinkMetrics(entry.url, process.env.YOUTUBE_API_KEY);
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
            await reviewArtistSubmission(entry.item.id, {
              status: 'approved',
              baseViews: metrics.viewCount,
              liveRatePerSec: keepLiveRate ? entry.item.liveRatePerSec : 0,
              syncApprovedAt: nowIso,
            });
          } else {
            await reviewCreatorPost(entry.item.id, {
              status: 'approved',
              baseViews: metrics.viewCount,
              liveRatePerSec: keepLiveRate ? entry.item.liveRatePerSec : 0,
              syncApprovedAt: nowIso,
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

      await logSecurityEvent({
        eventType: 'link_views_batch_synced',
        actorRole: 'admin',
        actorId: req.auth?.sub,
        ipAddress: getClientIp(req),
        path: req.path,
        details: { syncedCount, skippedCount, failedCount, totalChecked: targets.length },
      });

      res.json({ ok: true, syncedCount, skippedCount, failedCount, results });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to sync link views.' });
    }
  });

  app.post('/api/admin/categories', requireAuth(['admin']), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const name = cleanText(req.body?.name, 80);
      const description = cleanText(req.body?.description, 240);
      if (!name) {
        res.status(400).json({ error: 'Category name is required.' });
        return;
      }
      const category = await createCategory({ name, description: description || undefined });
      res.status(201).json({ ok: true, category });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to create category.' });
    }
  });

  app.patch('/api/admin/categories/:id', requireAuth(['admin']), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const id = String(req.params.id || '');
      const updates: { name?: string; description?: string; sortOrder?: number } = {};
      if (typeof req.body?.name === 'string') {
        const cleanName = cleanText(req.body.name, 80);
        if (!cleanName) {
          res.status(400).json({ error: 'Category name cannot be empty.' });
          return;
        }
        updates.name = cleanName;
      }
      if (typeof req.body?.description === 'string') {
        updates.description = cleanText(req.body.description, 240);
      }
      if (typeof req.body?.sortOrder === 'number' && Number.isFinite(req.body.sortOrder)) {
        updates.sortOrder = Math.round(req.body.sortOrder);
      }
      const category = await updateCategory(id, updates);
      if (!category) {
        res.status(404).json({ error: 'Category not found.' });
        return;
      }
      res.json({ ok: true, category });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to update category.' });
    }
  });

  app.delete('/api/admin/categories/:id', requireAuth(['admin']), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id || '');
      if (!(await deleteCategory(id))) {
        res.status(404).json({ error: 'Category not found.' });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/admin/banners', requireAuth(['admin']), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const id = cleanText(req.body?.id, 80) || undefined;
      const bannerKey = cleanText(req.body?.bannerKey, 80) || `banner-${Date.now()}`;
      const eyebrow = cleanText(req.body?.eyebrow, 100) || undefined;
      const title = cleanText(req.body?.title, 180);
      const subtitle = cleanText(req.body?.subtitle, 500) || undefined;
      const ctaLabel = cleanText(req.body?.ctaLabel, 80) || undefined;
      const ctaUrl = cleanText(req.body?.ctaUrl, 400) || undefined;
      const imageUrl = cleanText(req.body?.imageUrl, 600) || undefined;
      const videoUrl = cleanText(req.body?.videoUrl, 600) || undefined;
      const mediaAssetId = cleanText(req.body?.mediaAssetId, 80) || undefined;
      const videoAssetId = cleanText(req.body?.videoAssetId, 80) || undefined;
      const isActive = req.body?.isActive !== false;
      const sortOrder = typeof req.body?.sortOrder === 'number' ? req.body.sortOrder : undefined;

      if (!title) {
        res.status(400).json({ error: 'Banner title is required.' });
        return;
      }
      if (imageUrl && !isValidMediaUrl(imageUrl)) {
        res.status(400).json({ error: 'Banner image URL must be a permanent media URL (expiring signed URLs are not allowed).' });
        return;
      }
      if (videoUrl && !isValidMediaUrl(videoUrl)) {
        res.status(400).json({ error: 'Banner video URL must be a permanent media URL.' });
        return;
      }
      if (ctaUrl && !isValidLinkUrl(ctaUrl)) {
        res.status(400).json({ error: 'Banner link must be an internal path (/...) or valid http(s) URL.' });
        return;
      }

      const banner = await upsertHomepageBanner({
        id,
        bannerKey,
        eyebrow,
        title,
        subtitle,
        ctaLabel,
        ctaUrl,
        mediaAssetId,
        imageUrl,
        videoAssetId,
        videoUrl,
        isActive,
        sortOrder,
      });
      res.status(201).json({ ok: true, banner });
    } catch (err) {
      next(err);
    }
  });

  app.patch('/api/admin/banners/:id', requireAuth(['admin']), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id || '');
      const overview = await getAdminOverviewData();
      const existing = (overview.homepageBanners || []).find((b) => b.id === id);
      if (!existing) {
        res.status(404).json({ error: 'Banner not found.' });
        return;
      }
      const title =
        typeof req.body?.title === 'string' && cleanText(req.body.title, 180)
          ? cleanText(req.body.title, 180)
          : existing.title;
      const imageUrl =
        typeof req.body?.imageUrl === 'string'
          ? cleanText(req.body.imageUrl, 600)
          : existing.imageUrl || '';
      const videoUrl =
        typeof req.body?.videoUrl === 'string'
          ? cleanText(req.body.videoUrl, 600)
          : existing.videoUrl || '';
      const ctaUrl =
        typeof req.body?.ctaUrl === 'string'
          ? cleanText(req.body.ctaUrl, 400)
          : existing.ctaUrl || '';

      if (imageUrl && !isValidMediaUrl(imageUrl)) {
        res.status(400).json({ error: 'Invalid banner image URL.' });
        return;
      }
      if (videoUrl && !isValidMediaUrl(videoUrl)) {
        res.status(400).json({ error: 'Invalid banner video URL.' });
        return;
      }
      if (ctaUrl && !isValidLinkUrl(ctaUrl)) {
        res.status(400).json({ error: 'Invalid CTA URL.' });
        return;
      }

      const banner = await upsertHomepageBanner({
        id,
        bannerKey:
          typeof req.body?.bannerKey === 'string' && cleanText(req.body.bannerKey, 80)
            ? cleanText(req.body.bannerKey, 80)
            : existing.bannerKey,
        eyebrow:
          typeof req.body?.eyebrow === 'string'
            ? cleanText(req.body.eyebrow, 100) || undefined
            : existing.eyebrow,
        title,
        subtitle:
          typeof req.body?.subtitle === 'string'
            ? cleanText(req.body.subtitle, 500) || undefined
            : existing.subtitle,
        ctaLabel:
          typeof req.body?.ctaLabel === 'string'
            ? cleanText(req.body.ctaLabel, 80) || undefined
            : existing.ctaLabel,
        ctaUrl: ctaUrl || undefined,
        mediaAssetId: imageUrl ? existing.mediaAssetId : undefined,
        imageUrl: imageUrl || undefined,
        videoAssetId: videoUrl ? existing.videoAssetId : undefined,
        videoUrl: videoUrl || undefined,
        isActive: typeof req.body?.isActive === 'boolean' ? req.body.isActive : existing.isActive,
        sortOrder: typeof req.body?.sortOrder === 'number' ? req.body.sortOrder : existing.sortOrder,
      });
      res.json({ ok: true, banner });
    } catch (err) {
      next(err);
    }
  });

  app.delete('/api/admin/banners/:id', requireAuth(['admin']), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id || '');
      if (!(await deleteHomepageBanner(id))) {
        res.status(404).json({ error: 'Banner not found.' });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  app.patch('/api/admin/site-config', requireAuth(['admin']), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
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
      const body = req.body || {};
      const updates: Partial<SiteContentConfig> = {};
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
          const isImageKey =
            key === 'heroImageUrl' ||
            key === 'sponsorshipHeroImageUrl' ||
            key === 'officialShowcaseImageUrl';
          const val = cleanText(body[key], isImageKey ? 2000 : 500);
          if (isImageKey && !isValidMediaUrl(val)) {
            res.status(400).json({
              error: 'Image URL must be a permanent uploaded path, asset path, or non-expiring http(s) URL.',
            });
            return;
          }
          (updates as Record<string, unknown>)[key] = val;
        }
      }
      if (Array.isArray(body.cards)) {
        updates.cards = body.cards.slice(0, 6).map((c: Record<string, unknown>, idx: number) => {
          const rawPath = cleanText(c.path, 80);
          return {
            id: cleanText(c.id, 60) || `card-${idx + 1}`,
            eyebrow: cleanText(c.eyebrow, 80),
            title: cleanText(c.title, 120),
            description: cleanText(c.description, 400),
            ctaLabel: cleanText(c.ctaLabel, 80),
            path: allowedPaths.has(rawPath) ? rawPath : '/creator-network',
          };
        });
      }
      if (body.pages && typeof body.pages === 'object') {
        const p = body.pages as Record<string, Record<string, unknown>>;
        const pageUpdates: Record<string, Record<string, unknown>> = {};
        const pageKeys = [
          'artists',
          'creatorNetwork',
          'featuredCreators',
          'industryPartners',
          'sponsorship',
          'supportCreators',
          'about',
          'contact',
        ];
        for (const pk of pageKeys) {
          if (p[pk] && typeof p[pk] === 'object') {
            const entry: Record<string, unknown> = {};
            if (typeof p[pk].eyebrow === 'string') entry.eyebrow = cleanText(p[pk].eyebrow, 160);
            if (typeof p[pk].title === 'string') entry.title = cleanText(p[pk].title, 260);
            if (typeof p[pk].subtitle === 'string') entry.subtitle = cleanText(p[pk].subtitle, 800);
            if (typeof p[pk].imageUrl === 'string') {
              const img = cleanText(p[pk].imageUrl, 2000);
              if (img && !isValidMediaUrl(img)) {
                res.status(400).json({ error: `Invalid or expiring image URL for ${pk}.` });
                return;
              }
              entry.imageUrl = img;
            }
            if (pk === 'about') {
              if (typeof p[pk].visionTitle === 'string') entry.visionTitle = cleanText(p[pk].visionTitle, 120);
              if (typeof p[pk].visionBody === 'string') entry.visionBody = cleanText(p[pk].visionBody, 600);
              if (typeof p[pk].missionTitle === 'string') entry.missionTitle = cleanText(p[pk].missionTitle, 120);
              if (typeof p[pk].missionBody === 'string') entry.missionBody = cleanText(p[pk].missionBody, 600);
            }
            if (pk === 'contact' && typeof p[pk].contactEmail === 'string') {
              entry.contactEmail = cleanText(p[pk].contactEmail, 160);
            }
            pageUpdates[pk] = entry;
          }
        }
        updates.pages = pageUpdates as unknown as SiteContentConfig['pages'];
      }
      const siteConfig = await updateSiteContentConfig(updates);
      await logSecurityEvent({
        eventType: 'site_config_updated',
        actorRole: 'admin',
        actorId: req.auth?.sub,
        ipAddress: getClientIp(req),
        path: req.path,
      });
      res.json({ ok: true, siteConfig });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/admin/featured-creators', requireAuth(['admin']), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const name = cleanText(req.body?.name, 120);
      const primaryRole = cleanText(req.body?.primaryRole, 120) || 'Featured Creator';
      const categories = cleanTextArray(req.body?.categories, 8, 60);
      const imageUrl = cleanText(req.body?.imageUrl, 2000);
      const mediaAssetId = cleanText(req.body?.mediaAssetId, 80) || undefined;
      const portraitTone = (cleanText(req.body?.portraitTone, 20) || 'gold') as 'gold' | 'cobalt' | 'ember' | 'stone';
      const portfolioSummary =
        cleanText(req.body?.portfolioSummary, 800) ||
        `${name || 'Creator'} showcase profile on VYBZ NETWORK.`;
      const availableFormats = cleanTextArray(req.body?.availableFormats, 8, 120);
      const isIllustrativeSample = Boolean(req.body?.isIllustrativeSample);
      const isVerified =
        typeof req.body?.isVerified === 'boolean' ? req.body.isVerified : !isIllustrativeSample;
      const countryLabel = cleanText(req.body?.countryLabel, 160) || undefined;
      const audienceStatsLabel = cleanText(req.body?.audienceStatsLabel, 200) || undefined;
      const languagesLabel = cleanText(req.body?.languagesLabel, 160) || undefined;
      const previousCampaignsLabel = cleanText(req.body?.previousCampaignsLabel, 200) || undefined;

      if (!name) {
        res.status(400).json({ error: 'Creator name is required.' });
        return;
      }
      if (imageUrl && !isValidMediaUrl(imageUrl)) {
        res.status(400).json({ error: 'Image URL must be a permanent uploaded or non-expiring http(s) URL.' });
        return;
      }
      const profile = await createFeaturedCreatorProfile({
        name,
        primaryRole,
        categories: categories.length > 0 ? categories : [primaryRole.split('/')[0].trim() || 'Entertainment'],
        isIllustrativeSample,
        isVerified,
        mediaAssetId,
        imageUrl: imageUrl || undefined,
        portraitTone: ['gold', 'cobalt', 'ember', 'stone'].includes(portraitTone) ? portraitTone : 'gold',
        countryLabel,
        audienceStatsLabel,
        languagesLabel,
        previousCampaignsLabel,
        portfolioSummary,
        availableFormats,
      });
      res.status(201).json({ ok: true, profile });
    } catch (err) {
      next(err);
    }
  });

  app.patch('/api/admin/featured-creators/:id', requireAuth(['admin']), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id || '');
      const updates: Record<string, unknown> = {};
      if (typeof req.body?.name === 'string' && cleanText(req.body.name, 120)) updates.name = cleanText(req.body.name, 120);
      if (typeof req.body?.primaryRole === 'string' && cleanText(req.body.primaryRole, 120)) {
        updates.primaryRole = cleanText(req.body.primaryRole, 120);
      }
      if (Array.isArray(req.body?.categories)) {
        const cats = cleanTextArray(req.body.categories, 8, 60);
        if (cats.length > 0) updates.categories = cats;
      }
      updates.isIllustrativeSample =
        typeof req.body?.isIllustrativeSample === 'boolean' ? req.body.isIllustrativeSample : false;
      if (typeof req.body?.isVerified === 'boolean') {
        updates.isVerified = req.body.isVerified;
      }
      if (typeof req.body?.mediaAssetId === 'string') updates.mediaAssetId = cleanText(req.body.mediaAssetId, 80);
      if (typeof req.body?.imageUrl === 'string') {
        const imageUrl = cleanText(req.body.imageUrl, 2000);
        if (imageUrl && !isValidMediaUrl(imageUrl)) {
          res.status(400).json({ error: 'Invalid or expiring image URL.' });
          return;
        }
        updates.imageUrl = imageUrl;
      }
      if (
        typeof req.body?.portraitTone === 'string' &&
        ['gold', 'cobalt', 'ember', 'stone'].includes(req.body.portraitTone)
      ) {
        updates.portraitTone = req.body.portraitTone;
      }
      if (typeof req.body?.countryLabel === 'string') updates.countryLabel = cleanText(req.body.countryLabel, 160);
      if (typeof req.body?.audienceStatsLabel === 'string') {
        updates.audienceStatsLabel = cleanText(req.body.audienceStatsLabel, 200);
      }
      if (typeof req.body?.languagesLabel === 'string') updates.languagesLabel = cleanText(req.body.languagesLabel, 160);
      if (typeof req.body?.previousCampaignsLabel === 'string') {
        updates.previousCampaignsLabel = cleanText(req.body.previousCampaignsLabel, 200);
      }
      if (typeof req.body?.portfolioSummary === 'string') {
        updates.portfolioSummary = cleanText(req.body.portfolioSummary, 800);
      }
      if (Array.isArray(req.body?.availableFormats)) {
        const fmts = cleanTextArray(req.body.availableFormats, 8, 120);
        if (fmts.length > 0) updates.availableFormats = fmts;
      }
      if (typeof req.body?.safeguardingNote === 'string') {
        updates.safeguardingNote = cleanText(req.body.safeguardingNote, 400);
      }
      if (typeof req.body?.disclaimer === 'string' && cleanText(req.body.disclaimer, 400)) {
        updates.disclaimer = cleanText(req.body.disclaimer, 400);
      }
      const updated = await updateFeaturedCreatorProfile(id, updates);
      if (!updated) {
        res.status(404).json({ error: 'Featured creator not found.' });
        return;
      }
      res.json({ ok: true, profile: updated });
    } catch (err) {
      next(err);
    }
  });

  app.delete('/api/admin/featured-creators/:id', requireAuth(['admin']), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id || '');
      if (!(await deleteFeaturedCreatorProfile(id))) {
        res.status(404).json({ error: 'Featured creator not found.' });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/admin/section-posts', requireAuth(['admin']), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const section = cleanText(req.body?.section, 50) as SectionTarget;
      const badge = cleanText(req.body?.badge, 80) || 'Official Update';
      const title = cleanText(req.body?.title, 160);
      const description = cleanText(req.body?.description, 1200);
      const body = cleanText(req.body?.body, 15000);
      const categoryId = cleanText(req.body?.categoryId, 80);
      const categoryName = cleanText(req.body?.categoryName, 80);
      const tags = parseTagsInput(req.body?.tags);
      const featuredImageId = cleanText(req.body?.featuredImageId, 80);
      const imageUrl = cleanText(req.body?.imageUrl, 600);
      const videoAssetId = cleanText(req.body?.videoAssetId, 80);
      const videoUrl = cleanText(req.body?.videoUrl, 600);
      const linkLabel = cleanText(req.body?.linkLabel, 80);
      const linkUrl = cleanText(req.body?.linkUrl, 400);
      const rawStatus = cleanText(req.body?.status, 20);
      const status: PostPublishStatus =
        rawStatus === 'draft' || rawStatus === 'archived' || rawStatus === 'published'
          ? rawStatus
          : req.body?.isActive === false
            ? 'draft'
            : 'published';
      const isFeatured = Boolean(req.body?.isFeatured);

      if (!VALID_SECTIONS.has(section) || !title || !description) {
        res.status(400).json({ error: 'Valid section, title, and description are required.' });
        return;
      }
      if (imageUrl && !isValidMediaUrl(imageUrl)) {
        res.status(400).json({
          error: 'Image URL must be a permanent uploaded path or non-expiring http(s) URL.',
        });
        return;
      }
      if (videoUrl && !isValidMediaUrl(videoUrl)) {
        res.status(400).json({
          error: 'Video URL must be a permanent uploaded path or non-expiring http(s) URL.',
        });
        return;
      }
      if (linkUrl && !isValidLinkUrl(linkUrl)) {
        res.status(400).json({ error: 'Optional link must be a site path (/...) or http(s) URL.' });
        return;
      }

      const post = await createAdminSectionPost({
        section,
        badge,
        title,
        description,
        body: body || undefined,
        categoryId: categoryId || undefined,
        categoryName: categoryName || undefined,
        tags,
        featuredImageId: featuredImageId || undefined,
        imageUrl: imageUrl || undefined,
        videoAssetId: videoAssetId || undefined,
        videoUrl: videoUrl || undefined,
        linkLabel: linkLabel || undefined,
        linkUrl: linkUrl || undefined,
        status,
        isActive: status === 'published',
        isFeatured,
      });

      await logSecurityEvent({
        eventType: 'post_created',
        actorRole: 'admin',
        actorId: req.auth?.sub,
        ipAddress: getClientIp(req),
        path: req.path,
        details: { postId: post.id, status: post.status, section: post.section },
      });

      res.status(201).json({ ok: true, post });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to create post.' });
    }
  });

  app.patch('/api/admin/section-posts/:id', requireAuth(['admin']), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id || '');
      const updates: Record<string, unknown> = {};
      const section = cleanText(req.body?.section, 50) as SectionTarget;
      if (section && VALID_SECTIONS.has(section)) updates.section = section;
      if (typeof req.body?.badge === 'string') updates.badge = cleanText(req.body.badge, 80);
      if (typeof req.body?.title === 'string') updates.title = cleanText(req.body.title, 160);
      if (typeof req.body?.description === 'string') updates.description = cleanText(req.body.description, 1200);
      if (typeof req.body?.body === 'string') updates.body = cleanText(req.body.body, 15000);
      if (typeof req.body?.categoryId === 'string') updates.categoryId = cleanText(req.body.categoryId, 80);
      if (typeof req.body?.categoryName === 'string') updates.categoryName = cleanText(req.body.categoryName, 80);
      if (req.body?.tags !== undefined) updates.tags = parseTagsInput(req.body.tags);
      if (typeof req.body?.featuredImageId === 'string') updates.featuredImageId = cleanText(req.body.featuredImageId, 80);
      if (typeof req.body?.videoAssetId === 'string') updates.videoAssetId = cleanText(req.body.videoAssetId, 80);

      if (typeof req.body?.imageUrl === 'string') {
        const imageUrl = cleanText(req.body.imageUrl, 600);
        if (imageUrl && !isValidMediaUrl(imageUrl)) {
          res.status(400).json({ error: 'Image URL must be permanent (expiring signed URLs are rejected).' });
          return;
        }
        updates.imageUrl = imageUrl;
      }
      if (typeof req.body?.videoUrl === 'string') {
        const videoUrl = cleanText(req.body.videoUrl, 600);
        if (videoUrl && !isValidMediaUrl(videoUrl)) {
          res.status(400).json({ error: 'Video URL must be permanent.' });
          return;
        }
        updates.videoUrl = videoUrl;
      }
      if (typeof req.body?.linkLabel === 'string') updates.linkLabel = cleanText(req.body.linkLabel, 80);
      if (typeof req.body?.linkUrl === 'string') {
        const linkUrl = cleanText(req.body.linkUrl, 400);
        if (linkUrl && !isValidLinkUrl(linkUrl)) {
          res.status(400).json({ error: 'Optional link must be a site path (/...) or http(s) URL.' });
          return;
        }
        updates.linkUrl = linkUrl;
      }
      if (typeof req.body?.status === 'string' && ['draft', 'published', 'archived'].includes(req.body.status)) {
        updates.status = req.body.status;
      }
      if (typeof req.body?.isActive === 'boolean') updates.isActive = req.body.isActive;
      if (typeof req.body?.isFeatured === 'boolean') updates.isFeatured = req.body.isFeatured;

      const updated = await updateAdminSectionPost(id, updates);
      if (!updated) {
        res.status(404).json({ error: 'Section post not found.' });
        return;
      }
      await logSecurityEvent({
        eventType: 'post_updated',
        actorRole: 'admin',
        actorId: req.auth?.sub,
        ipAddress: getClientIp(req),
        path: req.path,
        details: { postId: updated.id, status: updated.status },
      });
      res.json({ ok: true, post: updated });
    } catch (err) {
      next(err);
    }
  });

  app.delete('/api/admin/section-posts/:id', requireAuth(['admin']), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id || '');
      if (!(await deleteAdminSectionPost(id))) {
        res.status(404).json({ error: 'Section post not found.' });
        return;
      }
      await logSecurityEvent({
        eventType: 'post_deleted',
        actorRole: 'admin',
        actorId: req.auth?.sub,
        ipAddress: getClientIp(req),
        path: req.path,
        details: { postId: id },
      });
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  app.patch('/api/admin/artist-submissions/:id', requireAuth(['admin']), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id || '');
      const status = cleanText(req.body.status, 30) as ReviewStatus;
      if (!['pending_review', 'approved', 'rejected'].includes(status)) {
        res.status(400).json({ error: 'Invalid review status.' });
        return;
      }
      const baseViews = typeof req.body.baseViews === 'number' ? req.body.baseViews : undefined;
      const liveRatePerSec = typeof req.body.liveRatePerSec === 'number' ? req.body.liveRatePerSec : undefined;
      const adminNote = typeof req.body.adminNote === 'string' ? cleanText(req.body.adminNote, 400) : undefined;
      const songTitle = typeof req.body.songTitle === 'string' ? cleanText(req.body.songTitle, 160) : undefined;
      const platform = typeof req.body.platform === 'string' ? cleanText(req.body.platform, 80) : undefined;
      const contentLink = typeof req.body.contentLink === 'string' ? cleanText(req.body.contentLink, 400) : undefined;
      const objective = typeof req.body.objective === 'string' ? cleanText(req.body.objective, 180) : undefined;
      const notes = typeof req.body.notes === 'string' ? cleanText(req.body.notes, 600) : undefined;
      if (contentLink && !isValidHttpUrl(contentLink)) {
        res.status(400).json({ error: 'Content link must begin with http:// or https://.' });
        return;
      }

      const updated = await reviewArtistSubmission(id, {
        status,
        adminNote,
        baseViews,
        liveRatePerSec,
        songTitle: songTitle || undefined,
        platform: platform || undefined,
        contentLink: contentLink || undefined,
        objective,
        notes,
        syncApprovedAt: typeof req.body.baseViews === 'number' ? new Date().toISOString() : undefined,
      });
      if (!updated) {
        res.status(404).json({ error: 'Artist submission not found.' });
        return;
      }
      res.json({ ok: true, submission: updated });
    } catch (err) {
      next(err);
    }
  });

  app.delete('/api/admin/artist-submissions/:id', requireAuth(['admin']), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id || '');
      if (!(await deleteArtistSubmission(id))) {
        res.status(404).json({ error: 'Artist submission not found.' });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  app.patch('/api/admin/creator-posts/:id', requireAuth(['admin']), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id || '');
      const status = cleanText(req.body.status, 30) as ReviewStatus;
      if (!['pending_review', 'approved', 'rejected'].includes(status)) {
        res.status(400).json({ error: 'Invalid review status.' });
        return;
      }
      const baseViews = typeof req.body.baseViews === 'number' ? req.body.baseViews : undefined;
      const liveRatePerSec = typeof req.body.liveRatePerSec === 'number' ? req.body.liveRatePerSec : undefined;
      const bonusEarningsUsd = typeof req.body.bonusEarningsUsd === 'number' ? req.body.bonusEarningsUsd : undefined;
      const earningPer1kViewsUsd = typeof req.body.earningPer1kViewsUsd === 'number' ? req.body.earningPer1kViewsUsd : undefined;
      const adminNote = typeof req.body.adminNote === 'string' ? cleanText(req.body.adminNote, 400) : undefined;
      const title = typeof req.body.title === 'string' ? cleanText(req.body.title, 160) : undefined;
      const platform = typeof req.body.platform === 'string' ? cleanText(req.body.platform, 60) : undefined;
      const contentUrl = typeof req.body.contentUrl === 'string' ? cleanText(req.body.contentUrl, 400) : undefined;
      const songOrCampaign = typeof req.body.songOrCampaign === 'string' ? cleanText(req.body.songOrCampaign, 180) : undefined;
      const notes = typeof req.body.notes === 'string' ? cleanText(req.body.notes, 600) : undefined;
      if (contentUrl && !isValidHttpUrl(contentUrl)) {
        res.status(400).json({ error: 'Content URL must begin with http:// or https://.' });
        return;
      }
      const rawQuality = cleanText(req.body.qualityRating, 30);
      const qualityRating: PostQualityRating | undefined = ['excellent', 'good', 'needs_work', 'poor'].includes(rawQuality)
        ? (rawQuality as PostQualityRating)
        : undefined;
      const qualityFeedback = typeof req.body.qualityFeedback === 'string'
        ? cleanText(req.body.qualityFeedback, 500)
        : undefined;
      const prizeAwardedUsd =
        typeof req.body.prizeAwardedUsd === 'number' && Number.isFinite(req.body.prizeAwardedUsd)
          ? Math.max(0, req.body.prizeAwardedUsd)
          : undefined;
      const campaignId = typeof req.body.campaignId === 'string' ? cleanText(req.body.campaignId, 120) : undefined;
      const soundTitle = typeof req.body.soundTitle === 'string' ? cleanText(req.body.soundTitle, 160) : undefined;

      const updated = await reviewCreatorPost(id, {
        status,
        adminNote,
        baseViews,
        liveRatePerSec,
        bonusEarningsUsd,
        earningPer1kViewsUsd,
        title: title || undefined,
        platform: platform || undefined,
        contentUrl: contentUrl || undefined,
        songOrCampaign,
        notes,
        syncApprovedAt: typeof req.body.baseViews === 'number' ? new Date().toISOString() : undefined,
        qualityRating,
        qualityFeedback,
        prizeAwardedUsd,
        campaignId,
        soundTitle,
      });
      if (!updated) {
        res.status(404).json({ error: 'Creator post not found.' });
        return;
      }
      res.json({ ok: true, post: updated });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/admin/creator-posts/:id/promote-winner', requireAuth(['admin']), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id || '');
      const amountWonUsd = typeof req.body?.amountWonUsd === 'number' ? req.body.amountWonUsd : undefined;
      const quote = typeof req.body?.quote === 'string' ? cleanText(req.body.quote, 320) : undefined;
      const winner = await promoteCreatorPostToWinner(id, { amountWonUsd, quote });
      if (!winner) {
        res.status(404).json({ error: 'Creator post not found.' });
        return;
      }
      res.status(201).json({ ok: true, winner });
    } catch (err) {
      next(err);
    }
  });

  // ==================== ADMIN SOUND CAMPAIGNS & WINNERS ====================

  app.get('/api/admin/sound-campaigns', requireAuth(['admin']), async (_req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const campaigns = await getPublicSoundCampaignsData({ includeAllStatuses: true });
      res.json({ campaigns });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/admin/sound-campaigns', requireAuth(['admin']), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const title = cleanText(req.body?.title, 140);
      const soundTitle = cleanText(req.body?.soundTitle, 140);
      const soundUrl = cleanText(req.body?.soundUrl, 500);
      const artistStageName = cleanText(req.body?.artistStageName, 120) || 'VYBZ Artist';
      const artistHandle = cleanText(req.body?.artistHandle, 60) || undefined;
      const rawCover = typeof req.body?.coverImageUrl === 'string' ? cleanText(req.body.coverImageUrl, 500) : '';
      const coverImageUrl = rawCover && (isValidMediaUrl(rawCover) || isValidHttpUrl(rawCover)) ? rawCover : undefined;
      const accentColor = cleanText(req.body?.accentColor, 20) || '#3d281f';
      const prizePoolUsd = Number(req.body?.prizePoolUsd || 0);
      const daysInput = Number(req.body?.durationDays || 14);
      const rawEndsAt = cleanText(req.body?.endsAt, 60);
      const endsAt =
        rawEndsAt && Number.isFinite(Date.parse(rawEndsAt))
          ? new Date(rawEndsAt).toISOString()
          : new Date(Date.now() + Math.max(1, Math.min(365, Math.floor(daysInput || 14))) * 86400000).toISOString();
      const soundsCount = Number(req.body?.soundsCount || 1);
      const requirements = cleanText(req.body?.requirements, 1200) || 'Use this official sound on TikTok and paste your video link on VYBZ for quality review.';
      const inspirationNotes = cleanText(req.body?.inspirationNotes, 800) || undefined;
      const rawStatus = cleanText(req.body?.status, 30);
      const status: SoundCampaignStatus = ['pending_review', 'active', 'ended', 'rejected'].includes(rawStatus)
        ? (rawStatus as SoundCampaignStatus)
        : 'active';
      const isFeatured = Boolean(req.body?.isFeatured);

      if (!title || !soundTitle || !isValidHttpUrl(soundUrl)) {
        res.status(400).json({ error: 'Campaign title, sound title, and valid http(s) sound link are required.' });
        return;
      }

      const campaign = await createSoundCampaign({
        artistStageName,
        artistHandle,
        title,
        soundTitle,
        soundUrl,
        coverImageUrl,
        accentColor,
        prizePoolUsd: Number.isFinite(prizePoolUsd) ? Math.max(0, prizePoolUsd) : 0,
        endsAt,
        soundsCount: Number.isFinite(soundsCount) ? soundsCount : 1,
        requirements,
        inspirationNotes,
        status,
        isFeatured,
      });

      res.status(201).json({ ok: true, campaign });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to create sound campaign.' });
    }
  });

  app.patch('/api/admin/sound-campaigns/:id', requireAuth(['admin']), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id || '');
      const updates: Parameters<typeof updateSoundCampaign>[1] = {};
      if (typeof req.body?.title === 'string') updates.title = cleanText(req.body.title, 140);
      if (typeof req.body?.soundTitle === 'string') updates.soundTitle = cleanText(req.body.soundTitle, 140);
      if (typeof req.body?.soundUrl === 'string') {
        const u = cleanText(req.body.soundUrl, 500);
        if (!isValidHttpUrl(u)) {
          res.status(400).json({ error: 'Sound URL must start with http:// or https://.' });
          return;
        }
        updates.soundUrl = u;
      }
      if (typeof req.body?.artistStageName === 'string') updates.artistStageName = cleanText(req.body.artistStageName, 120);
      if (typeof req.body?.artistHandle === 'string') updates.artistHandle = cleanText(req.body.artistHandle, 60);
      if (typeof req.body?.coverImageUrl === 'string') {
        const rawCover = cleanText(req.body.coverImageUrl, 500);
        updates.coverImageUrl = rawCover && (isValidMediaUrl(rawCover) || isValidHttpUrl(rawCover)) ? rawCover : '';
      }
      if (typeof req.body?.accentColor === 'string') updates.accentColor = cleanText(req.body.accentColor, 20);
      if (typeof req.body?.prizePoolUsd === 'number') updates.prizePoolUsd = req.body.prizePoolUsd;
      if (typeof req.body?.endsAt === 'string' && Number.isFinite(Date.parse(req.body.endsAt))) {
        updates.endsAt = new Date(req.body.endsAt).toISOString();
      }
      if (typeof req.body?.soundsCount === 'number') updates.soundsCount = req.body.soundsCount;
      if (typeof req.body?.requirements === 'string') updates.requirements = cleanText(req.body.requirements, 1200);
      if (typeof req.body?.inspirationNotes === 'string') updates.inspirationNotes = cleanText(req.body.inspirationNotes, 800);
      if (typeof req.body?.adminNote === 'string') updates.adminNote = cleanText(req.body.adminNote, 400);
      if (typeof req.body?.isFeatured === 'boolean') updates.isFeatured = req.body.isFeatured;
      if (typeof req.body?.status === 'string' && ['pending_review', 'active', 'ended', 'rejected'].includes(req.body.status)) {
        updates.status = req.body.status as SoundCampaignStatus;
      }
      const updated = await updateSoundCampaign(id, updates);
      if (!updated) {
        res.status(404).json({ error: 'Sound campaign not found.' });
        return;
      }
      res.json({ ok: true, campaign: updated });
    } catch (err) {
      next(err);
    }
  });

  app.delete('/api/admin/sound-campaigns/:id', requireAuth(['admin']), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id || '');
      if (!(await deleteSoundCampaign(id))) {
        res.status(404).json({ error: 'Sound campaign not found.' });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/admin/winners', requireAuth(['admin']), async (_req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const winners = await getPublicWinners(true);
      res.json({ winners });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/admin/winners', requireAuth(['admin']), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const creatorName = cleanText(req.body?.creatorName, 120);
      const handle = cleanText(req.body?.handle, 60) || creatorName.toLowerCase().replace(/[^a-z0-9._]/g, '');
      const country = cleanText(req.body?.country, 80) || 'Pan-Africa';
      const campaignTitle = cleanText(req.body?.campaignTitle, 140);
      const soundTitle = cleanText(req.body?.soundTitle, 140) || campaignTitle;
      const rawVideo = typeof req.body?.videoUrl === 'string' ? cleanText(req.body.videoUrl, 500) : '';
      const videoUrl = rawVideo && isValidHttpUrl(rawVideo) ? rawVideo : undefined;
      const rawPhoto = typeof req.body?.photoUrl === 'string' ? cleanText(req.body.photoUrl, 500) : '';
      const photoUrl = rawPhoto && (isValidMediaUrl(rawPhoto) || isValidHttpUrl(rawPhoto)) ? rawPhoto : undefined;
      const amountWonUsd = Number(req.body?.amountWonUsd || 0);
      const viewsCount = Number(req.body?.viewsCount || 0);
      const quote = typeof req.body?.quote === 'string' ? cleanText(req.body.quote, 320) : undefined;
      const isVerified = Boolean(req.body?.isVerified);
      const isPublished = req.body?.isPublished !== false;

      if (!creatorName || !campaignTitle) {
        res.status(400).json({ error: 'Winner creator name and campaign title are required.' });
        return;
      }

      const winner = await createWinnerPost({
        creatorName,
        handle: handle || 'creator',
        country,
        campaignTitle,
        soundTitle,
        videoUrl,
        photoUrl,
        amountWonUsd: Number.isFinite(amountWonUsd) ? Math.max(0, amountWonUsd) : 0,
        viewsCount: Number.isFinite(viewsCount) ? Math.max(0, viewsCount) : 0,
        quote,
        isVerified,
        isPublished,
      });

      res.status(201).json({ ok: true, winner });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to post winner.' });
    }
  });

  app.patch('/api/admin/winners/:id', requireAuth(['admin']), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id || '');
      const updates: Parameters<typeof updateWinnerPost>[1] = {};
      if (typeof req.body?.creatorName === 'string') updates.creatorName = cleanText(req.body.creatorName, 120);
      if (typeof req.body?.handle === 'string') updates.handle = cleanText(req.body.handle, 60);
      if (typeof req.body?.country === 'string') updates.country = cleanText(req.body.country, 80);
      if (typeof req.body?.campaignTitle === 'string') updates.campaignTitle = cleanText(req.body.campaignTitle, 140);
      if (typeof req.body?.soundTitle === 'string') updates.soundTitle = cleanText(req.body.soundTitle, 140);
      if (typeof req.body?.quote === 'string') updates.quote = cleanText(req.body.quote, 320);
      if (typeof req.body?.amountWonUsd === 'number') updates.amountWonUsd = req.body.amountWonUsd;
      if (typeof req.body?.viewsCount === 'number') updates.viewsCount = req.body.viewsCount;
      if (typeof req.body?.isVerified === 'boolean') updates.isVerified = req.body.isVerified;
      if (typeof req.body?.isPublished === 'boolean') updates.isPublished = req.body.isPublished;
      const updated = await updateWinnerPost(id, updates);
      if (!updated) {
        res.status(404).json({ error: 'Winner post not found.' });
        return;
      }
      res.json({ ok: true, winner: updated });
    } catch (err) {
      next(err);
    }
  });

  app.delete('/api/admin/winners/:id', requireAuth(['admin']), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id || '');
      if (!(await deleteWinnerPost(id))) {
        res.status(404).json({ error: 'Winner post not found.' });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  app.delete('/api/admin/creator-posts/:id', requireAuth(['admin']), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id || '');
      if (!(await deleteCreatorPost(id))) {
        res.status(404).json({ error: 'Creator post not found.' });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  app.patch('/api/admin/creators/:id', requireAuth(['admin']), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id || '');
      const updates: Record<string, unknown> = {};
      if (typeof req.body?.manualAdjustmentUsd === 'number' && Number.isFinite(req.body.manualAdjustmentUsd)) {
        updates.manualAdjustmentUsd = req.body.manualAdjustmentUsd;
      }
      if (req.body?.accountStatus === 'active' || req.body?.accountStatus === 'suspended') {
        updates.accountStatus = req.body.accountStatus;
      }
      if (typeof req.body?.adminDashboardNote === 'string') {
        updates.adminDashboardNote = cleanText(req.body.adminDashboardNote, 500);
      }
      if (typeof req.body?.stageName === 'string' && cleanText(req.body.stageName, 120)) {
        updates.stageName = cleanText(req.body.stageName, 120);
      }
      if (typeof req.body?.fullName === 'string' && cleanText(req.body.fullName, 120)) {
        updates.fullName = cleanText(req.body.fullName, 120);
      }
      if (typeof req.body?.email === 'string') {
        const nextEmail = cleanText(req.body.email, 160).toLowerCase();
        if (!EMAIL_REGEX.test(nextEmail)) {
          res.status(400).json({ error: 'Please enter a valid creator email address.' });
          return;
        }
        const ov = await getAdminOverviewData();
        if (ov.creators.some((c) => c.id !== id && c.email.toLowerCase() === nextEmail)) {
          res.status(400).json({ error: 'Another creator account already uses that email.' });
          return;
        }
        updates.email = nextEmail;
      }
      if (typeof req.body?.country === 'string') updates.country = cleanText(req.body.country, 80);
      if (typeof req.body?.city === 'string') updates.city = cleanText(req.body.city, 80);
      if (typeof req.body?.whatsapp === 'string') updates.whatsapp = cleanText(req.body.whatsapp, 60);
      if (typeof req.body?.bio === 'string') updates.bio = cleanText(req.body.bio, 800);
      if (Array.isArray(req.body?.platforms)) updates.platforms = cleanTextArray(req.body.platforms, 10, 60);
      if (Array.isArray(req.body?.categories)) updates.categories = cleanTextArray(req.body.categories, 10, 60);
      if (typeof req.body?.languages === 'string') updates.languages = cleanText(req.body.languages, 160);
      if (typeof req.body?.profileLinks === 'string') updates.profileLinks = cleanText(req.body.profileLinks, 500);
      if (typeof req.body?.payoutMethod === 'string') {
        updates.payoutMethod = cleanText(req.body.payoutMethod, 80);
      }
      if (typeof req.body?.payoutDetails === 'string') {
        updates.payoutDetails = cleanText(req.body.payoutDetails, 160);
      }
      if (
        typeof req.body?.slideVerificationStatus === 'string' &&
        ['pending', 'approved', 'rejected'].includes(req.body.slideVerificationStatus)
      ) {
        updates.slideVerificationStatus = req.body.slideVerificationStatus;
      }
      if (typeof req.body?.verificationNote === 'string') {
        updates.verificationNote = cleanText(req.body.verificationNote, 400);
      }
      const updated = await adminUpdateCreatorAccount(id, updates);
      if (!updated) {
        res.status(404).json({ error: 'Creator account not found.' });
        return;
      }
      res.json({ ok: true, creator: updated });
    } catch (err) {
      next(err);
    }
  });

  app.patch('/api/admin/creators/:id/verification', requireAuth(['admin']), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id || '');
      const status = cleanText(req.body?.status, 30) as SlideVerificationStatus;
      if (!['pending', 'approved', 'rejected'].includes(status)) {
        res.status(400).json({ error: 'Invalid verification status. Use pending, approved, or rejected.' });
        return;
      }
      const note = typeof req.body?.note === 'string' ? cleanText(req.body.note, 400) : undefined;
      const updated = await adminReviewCreatorVerification(id, { status, note });
      if (!updated) {
        res.status(404).json({ error: 'Creator account not found.' });
        return;
      }
      await logSecurityEvent({
        eventType: 'creator_verification_updated',
        actorRole: 'admin',
        actorId: req.auth?.sub,
        ipAddress: getClientIp(req),
        path: req.path,
        details: { creatorId: id, status, stageName: updated.stageName, isVerified: updated.isVerified },
      });
      res.json({ ok: true, creator: updated });
    } catch (err) {
      next(err);
    }
  });

  app.delete('/api/admin/creators/:id', requireAuth(['admin']), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id || '');
      if (!(await deleteCreatorAccount(id))) {
        res.status(404).json({ error: 'Creator account not found.' });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  app.patch('/api/admin/artists/:id', requireAuth(['admin']), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id || '');
      const updates: Record<string, unknown> = {};
      if (req.body?.accountStatus === 'active' || req.body?.accountStatus === 'suspended') {
        updates.accountStatus = req.body.accountStatus;
      }
      if (typeof req.body?.adminDashboardNote === 'string') {
        updates.adminDashboardNote = cleanText(req.body.adminDashboardNote, 500);
      }
      if (typeof req.body?.stageName === 'string' && cleanText(req.body.stageName, 120)) {
        updates.stageName = cleanText(req.body.stageName, 120);
      }
      if (typeof req.body?.artistName === 'string' && cleanText(req.body.artistName, 120)) {
        updates.artistName = cleanText(req.body.artistName, 120);
      }
      if (typeof req.body?.email === 'string') {
        const nextEmail = cleanText(req.body.email, 160).toLowerCase();
        if (!EMAIL_REGEX.test(nextEmail)) {
          res.status(400).json({ error: 'Please enter a valid artist email address.' });
          return;
        }
        const ov = await getAdminOverviewData();
        if (ov.artists.some((a) => a.id !== id && a.email.toLowerCase() === nextEmail)) {
          res.status(400).json({ error: 'Another artist account already uses that email.' });
          return;
        }
        updates.email = nextEmail;
      }
      if (typeof req.body?.country === 'string') updates.country = cleanText(req.body.country, 80);
      if (typeof req.body?.phoneOrWhatsapp === 'string') {
        updates.phoneOrWhatsapp = cleanText(req.body.phoneOrWhatsapp, 60);
      }
      if (typeof req.body?.socialLinks === 'string') {
        updates.socialLinks = cleanText(req.body.socialLinks, 500);
      }
      const updated = await adminUpdateArtistAccount(id, updates);
      if (!updated) {
        res.status(404).json({ error: 'Artist account not found.' });
        return;
      }
      res.json({ ok: true, artist: updated });
    } catch (err) {
      next(err);
    }
  });

  app.delete('/api/admin/artists/:id', requireAuth(['admin']), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id || '');
      if (!(await deleteArtistAccount(id))) {
        res.status(404).json({ error: 'Artist account not found.' });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  app.patch('/api/admin/withdrawals/:id', requireAuth(['admin']), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id || '');
      const status = cleanText(req.body?.status, 30) as WithdrawalStatus;
      if (!['pending', 'approved', 'completed', 'declined'].includes(status)) {
        res.status(400).json({ error: 'Invalid withdrawal status.' });
        return;
      }
      const adminNote = typeof req.body?.adminNote === 'string' ? cleanText(req.body.adminNote, 400) : undefined;
      const transactionRef =
        typeof req.body?.transactionRef === 'string' ? cleanText(req.body.transactionRef, 120) : undefined;
      const updated = await reviewWithdrawalRequest(id, { status, adminNote, transactionRef });
      if (!updated) {
        res.status(404).json({ error: 'Withdrawal request not found.' });
        return;
      }
      res.json({ ok: true, withdrawal: updated });
    } catch (err) {
      next(err);
    }
  });

  app.patch('/api/admin/affiliation-withdrawals/:id', requireAuth(['admin']), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id || '');
      const status = cleanText(req.body?.status, 30) as WithdrawalStatus;
      if (!['pending', 'approved', 'completed', 'declined'].includes(status)) {
        res.status(400).json({ error: 'Invalid withdrawal status.' });
        return;
      }
      const adminNote = typeof req.body?.adminNote === 'string' ? cleanText(req.body.adminNote, 400) : undefined;
      const transactionRef =
        typeof req.body?.transactionRef === 'string' ? cleanText(req.body.transactionRef, 120) : undefined;
      const updated = await reviewAffiliationWithdrawal(id, { status, adminNote, transactionRef });
      if (!updated) {
        res.status(404).json({ error: 'Affiliation withdrawal request not found.' });
        return;
      }
      res.json({ ok: true, withdrawal: updated });
    } catch (err) {
      next(err);
    }
  });

  app.patch('/api/admin/chat-unlocks/:id', requireAuth(['admin']), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id || '');
      const status = cleanText(req.body?.status, 30) as ChatUnlockStatus;
      if (!['pending_admin', 'approved', 'declined'].includes(status)) {
        res.status(400).json({ error: 'Invalid chat unlock status.' });
        return;
      }
      const adminNote = typeof req.body?.adminNote === 'string' ? cleanText(req.body.adminNote, 400) : undefined;
      const updated = await reviewChatUnlockRequest(id, { status, adminNote });
      if (!updated) {
        res.status(404).json({ error: 'Chat unlock request not found.' });
        return;
      }
      res.json({ ok: true, request: updated });
    } catch (err) {
      next(err);
    }
  });

  app.patch('/api/admin/chat-payment-instructions', requireAuth(['admin']), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const instructions = cleanText(req.body?.instructions, 1000);
      const saved = await updateChatPaymentInstructions(instructions);
      res.json({ ok: true, instructions: saved });
    } catch (err) {
      next(err);
    }
  });

  app.patch('/api/admin/packages', requireAuth(['admin']), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const plans = Array.isArray(req.body?.plans) ? req.body.plans : undefined;
      const paymentInstructions =
        typeof req.body?.paymentInstructions === 'string'
          ? cleanText(req.body.paymentInstructions, 1200)
          : undefined;
      const paymentMethods = Array.isArray(req.body?.paymentMethods)
        ? req.body.paymentMethods
        : undefined;
      const updated = await adminUpdatePackageConfig({
        plans,
        paymentInstructions,
        paymentMethods,
      });
      await logSecurityEvent({
        eventType: 'admin_packages_updated',
        actorRole: 'admin',
        actorId: req.auth?.sub,
        ipAddress: getClientIp(req),
        path: req.path,
      });
      res.json({
        ok: true,
        plans: updated.plans,
        paymentInstructions: updated.paymentInstructions,
        paymentMethods: updated.paymentMethods || [],
      });
    } catch (err) {
      next(err);
    }
  });

  app.patch('/api/admin/package-orders/:id', requireAuth(['admin']), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id || '');
      const status = cleanText(req.body?.status, 30) as PackageOrderStatus;
      if (!['pending_admin', 'approved', 'declined'].includes(status)) {
        res.status(400).json({ error: 'Invalid package order status.' });
        return;
      }
      const adminNote =
        typeof req.body?.adminNote === 'string' ? cleanText(req.body.adminNote, 400) : undefined;
      const updated = await adminReviewPackageOrder(id, { status, adminNote });
      if (!updated) {
        res.status(404).json({ error: 'Package order not found.' });
        return;
      }
      await logSecurityEvent({
        eventType: 'admin_package_order_reviewed',
        actorRole: 'admin',
        actorId: req.auth?.sub,
        ipAddress: getClientIp(req),
        path: req.path,
        details: { orderId: id, userId: updated.userId, packageId: updated.packageId, status },
      });
      res.json({ ok: true, order: updated });
    } catch (err) {
      next(err);
    }
  });

  app.patch('/api/admin/users/:role/:id/package', requireAuth(['admin']), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const role = req.params.role === 'artist' ? 'artist' : req.params.role === 'creator' ? 'creator' : null;
      const id = String(req.params.id || '');
      if (!role || !id) {
        res.status(400).json({ error: 'Valid user role and account ID are required.' });
        return;
      }

      const rawPkg = req.body?.packageId;
      const packageId =
        rawPkg === null || rawPkg === ''
          ? null
          : isValidPackageTierId(rawPkg)
            ? (String(rawPkg) as PackageTierId)
            : undefined;
      const chatOverrideMode = ['auto', 'open', 'locked'].includes(String(req.body?.chatOverrideMode))
        ? (String(req.body.chatOverrideMode) as PackageChatOverrideMode)
        : undefined;
      const rawFeeOverride = req.body?.platformFeeOverridePercent;
      const platformFeeOverridePercent =
        rawFeeOverride === null || rawFeeOverride === ''
          ? null
          : typeof rawFeeOverride === 'number' || typeof rawFeeOverride === 'string'
            ? Number(rawFeeOverride)
            : undefined;

      const updated = await adminUpdateUserPackageControl(role, id, {
        packageId,
        chatOverrideMode,
        platformFeeOverridePercent:
          platformFeeOverridePercent === null ||
          (typeof platformFeeOverridePercent === 'number' && Number.isFinite(platformFeeOverridePercent))
            ? platformFeeOverridePercent
            : undefined,
      });

      if (!updated) {
        res.status(404).json({ error: 'User account not found.' });
        return;
      }

      await logSecurityEvent({
        eventType: 'admin_user_package_updated',
        actorRole: 'admin',
        actorId: req.auth?.sub,
        ipAddress: getClientIp(req),
        path: req.path,
        details: { role, userId: id, packageId, chatOverrideMode },
      });
      res.json({ ok: true, packageSummary: updated });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/admin/users/:role/:id/reset-password', requireAuth(['admin']), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const role = req.params.role === 'artist' ? 'artist' : req.params.role === 'creator' ? 'creator' : null;
      const id = String(req.params.id || '');
      const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
      if (!role || !id || newPassword.length < 6) {
        res.status(400).json({ error: 'Valid role, account id, and password (minimum 6 characters) are required.' });
        return;
      }
      const ok = await adminSetUserPassword(role, id, newPassword);
      if (!ok) {
        res.status(404).json({ error: 'User account not found.' });
        return;
      }
      res.json({ ok: true, message: 'User password reset successfully.' });
    } catch (err) {
      next(err);
    }
  });

  app.patch('/api/admin/contact-messages/:id', requireAuth(['admin']), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id || '');
      const status = typeof req.body?.status === 'string' ? cleanText(req.body.status, 30) : undefined;
      if (status && !['received', 'replied', 'archived'].includes(status)) {
        res.status(400).json({ error: 'Invalid contact message status.' });
        return;
      }
      const adminNote = typeof req.body?.adminNote === 'string' ? cleanText(req.body.adminNote, 500) : undefined;
      const updated = await updateContactMessageRecord(id, {
        status: status as 'received' | 'replied' | 'archived' | undefined,
        adminNote,
      });
      if (!updated) {
        res.status(404).json({ error: 'Contact message not found.' });
        return;
      }
      res.json({ ok: true, message: updated });
    } catch (err) {
      next(err);
    }
  });

  app.delete('/api/admin/contact-messages/:id', requireAuth(['admin']), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id || '');
      if (!(await deleteContactMessageRecord(id))) {
        res.status(404).json({ error: 'Contact message not found.' });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  app.patch('/api/admin/newsletter/:id', requireAuth(['admin']), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id || '');
      const status = typeof req.body?.status === 'string' ? cleanText(req.body.status, 30) : undefined;
      if (status && !['subscribed', 'replied'].includes(status)) {
        res.status(400).json({ error: 'Invalid subscriber status.' });
        return;
      }
      const adminNote = typeof req.body?.adminNote === 'string' ? cleanText(req.body.adminNote, 500) : undefined;
      const updated = await updateNewsletterSubscriber(id, {
        status: status as 'subscribed' | 'replied' | undefined,
        adminNote,
      });
      if (!updated) {
        res.status(404).json({ error: 'Subscriber not found.' });
        return;
      }
      res.json({ ok: true, subscriber: updated });
    } catch (err) {
      next(err);
    }
  });

  app.delete('/api/admin/newsletter/:id', requireAuth(['admin']), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const id = String(req.params.id || '');
      if (!(await deleteNewsletterSubscriber(id))) {
        res.status(404).json({ error: 'Subscriber not found.' });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  app.patch('/api/admin/inquiries/:kind/:id', requireAuth(['admin']), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const kind = String(req.params.kind || '') as 'collaboration' | 'partner' | 'sponsor';
      const id = String(req.params.id || '');
      if (!['collaboration', 'partner', 'sponsor'].includes(kind)) {
        res.status(400).json({ error: 'Invalid inquiry type.' });
        return;
      }
      const status = cleanText(req.body.status, 30) as ReviewStatus;
      if (!['pending_review', 'approved', 'rejected'].includes(status)) {
        res.status(400).json({ error: 'Invalid status.' });
        return;
      }
      const adminNote = typeof req.body.adminNote === 'string' ? cleanText(req.body.adminNote, 400) : undefined;
      const updated = await reviewInquiryRecord(kind, id, status, adminNote);
      if (!updated) {
        res.status(404).json({ error: 'Inquiry not found.' });
        return;
      }
      res.json({ ok: true, inquiry: updated });
    } catch (err) {
      next(err);
    }
  });

  app.delete('/api/admin/inquiries/:kind/:id', requireAuth(['admin']), async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const kind = String(req.params.kind || '') as 'collaboration' | 'partner' | 'sponsor';
      const id = String(req.params.id || '');
      if (!['collaboration', 'partner', 'sponsor'].includes(kind)) {
        res.status(400).json({ error: 'Invalid inquiry type.' });
        return;
      }
      if (!(await deleteInquiryRecord(kind, id))) {
        res.status(404).json({ error: 'Inquiry not found.' });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/admin/payouts/:creatorId', requireAuth(['admin']), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const creatorId = String(req.params.creatorId || '');
      const payout = await recordMonthlyPayoutForCreator(creatorId);
      if (!payout) {
        res.status(404).json({ error: 'Creator account not found.' });
        return;
      }
      res.status(201).json({ ok: true, payout });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to record payout.' });
    }
  });

  // ==================== PUBLIC INQUIRIES ====================

  app.post('/api/collaborations', publicWriteLimiter, async (req: Request, res: Response) => {
    try {
      const creatorId = cleanText(req.body.creatorId, 100);
      const creatorName = cleanText(req.body.creatorName, 120);
      const requesterName = cleanText(req.body.requesterName, 120);
      const requesterEmail = cleanText(req.body.requesterEmail, 160);
      const requesterOrganization = cleanText(req.body.requesterOrganization, 160);
      const country = cleanText(req.body.country, 100);
      const collaborationFormat = cleanText(req.body.collaborationFormat, 160);
      const campaignBrief = cleanText(req.body.campaignBrief, 2000);
      const proposedTimeline = cleanText(req.body.proposedTimeline, 160);
      const proposedBudget = cleanText(req.body.proposedBudget, 120);

      if (!creatorId || !creatorName || !requesterName || !EMAIL_REGEX.test(requesterEmail) || !campaignBrief) {
        res.status(400).json({ error: 'Please complete your name, valid email, selected profile, and campaign brief.' });
        return;
      }

      const result = await createCollaborationRequest({
        creatorId,
        creatorName,
        requesterName,
        requesterEmail,
        requesterOrganization,
        country,
        collaborationFormat,
        campaignBrief,
        proposedTimeline,
        proposedBudget,
      });

      res.status(201).json({
        ok: true,
        referenceId: result.referenceId,
        createdAt: result.createdAt,
        status: 'pending_review',
        message:
          'Collaboration inquiry submitted for manual review. VYBZ will verify availability, deliverables, agreement, and negotiated rate before any confirmation.',
      });
    } catch {
      res.status(500).json({ error: 'Unable to submit collaboration request.' });
    }
  });

  app.post('/api/partners', publicWriteLimiter, async (req: Request, res: Response) => {
    try {
      const organizationName = cleanText(req.body.organizationName, 160);
      const website = cleanText(req.body.website, 300);
      const contactPerson = cleanText(req.body.contactPerson, 120);
      const email = cleanText(req.body.email, 160);
      const country = cleanText(req.body.country, 100);
      const organizationType = cleanText(req.body.organizationType, 120);
      const proposedCollaboration = cleanText(req.body.proposedCollaboration, 2000);
      const additionalInfo = cleanText(req.body.additionalInfo, 2000);

      if (!organizationName || !contactPerson || !EMAIL_REGEX.test(email) || !country || !organizationType || !proposedCollaboration) {
        res.status(400).json({ error: 'Please complete all required organization, contact, and collaboration proposal fields.' });
        return;
      }
      if (website && !isValidHttpUrl(website)) {
        res.status(400).json({ error: 'If provided, website URL must begin with http:// or https://.' });
        return;
      }

      const result = await createIndustryPartnerInquiry({
        organizationName,
        website,
        contactPerson,
        email,
        country,
        organizationType,
        proposedCollaboration,
        additionalInfo,
      });

      res.status(201).json({
        ok: true,
        referenceId: result.referenceId,
        createdAt: result.createdAt,
        status: 'pending_review',
        message: 'Industry partnership inquiry recorded for review.',
      });
    } catch {
      res.status(500).json({ error: 'Unable to submit partner inquiry.' });
    }
  });

  app.post('/api/sponsors', publicWriteLimiter, async (req: Request, res: Response) => {
    try {
      const companyName = cleanText(req.body.companyName, 160);
      const contactPerson = cleanText(req.body.contactPerson, 120);
      const email = cleanText(req.body.email, 160);
      const country = cleanText(req.body.country, 100);
      const programme = cleanText(req.body.programme, 160);
      const proposedBudget = cleanText(req.body.proposedBudget, 120);
      const message = cleanText(req.body.message, 2000);

      if (!companyName || !contactPerson || !EMAIL_REGEX.test(email) || !country || !programme || !message) {
        res.status(400).json({ error: 'Please complete all required brand, contact, programme, and message fields.' });
        return;
      }

      const result = await createSponsorshipInquiry({
        companyName,
        contactPerson,
        email,
        country,
        programme,
        proposedBudget,
        message,
      });

      res.status(201).json({
        ok: true,
        referenceId: result.referenceId,
        createdAt: result.createdAt,
        status: 'pending_review',
        message: 'Sponsorship inquiry recorded for partnership team review.',
      });
    } catch {
      res.status(500).json({ error: 'Unable to submit sponsorship inquiry.' });
    }
  });

  app.post('/api/contact', publicWriteLimiter, async (req: Request, res: Response) => {
    try {
      const inquiryType = cleanText(req.body.inquiryType, 100);
      const fullName = cleanText(req.body.fullName, 120);
      const email = cleanText(req.body.email, 160);
      const organizationOrRole = cleanText(req.body.organizationOrRole, 160);
      const whatsapp = cleanText(req.body.whatsapp, 60);
      const subject = cleanText(req.body.subject, 200);
      const message = cleanText(req.body.message, 2500);

      if (!inquiryType || !fullName || !EMAIL_REGEX.test(email) || !subject || !message) {
        res.status(400).json({ error: 'Please select an inquiry category and complete your name, valid email, subject, and message.' });
        return;
      }

      const result = await createContactMessage({
        inquiryType,
        fullName,
        email,
        organizationOrRole,
        whatsapp: whatsapp || undefined,
        subject,
        message,
      });

      res.status(201).json({
        ok: true,
        referenceId: result.referenceId,
        createdAt: result.createdAt,
        status: 'received',
        message: 'Your inquiry has been recorded. Our team will respond via your provided email.',
      });
    } catch {
      res.status(500).json({ error: 'Unable to send message.' });
    }
  });

  app.post('/api/newsletter', publicWriteLimiter, async (req: Request, res: Response) => {
    try {
      const email = cleanText(req.body?.email, 160);
      const name = cleanText(req.body?.name, 120);
      const source = cleanText(req.body?.source, 60) || 'footer';
      if (!EMAIL_REGEX.test(email)) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }
      const result = await createNewsletterSubscriber({ email, name: name || undefined, source });
      res.status(201).json({
        ok: true,
        referenceId: result.referenceId,
        createdAt: result.createdAt,
        message: result.alreadySubscribed
          ? 'You are already subscribed to VYBZ NETWORK updates.'
          : 'Subscribed! Welcome to VYBZ NETWORK updates.',
      });
    } catch {
      res.status(500).json({ error: 'Unable to subscribe right now.' });
    }
  });

  // ==================== VYBZ SOCIAL PLATFORM API ====================
  app.all(['/api/social/*', '/api/admin/social/*'], async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { handleSocialApiRequest } = await import('./server/socialApi.js');
      const { hashPassword: hashSocialPw, verifyPassword: verifySocialPw, createSessionToken, verifySessionToken } =
        await import('./server/auth.js');
      const nodeCrypto = await import('node:crypto');
      const urlObj = new URL(req.originalUrl, 'http://localhost');
      const result = await handleSocialApiRequest({
        method: req.method,
        pathname: req.path,
        query: urlObj.searchParams,
        body: req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {},
        authHeader: req.headers.authorization,
        deps: {
          loadState: getSocialState,
          saveState: saveSocialState,
          loadSoundCampaigns: async () => {
            const list = await getPublicSoundCampaignsData({ includeAllStatuses: false });
            return list.map((c) => ({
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
          hashPassword: hashSocialPw,
          verifyPassword: verifySocialPw,
          signToken: (p) => createSessionToken(p),
          verifyToken: (t) => verifySessionToken(t),
          sha256Hex: async (input: string) =>
            nodeCrypto.createHash('sha256').update(input, 'utf8').digest('hex'),
        },
      });
      if (!result) {
        res.status(404).json({ error: 'API route not found.' });
        return;
      }
      res.status(result.status).json(result.body);
    } catch (err) {
      next(err);
    }
  });

  app.all('/api/*', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        res.status(413).json({ error: 'Uploaded file exceeds the 50 MB size limit.' });
        return;
      }
      res.status(400).json({ error: 'Invalid file upload request.' });
      return;
    }
    const status = typeof (err as { status?: number })?.status === 'number' ? (err as { status: number }).status : 500;
    if (status >= 500) {
      console.error('[API 500]', err instanceof Error ? err.message : 'Unexpected server error');
      res.status(500).json({ error: 'Unexpected server error.' });
      return;
    }
    const message = err instanceof Error ? err.message : 'Invalid request.';
    res.status(status).json({ error: message });
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, allowedHosts: true, hmr: false, ws: false, watch: null },
      appType: 'spa',
    });

    // Serve a WebSocket-free @vite/client shim when HMR is disabled so the preview
    // browser never attempts a failing HMR WebSocket connection across the proxy.
    app.get('/@vite/client', (_req: Request, res: Response) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache');
      res.send(`import "/@vite/env";
const sheetsMap = new Map();
const linkSheetsMap = new Map();
if ("document" in globalThis) {
  document.querySelectorAll("style[data-vite-dev-id]").forEach((el) => {
    sheetsMap.set(el.getAttribute("data-vite-dev-id"), el);
  });
  document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id]').forEach((el) => {
    linkSheetsMap.set(el.getAttribute("data-vite-dev-id"), el);
  });
}
let lastInsertedStyle;
export function updateStyle(id, content) {
  if (linkSheetsMap.has(id)) return;
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement("style");
    style.setAttribute("type", "text/css");
    style.setAttribute("data-vite-dev-id", id);
    style.textContent = content;
    if (!lastInsertedStyle) {
      document.head.appendChild(style);
      setTimeout(() => { lastInsertedStyle = undefined; }, 0);
    } else {
      lastInsertedStyle.insertAdjacentElement("afterend", style);
    }
    lastInsertedStyle = style;
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  if (linkSheetsMap.has(id)) {
    document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id="' + CSS.escape(id) + '"]').forEach((el) => el.remove());
    linkSheetsMap.delete(id);
  }
  const style = sheetsMap.get(id);
  if (style) {
    style.remove();
    sheetsMap.delete(id);
  }
}
const dataMap = new Map();
export function createHotContext(ownerPath) {
  if (!dataMap.has(ownerPath)) dataMap.set(ownerPath, {});
  return {
    get data() { return dataMap.get(ownerPath); },
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== "." && url[0] !== "/") return url;
  const pathname = url.replace(/[?#].*$/, "");
  const { search, hash } = new URL(url, "http://vite.dev");
  return pathname + "?" + queryToInject + (search ? "&" + search.slice(1) : "") + (hash || "");
}
export class ErrorOverlay {}
`);
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Application build not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`VYBZ NETWORK server listening on http://0.0.0.0:${PORT}`);
  });
}

createServer();
