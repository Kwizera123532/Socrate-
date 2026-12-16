import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import {
  UPLOAD_DIR,
  adminUpdateArtistAccount,
  adminUpdateCreatorAccount,
  authenticateArtist,
  authenticateCreator,
  changeAdminPasscode,
  claimFirstRunAdminPasscode,
  createAdminSectionPost,
  createArtistSubmission,
  createCollaborationRequest,
  createContactMessage,
  createCreatorPost,
  createCreatorWithdrawalRequest,
  createFeaturedCreatorProfile,
  createIndustryPartnerInquiry,
  createNewsletterSubscriber,
  createSponsorshipInquiry,
  deleteAdminSectionPost,
  deleteArtistAccount,
  deleteArtistSubmission,
  deleteContactMessageRecord,
  deleteCreatorAccount,
  deleteCreatorPost,
  deleteFeaturedCreatorProfile,
  deleteInquiryRecord,
  deleteNewsletterSubscriber,
  getAdminOverviewData,
  getAdminSetupStatus,
  getArtistDashboardData,
  getCreatorDashboardData,
  getPublicFeaturedCreators,
  getPublicSiteContent,
  recordMonthlyPayoutForCreator,
  registerArtistAccount,
  registerCreatorAccount,
  reviewArtistSubmission,
  reviewCreatorPost,
  reviewInquiryRecord,
  reviewWithdrawalRequest,
  savePhotoUpload,
  updateAdminSectionPost,
  updateContactMessageRecord,
  updateCreatorProfile,
  updateFeaturedCreatorProfile,
  updateNewsletterSubscriber,
  updateSiteContentConfig,
  verifyAdminPasscode,
  ReviewStatus,
  SectionTarget,
  SiteContentConfig,
  WithdrawalMethod,
  WithdrawalPaymentDetails,
  WithdrawalStatus,
} from './server/db.js';
import { AuthenticatedRequest, createSessionToken, requireAuth } from './server/auth.js';
import { askDobeAssistant } from './server/dobeAi.js';

const PORT = Number(process.env.PORT) || 3000;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function cleanStr(val: unknown, maxLen = 500): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function cleanStrArray(val: unknown, maxItems = 15, maxLen = 80): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .map((item) => cleanStr(item, maxLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

function isValidHttpUrl(val: string): boolean {
  if (!val) return false;
  try {
    const parsed = new URL(val);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function isValidImageUrl(val: string): boolean {
  if (!val) return true;
  if (val.startsWith('/api/uploads/') || val.startsWith('/assets/') || val.startsWith('/src/assets/')) {
    return true;
  }
  return isValidHttpUrl(val);
}

async function createServer() {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'vybz-network-api', phase: 2 });
  });

  // Safe uploaded avatar route with strict filename & path boundary check
  app.get('/api/uploads/:filename', (req: Request, res: Response) => {
    const filename = String(req.params.filename || '');
    if (!/^[a-zA-Z0-9_-]+\.(jpg|png|webp)$/.test(filename)) {
      res.status(400).json({ error: 'Invalid filename.' });
      return;
    }
    const resolved = path.resolve(UPLOAD_DIR, filename);
    if (!resolved.startsWith(UPLOAD_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'File not found.' });
      return;
    }
    res.sendFile(resolved);
  });

  // Public catalog of featured creator showcase profiles
  app.get('/api/creators/public', (req: Request, res: Response) => {
    const q = cleanStr(req.query.q, 100).toLowerCase();
    const category = cleanStr(req.query.category, 60).toLowerCase();

    const filtered = getPublicFeaturedCreators().filter((profile) => {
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

    res.json({
      profiles: filtered,
      notice:
        'Illustrative sample profiles only. No confirmed membership, follower statistics, availability, or pricing are claimed.',
    });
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

  app.get('/api/site-content', (_req: Request, res: Response) => {
    res.json(getPublicSiteContent());
  });

  app.post('/api/dobe-chat', async (req: Request, res: Response) => {
    try {
      const rawMessages = Array.isArray(req.body?.messages) ? req.body.messages : [];
      const messages = rawMessages
        .map((m: unknown) => {
          const item = (m || {}) as { role?: unknown; text?: unknown };
          return {
            role: (item.role === 'assistant' ? 'assistant' : 'user') as 'user' | 'assistant',
            text: cleanStr(item.text, 2000),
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

  app.post('/api/creators/register', (req: Request, res: Response) => {
    try {
      const email = cleanStr(req.body.email, 160);
      const password = typeof req.body.password === 'string' ? req.body.password : '';
      const fullName = cleanStr(req.body.fullName, 120);
      const stageName = cleanStr(req.body.stageName, 120);
      const country = cleanStr(req.body.country, 100);
      const city = cleanStr(req.body.city, 100);
      const whatsapp = cleanStr(req.body.whatsapp, 60);
      const bio = cleanStr(req.body.bio, 600);
      const platforms = cleanStrArray(req.body.platforms, 10, 50);
      const profileLinks = cleanStr(req.body.profileLinks, 800);
      const categories = cleanStrArray(req.body.categories, 10, 60);
      const languages = cleanStr(req.body.languages, 200);
      const payoutMethod = cleanStr(req.body.payoutMethod, 80) || 'Mobile Money';
      const payoutDetails = cleanStr(req.body.payoutDetails, 160);
      const ageConfirmed = Boolean(req.body.ageConfirmed);
      const isMinorWithGuardianConsent = Boolean(req.body.isMinorWithGuardianConsent);
      const guardianName = cleanStr(req.body.guardianName, 120);
      const guardianContact = cleanStr(req.body.guardianContact, 120);
      const photoDataUrl =
        typeof req.body.photoDataUrl === 'string' && req.body.photoDataUrl.length > 0
          ? req.body.photoDataUrl
          : undefined;

      if (!EMAIL_REGEX.test(email) || password.length < 6) {
        res.status(400).json({ error: 'Valid email and password (minimum 6 characters) are required.' });
        return;
      }
      if (!fullName || !stageName || !country || !city || !whatsapp) {
        res.status(400).json({ error: 'Please complete your full name, stage name, country, city, and WhatsApp.' });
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
      if (platforms.length === 0 || categories.length === 0) {
        res.status(400).json({ error: 'Select at least one platform and one content category.' });
        return;
      }

      const profile = registerCreatorAccount({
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

  app.post('/api/creators/login', (req: Request, res: Response) => {
    const email = cleanStr(req.body.email, 160);
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    const profile = authenticateCreator(email, password);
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
  });

  app.get('/api/creators/me/dashboard', requireAuth(['creator']), (req: AuthenticatedRequest, res: Response) => {
    const data = getCreatorDashboardData(req.auth!.sub);
    if (!data) {
      res.status(404).json({ error: 'Creator account not found.' });
      return;
    }
    res.json(data);
  });

  app.patch('/api/creators/me', requireAuth(['creator']), (req: AuthenticatedRequest, res: Response) => {
    const updated = updateCreatorProfile(req.auth!.sub, {
      stageName: cleanStr(req.body.stageName, 120) || undefined,
      city: cleanStr(req.body.city, 100) || undefined,
      whatsapp: cleanStr(req.body.whatsapp, 60) || undefined,
      bio: typeof req.body.bio === 'string' ? cleanStr(req.body.bio, 600) : undefined,
      languages: typeof req.body.languages === 'string' ? cleanStr(req.body.languages, 200) : undefined,
      profileLinks: typeof req.body.profileLinks === 'string' ? cleanStr(req.body.profileLinks, 800) : undefined,
      payoutMethod: typeof req.body.payoutMethod === 'string' ? cleanStr(req.body.payoutMethod, 80) : undefined,
      payoutDetails: typeof req.body.payoutDetails === 'string' ? cleanStr(req.body.payoutDetails, 160) : undefined,
    });
    if (!updated) {
      res.status(404).json({ error: 'Creator account not found.' });
      return;
    }
    res.json({ ok: true, profile: updated });
  });

  app.post('/api/creators/me/posts', requireAuth(['creator']), (req: AuthenticatedRequest, res: Response) => {
    try {
      const title = cleanStr(req.body.title, 160);
      const platform = cleanStr(req.body.platform, 60);
      const contentUrl = cleanStr(req.body.contentUrl, 400);
      const songOrCampaign = cleanStr(req.body.songOrCampaign, 160);
      const notes = cleanStr(req.body.notes, 600);

      if (!title || !platform || !isValidHttpUrl(contentUrl)) {
        res.status(400).json({ error: 'Please provide a post title, platform, and valid http(s) link.' });
        return;
      }

      const post = createCreatorPost({
        creatorId: req.auth!.sub,
        title,
        platform,
        contentUrl,
        songOrCampaign,
        notes,
      });

      res.status(201).json({
        ok: true,
        post,
        message: 'Post submitted to Admin for review (15 minutes to 24 hours). Live counts & earnings start once approved.',
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Could not submit creator post.' });
    }
  });

  app.post('/api/creators/me/withdrawals', requireAuth(['creator']), (req: AuthenticatedRequest, res: Response) => {
    try {
      const amountUsd = Number(req.body?.amountUsd);
      const method = cleanStr(req.body?.method, 30) as WithdrawalMethod;
      const creatorNote = cleanStr(req.body?.creatorNote, 500);
      const rawDetails = (req.body?.paymentDetails || {}) as Record<string, unknown>;

      if (!['mpesa', 'wire_transfer', 'paypal'].includes(method)) {
        res.status(400).json({ error: 'Select M-Pesa, Wire Transfer, or PayPal.' });
        return;
      }

      const paymentDetails: WithdrawalPaymentDetails = {};
      if (method === 'mpesa') {
        paymentDetails.mpesaFullName = cleanStr(rawDetails.mpesaFullName, 120);
        paymentDetails.mpesaPhone = cleanStr(rawDetails.mpesaPhone, 60);
        paymentDetails.mpesaNetwork = cleanStr(rawDetails.mpesaNetwork, 80);
        if (!paymentDetails.mpesaFullName || !paymentDetails.mpesaPhone || !paymentDetails.mpesaNetwork) {
          res.status(400).json({ error: 'Please complete M-Pesa registered name, phone number, and network/country.' });
          return;
        }
      } else if (method === 'wire_transfer') {
        paymentDetails.bankAccountName = cleanStr(rawDetails.bankAccountName, 140);
        paymentDetails.bankName = cleanStr(rawDetails.bankName, 140);
        paymentDetails.bankAccountNumber = cleanStr(rawDetails.bankAccountNumber, 100);
        paymentDetails.bankSwiftCode = cleanStr(rawDetails.bankSwiftCode, 60);
        paymentDetails.bankCountry = cleanStr(rawDetails.bankCountry, 100);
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
        paymentDetails.paypalEmail = cleanStr(rawDetails.paypalEmail, 160);
        paymentDetails.paypalAccountName = cleanStr(rawDetails.paypalAccountName, 120);
        if (!EMAIL_REGEX.test(paymentDetails.paypalEmail) || !paymentDetails.paypalAccountName) {
          res.status(400).json({ error: 'Please enter a valid PayPal email address and account holder name.' });
          return;
        }
      }

      const withdrawal = createCreatorWithdrawalRequest({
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

  app.post('/api/artists/register', (req: Request, res: Response) => {
    try {
      const email = cleanStr(req.body.email, 160);
      const password = typeof req.body.password === 'string' ? req.body.password : '';
      const artistName = cleanStr(req.body.artistName, 120);
      const stageName = cleanStr(req.body.stageName, 120);
      const country = cleanStr(req.body.country, 100);
      const phoneOrWhatsapp = cleanStr(req.body.phoneOrWhatsapp, 60);
      const socialLinks = cleanStr(req.body.socialLinks, 600);

      if (!EMAIL_REGEX.test(email) || password.length < 6) {
        res.status(400).json({ error: 'Valid email and password (minimum 6 characters) are required.' });
        return;
      }
      if (!artistName || !stageName || !country || !phoneOrWhatsapp) {
        res.status(400).json({ error: 'Please complete all required artist name, stage name, country, and phone/WhatsApp fields.' });
        return;
      }

      const profile = registerArtistAccount({
        email,
        password,
        artistName,
        stageName,
        country,
        phoneOrWhatsapp,
        socialLinks,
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

  app.post('/api/artists/login', (req: Request, res: Response) => {
    const email = cleanStr(req.body.email, 160);
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    const profile = authenticateArtist(email, password);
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
  });

  app.get('/api/artists/me/dashboard', requireAuth(['artist']), (req: AuthenticatedRequest, res: Response) => {
    const data = getArtistDashboardData(req.auth!.sub);
    if (!data) {
      res.status(404).json({ error: 'Artist account not found.' });
      return;
    }
    res.json(data);
  });

  app.post('/api/artists/me/submissions', requireAuth(['artist']), (req: AuthenticatedRequest, res: Response) => {
    try {
      const songTitle = cleanStr(req.body.songTitle, 160);
      const contentLink = cleanStr(req.body.contentLink, 400);
      const platform = cleanStr(req.body.platform, 80);
      const objective = cleanStr(req.body.objective, 160);
      const notes = cleanStr(req.body.notes, 1000);

      if (!songTitle || !isValidHttpUrl(contentLink) || !platform || !objective) {
        res.status(400).json({
          error: 'Please enter a song/content title, valid http(s) content link, platform, and objective.',
        });
        return;
      }

      const submission = createArtistSubmission({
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
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to submit link.' });
    }
  });

  // ==================== ADMIN AUTH & FULL PLATFORM OVERSIGHT ====================

  app.get('/api/admin/setup-status', (_req: Request, res: Response) => {
    res.json(getAdminSetupStatus());
  });

  app.post('/api/admin/claim', (req: Request, res: Response) => {
    try {
      const passcode = typeof req.body.passcode === 'string' ? req.body.passcode.trim() : '';
      if (passcode.length < 6) {
        res.status(400).json({ error: 'Admin password must be at least 6 characters.' });
        return;
      }
      claimFirstRunAdminPasscode(passcode);
      const token = createSessionToken({
        sub: 'admin',
        role: 'admin',
        email: 'admin@vybz.local',
        name: 'VYBZ Admin',
      });
      res.status(201).json({ ok: true, token });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to claim admin password.' });
    }
  });

  app.post('/api/admin/login', (req: Request, res: Response) => {
    const passcode = typeof req.body.passcode === 'string' ? req.body.passcode.trim() : '';
    const status = getAdminSetupStatus();
    if (!status.configured) {
      res.status(400).json({ error: 'Admin password is not configured yet. Set it up first.' });
      return;
    }
    if (!verifyAdminPasscode(passcode)) {
      res.status(401).json({ error: 'Invalid admin password.' });
      return;
    }
    const token = createSessionToken({
      sub: 'admin',
      role: 'admin',
      email: 'admin@vybz.local',
      name: 'VYBZ Admin',
    });
    res.json({ ok: true, token });
  });

  app.post('/api/admin/change-password', requireAuth(['admin']), (req: AuthenticatedRequest, res: Response) => {
    try {
      const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
      const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword.trim() : '';
      changeAdminPasscode(currentPassword, newPassword);
      const token = createSessionToken({
        sub: 'admin',
        role: 'admin',
        email: 'admin@vybz.local',
        name: 'VYBZ Admin',
      });
      res.json({ ok: true, token, message: 'Admin password changed successfully.' });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to change admin password.' });
    }
  });

  app.post('/api/admin/upload-image', requireAuth(['admin']), (req: AuthenticatedRequest, res: Response) => {
    try {
      const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
      const label = cleanStr(req.body?.label, 40) || 'site';
      if (!dataUrl) {
        res.status(400).json({ error: 'Please choose a JPEG, PNG, or WebP image file.' });
        return;
      }
      const filename = savePhotoUpload(dataUrl, label);
      if (!filename) {
        res.status(400).json({ error: 'Could not save uploaded image.' });
        return;
      }
      res.status(201).json({ ok: true, imageUrl: `/api/uploads/${filename}` });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to upload image.' });
    }
  });

  app.get('/api/admin/overview', requireAuth(['admin']), (_req: AuthenticatedRequest, res: Response) => {
    res.json(getAdminOverviewData());
  });

  app.patch('/api/admin/site-config', requireAuth(['admin']), (req: AuthenticatedRequest, res: Response) => {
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
        const val = cleanStr(body[key], 500);
        if (
          (key === 'heroImageUrl' ||
            key === 'sponsorshipHeroImageUrl' ||
            key === 'officialShowcaseImageUrl') &&
          !isValidImageUrl(val)
        ) {
          res.status(400).json({ error: 'Image URL must be an uploaded /api/uploads/... path, asset path, or http(s) URL.' });
          return;
        }
        (updates as Record<string, unknown>)[key] = val;
      }
    }
    if (Array.isArray(body.cards)) {
      updates.cards = body.cards.slice(0, 6).map((c: Record<string, unknown>, idx: number) => {
        const rawPath = cleanStr(c.path, 80);
        return {
          id: cleanStr(c.id, 60) || `card-${idx + 1}`,
          eyebrow: cleanStr(c.eyebrow, 80),
          title: cleanStr(c.title, 120),
          description: cleanStr(c.description, 400),
          ctaLabel: cleanStr(c.ctaLabel, 80),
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
          if (typeof p[pk].eyebrow === 'string') entry.eyebrow = cleanStr(p[pk].eyebrow, 160);
          if (typeof p[pk].title === 'string') entry.title = cleanStr(p[pk].title, 260);
          if (typeof p[pk].subtitle === 'string') entry.subtitle = cleanStr(p[pk].subtitle, 800);
          if (typeof p[pk].imageUrl === 'string') {
            const img = cleanStr(p[pk].imageUrl, 500);
            if (img && !isValidImageUrl(img)) {
              res.status(400).json({ error: `Invalid image URL for ${pk}.` });
              return;
            }
            entry.imageUrl = img;
          }
          if (pk === 'about') {
            if (typeof p[pk].visionTitle === 'string') entry.visionTitle = cleanStr(p[pk].visionTitle, 120);
            if (typeof p[pk].visionBody === 'string') entry.visionBody = cleanStr(p[pk].visionBody, 600);
            if (typeof p[pk].missionTitle === 'string') entry.missionTitle = cleanStr(p[pk].missionTitle, 120);
            if (typeof p[pk].missionBody === 'string') entry.missionBody = cleanStr(p[pk].missionBody, 600);
          }
          if (pk === 'contact' && typeof p[pk].contactEmail === 'string') {
            entry.contactEmail = cleanStr(p[pk].contactEmail, 160);
          }
          pageUpdates[pk] = entry;
        }
      }
      updates.pages = pageUpdates as unknown as SiteContentConfig['pages'];
    }
    const siteConfig = updateSiteContentConfig(updates);
    res.json({ ok: true, siteConfig });
  });

  app.post('/api/admin/featured-creators', requireAuth(['admin']), (req: AuthenticatedRequest, res: Response) => {
    const name = cleanStr(req.body?.name, 120);
    const primaryRole = cleanStr(req.body?.primaryRole, 120);
    const categories = cleanStrArray(req.body?.categories, 8, 60);
    const imageUrl = cleanStr(req.body?.imageUrl, 500);
    const portraitTone = (cleanStr(req.body?.portraitTone, 20) || 'gold') as 'gold' | 'cobalt' | 'ember' | 'stone';
    const portfolioSummary = cleanStr(req.body?.portfolioSummary, 800);
    const availableFormats = cleanStrArray(req.body?.availableFormats, 8, 120);

    if (!name || !primaryRole || !portfolioSummary) {
      res.status(400).json({ error: 'Name, primary role, and profile description are required.' });
      return;
    }
    if (imageUrl && !isValidImageUrl(imageUrl)) {
      res.status(400).json({ error: 'Image URL must be valid.' });
      return;
    }
    const profile = createFeaturedCreatorProfile({
      name,
      primaryRole,
      categories: categories.length > 0 ? categories : [primaryRole.split('/')[0].trim() || 'Entertainment'],
      imageUrl: imageUrl || undefined,
      portraitTone: ['gold', 'cobalt', 'ember', 'stone'].includes(portraitTone) ? portraitTone : 'gold',
      portfolioSummary,
      availableFormats,
    });
    res.status(201).json({ ok: true, profile });
  });

  app.patch('/api/admin/featured-creators/:id', requireAuth(['admin']), (req: AuthenticatedRequest, res: Response) => {
    const id = String(req.params.id || '');
    const updates: Record<string, unknown> = {};
    if (typeof req.body?.name === 'string' && cleanStr(req.body.name, 120)) updates.name = cleanStr(req.body.name, 120);
    if (typeof req.body?.primaryRole === 'string' && cleanStr(req.body.primaryRole, 120)) {
      updates.primaryRole = cleanStr(req.body.primaryRole, 120);
    }
    if (Array.isArray(req.body?.categories)) updates.categories = cleanStrArray(req.body.categories, 8, 60);
    if (typeof req.body?.imageUrl === 'string') {
      const imageUrl = cleanStr(req.body.imageUrl, 500);
      if (imageUrl && !isValidImageUrl(imageUrl)) {
        res.status(400).json({ error: 'Invalid image URL.' });
        return;
      }
      updates.imageUrl = imageUrl;
    }
    if (typeof req.body?.portfolioSummary === 'string') {
      updates.portfolioSummary = cleanStr(req.body.portfolioSummary, 800);
    }
    if (Array.isArray(req.body?.availableFormats)) {
      updates.availableFormats = cleanStrArray(req.body.availableFormats, 8, 120);
    }
    const updated = updateFeaturedCreatorProfile(id, updates);
    if (!updated) {
      res.status(404).json({ error: 'Featured creator not found.' });
      return;
    }
    res.json({ ok: true, profile: updated });
  });

  app.delete('/api/admin/featured-creators/:id', requireAuth(['admin']), (req: AuthenticatedRequest, res: Response) => {
    const id = String(req.params.id || '');
    if (!deleteFeaturedCreatorProfile(id)) {
      res.status(404).json({ error: 'Featured creator not found.' });
      return;
    }
    res.json({ ok: true });
  });

  app.post('/api/admin/section-posts', requireAuth(['admin']), (req: AuthenticatedRequest, res: Response) => {
    const validSections = new Set<SectionTarget>([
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
    const section = cleanStr(req.body?.section, 50) as SectionTarget;
    const badge = cleanStr(req.body?.badge, 80) || 'Official Update';
    const title = cleanStr(req.body?.title, 160);
    const description = cleanStr(req.body?.description, 1200);
    const imageUrl = cleanStr(req.body?.imageUrl, 500);
    const linkLabel = cleanStr(req.body?.linkLabel, 80);
    const linkUrl = cleanStr(req.body?.linkUrl, 400);
    const isActive = req.body?.isActive !== false;

    if (!validSections.has(section) || !title || !description) {
      res.status(400).json({ error: 'Valid section, title, and description are required.' });
      return;
    }
    if (imageUrl && !isValidImageUrl(imageUrl)) {
      res.status(400).json({ error: 'Optional image URL must be an uploaded path or http(s) URL.' });
      return;
    }
    if (linkUrl && !linkUrl.startsWith('/') && !isValidHttpUrl(linkUrl)) {
      res.status(400).json({ error: 'Optional link must be a site path (/...) or http(s) URL.' });
      return;
    }
    const post = createAdminSectionPost({
      section,
      badge,
      title,
      description,
      imageUrl: imageUrl || undefined,
      linkLabel: linkLabel || undefined,
      linkUrl: linkUrl || undefined,
      isActive,
    });
    res.status(201).json({ ok: true, post });
  });

  app.patch('/api/admin/section-posts/:id', requireAuth(['admin']), (req: AuthenticatedRequest, res: Response) => {
    const id = String(req.params.id || '');
    const validSections = new Set<SectionTarget>([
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
    const updates: Record<string, unknown> = {};
    const section = cleanStr(req.body?.section, 50) as SectionTarget;
    if (section && validSections.has(section)) updates.section = section;
    if (typeof req.body?.badge === 'string') updates.badge = cleanStr(req.body.badge, 80);
    if (typeof req.body?.title === 'string') updates.title = cleanStr(req.body.title, 160);
    if (typeof req.body?.description === 'string') updates.description = cleanStr(req.body.description, 1200);
    if (typeof req.body?.imageUrl === 'string') {
      const imageUrl = cleanStr(req.body.imageUrl, 500);
      if (imageUrl && !isValidImageUrl(imageUrl)) {
        res.status(400).json({ error: 'Optional image URL must be valid.' });
        return;
      }
      updates.imageUrl = imageUrl;
    }
    if (typeof req.body?.linkLabel === 'string') updates.linkLabel = cleanStr(req.body.linkLabel, 80);
    if (typeof req.body?.linkUrl === 'string') {
      const linkUrl = cleanStr(req.body.linkUrl, 400);
      if (linkUrl && !linkUrl.startsWith('/') && !isValidHttpUrl(linkUrl)) {
        res.status(400).json({ error: 'Optional link must be a site path (/...) or http(s) URL.' });
        return;
      }
      updates.linkUrl = linkUrl;
    }
    if (typeof req.body?.isActive === 'boolean') updates.isActive = req.body.isActive;

    const updated = updateAdminSectionPost(id, updates);
    if (!updated) {
      res.status(404).json({ error: 'Section post not found.' });
      return;
    }
    res.json({ ok: true, post: updated });
  });

  app.delete('/api/admin/section-posts/:id', requireAuth(['admin']), (req: AuthenticatedRequest, res: Response) => {
    const id = String(req.params.id || '');
    if (!deleteAdminSectionPost(id)) {
      res.status(404).json({ error: 'Section post not found.' });
      return;
    }
    res.json({ ok: true });
  });

  app.patch('/api/admin/artist-submissions/:id', requireAuth(['admin']), (req: AuthenticatedRequest, res: Response) => {
    const id = String(req.params.id || '');
    const status = cleanStr(req.body.status, 30) as ReviewStatus;
    if (!['pending_review', 'approved', 'rejected'].includes(status)) {
      res.status(400).json({ error: 'Invalid review status.' });
      return;
    }
    const baseViews = typeof req.body.baseViews === 'number' ? req.body.baseViews : undefined;
    const liveRatePerSec = typeof req.body.liveRatePerSec === 'number' ? req.body.liveRatePerSec : undefined;
    const adminNote = typeof req.body.adminNote === 'string' ? cleanStr(req.body.adminNote, 400) : undefined;
    const songTitle = typeof req.body.songTitle === 'string' ? cleanStr(req.body.songTitle, 160) : undefined;
    const platform = typeof req.body.platform === 'string' ? cleanStr(req.body.platform, 80) : undefined;
    const contentLink = typeof req.body.contentLink === 'string' ? cleanStr(req.body.contentLink, 400) : undefined;
    if (contentLink && !isValidHttpUrl(contentLink)) {
      res.status(400).json({ error: 'Content link must begin with http:// or https://.' });
      return;
    }

    const updated = reviewArtistSubmission(id, {
      status,
      adminNote,
      baseViews,
      liveRatePerSec,
      songTitle: songTitle || undefined,
      platform: platform || undefined,
      contentLink: contentLink || undefined,
    });
    if (!updated) {
      res.status(404).json({ error: 'Artist submission not found.' });
      return;
    }
    res.json({ ok: true, submission: updated });
  });

  app.delete('/api/admin/artist-submissions/:id', requireAuth(['admin']), (req: AuthenticatedRequest, res: Response) => {
    const id = String(req.params.id || '');
    if (!deleteArtistSubmission(id)) {
      res.status(404).json({ error: 'Artist submission not found.' });
      return;
    }
    res.json({ ok: true });
  });

  app.patch('/api/admin/creator-posts/:id', requireAuth(['admin']), (req: AuthenticatedRequest, res: Response) => {
    const id = String(req.params.id || '');
    const status = cleanStr(req.body.status, 30) as ReviewStatus;
    if (!['pending_review', 'approved', 'rejected'].includes(status)) {
      res.status(400).json({ error: 'Invalid review status.' });
      return;
    }
    const baseViews = typeof req.body.baseViews === 'number' ? req.body.baseViews : undefined;
    const liveRatePerSec = typeof req.body.liveRatePerSec === 'number' ? req.body.liveRatePerSec : undefined;
    const bonusEarningsUsd = typeof req.body.bonusEarningsUsd === 'number' ? req.body.bonusEarningsUsd : undefined;
    const earningPer1kViewsUsd = typeof req.body.earningPer1kViewsUsd === 'number' ? req.body.earningPer1kViewsUsd : undefined;
    const adminNote = typeof req.body.adminNote === 'string' ? cleanStr(req.body.adminNote, 400) : undefined;
    const title = typeof req.body.title === 'string' ? cleanStr(req.body.title, 160) : undefined;
    const platform = typeof req.body.platform === 'string' ? cleanStr(req.body.platform, 60) : undefined;
    const contentUrl = typeof req.body.contentUrl === 'string' ? cleanStr(req.body.contentUrl, 400) : undefined;
    if (contentUrl && !isValidHttpUrl(contentUrl)) {
      res.status(400).json({ error: 'Content URL must begin with http:// or https://.' });
      return;
    }

    const updated = reviewCreatorPost(id, {
      status,
      adminNote,
      baseViews,
      liveRatePerSec,
      bonusEarningsUsd,
      earningPer1kViewsUsd,
      title: title || undefined,
      platform: platform || undefined,
      contentUrl: contentUrl || undefined,
    });
    if (!updated) {
      res.status(404).json({ error: 'Creator post not found.' });
      return;
    }
    res.json({ ok: true, post: updated });
  });

  app.delete('/api/admin/creator-posts/:id', requireAuth(['admin']), (req: AuthenticatedRequest, res: Response) => {
    const id = String(req.params.id || '');
    if (!deleteCreatorPost(id)) {
      res.status(404).json({ error: 'Creator post not found.' });
      return;
    }
    res.json({ ok: true });
  });

  app.patch('/api/admin/creators/:id', requireAuth(['admin']), (req: AuthenticatedRequest, res: Response) => {
    const id = String(req.params.id || '');
    const updates: Record<string, unknown> = {};
    if (typeof req.body?.manualAdjustmentUsd === 'number' && Number.isFinite(req.body.manualAdjustmentUsd)) {
      updates.manualAdjustmentUsd = req.body.manualAdjustmentUsd;
    }
    if (req.body?.accountStatus === 'active' || req.body?.accountStatus === 'suspended') {
      updates.accountStatus = req.body.accountStatus;
    }
    if (typeof req.body?.adminDashboardNote === 'string') {
      updates.adminDashboardNote = cleanStr(req.body.adminDashboardNote, 500);
    }
    if (typeof req.body?.stageName === 'string' && cleanStr(req.body.stageName, 120)) {
      updates.stageName = cleanStr(req.body.stageName, 120);
    }
    if (typeof req.body?.payoutMethod === 'string') {
      updates.payoutMethod = cleanStr(req.body.payoutMethod, 80);
    }
    if (typeof req.body?.payoutDetails === 'string') {
      updates.payoutDetails = cleanStr(req.body.payoutDetails, 160);
    }
    const updated = adminUpdateCreatorAccount(id, updates);
    if (!updated) {
      res.status(404).json({ error: 'Creator account not found.' });
      return;
    }
    res.json({ ok: true, creator: updated });
  });

  app.delete('/api/admin/creators/:id', requireAuth(['admin']), (req: AuthenticatedRequest, res: Response) => {
    const id = String(req.params.id || '');
    if (!deleteCreatorAccount(id)) {
      res.status(404).json({ error: 'Creator account not found.' });
      return;
    }
    res.json({ ok: true });
  });

  app.patch('/api/admin/artists/:id', requireAuth(['admin']), (req: AuthenticatedRequest, res: Response) => {
    const id = String(req.params.id || '');
    const updates: Record<string, unknown> = {};
    if (req.body?.accountStatus === 'active' || req.body?.accountStatus === 'suspended') {
      updates.accountStatus = req.body.accountStatus;
    }
    if (typeof req.body?.adminDashboardNote === 'string') {
      updates.adminDashboardNote = cleanStr(req.body.adminDashboardNote, 500);
    }
    if (typeof req.body?.stageName === 'string' && cleanStr(req.body.stageName, 120)) {
      updates.stageName = cleanStr(req.body.stageName, 120);
    }
    const updated = adminUpdateArtistAccount(id, updates);
    if (!updated) {
      res.status(404).json({ error: 'Artist account not found.' });
      return;
    }
    res.json({ ok: true, artist: updated });
  });

  app.delete('/api/admin/artists/:id', requireAuth(['admin']), (req: AuthenticatedRequest, res: Response) => {
    const id = String(req.params.id || '');
    if (!deleteArtistAccount(id)) {
      res.status(404).json({ error: 'Artist account not found.' });
      return;
    }
    res.json({ ok: true });
  });

  app.patch('/api/admin/withdrawals/:id', requireAuth(['admin']), (req: AuthenticatedRequest, res: Response) => {
    const id = String(req.params.id || '');
    const status = cleanStr(req.body?.status, 30) as WithdrawalStatus;
    if (!['pending', 'approved', 'completed', 'declined'].includes(status)) {
      res.status(400).json({ error: 'Invalid withdrawal status.' });
      return;
    }
    const adminNote = typeof req.body?.adminNote === 'string' ? cleanStr(req.body.adminNote, 400) : undefined;
    const transactionRef =
      typeof req.body?.transactionRef === 'string' ? cleanStr(req.body.transactionRef, 120) : undefined;
    const updated = reviewWithdrawalRequest(id, { status, adminNote, transactionRef });
    if (!updated) {
      res.status(404).json({ error: 'Withdrawal request not found.' });
      return;
    }
    res.json({ ok: true, withdrawal: updated });
  });

  app.patch('/api/admin/contact-messages/:id', requireAuth(['admin']), (req: AuthenticatedRequest, res: Response) => {
    const id = String(req.params.id || '');
    const status = typeof req.body?.status === 'string' ? cleanStr(req.body.status, 30) : undefined;
    if (status && !['received', 'replied', 'archived'].includes(status)) {
      res.status(400).json({ error: 'Invalid contact message status.' });
      return;
    }
    const adminNote = typeof req.body?.adminNote === 'string' ? cleanStr(req.body.adminNote, 500) : undefined;
    const updated = updateContactMessageRecord(id, {
      status: status as 'received' | 'replied' | 'archived' | undefined,
      adminNote,
    });
    if (!updated) {
      res.status(404).json({ error: 'Contact message not found.' });
      return;
    }
    res.json({ ok: true, message: updated });
  });

  app.delete('/api/admin/contact-messages/:id', requireAuth(['admin']), (req: AuthenticatedRequest, res: Response) => {
    const id = String(req.params.id || '');
    if (!deleteContactMessageRecord(id)) {
      res.status(404).json({ error: 'Contact message not found.' });
      return;
    }
    res.json({ ok: true });
  });

  app.patch('/api/admin/newsletter/:id', requireAuth(['admin']), (req: AuthenticatedRequest, res: Response) => {
    const id = String(req.params.id || '');
    const status = typeof req.body?.status === 'string' ? cleanStr(req.body.status, 30) : undefined;
    if (status && !['subscribed', 'replied'].includes(status)) {
      res.status(400).json({ error: 'Invalid subscriber status.' });
      return;
    }
    const adminNote = typeof req.body?.adminNote === 'string' ? cleanStr(req.body.adminNote, 500) : undefined;
    const updated = updateNewsletterSubscriber(id, {
      status: status as 'subscribed' | 'replied' | undefined,
      adminNote,
    });
    if (!updated) {
      res.status(404).json({ error: 'Subscriber not found.' });
      return;
    }
    res.json({ ok: true, subscriber: updated });
  });

  app.delete('/api/admin/newsletter/:id', requireAuth(['admin']), (req: AuthenticatedRequest, res: Response) => {
    const id = String(req.params.id || '');
    if (!deleteNewsletterSubscriber(id)) {
      res.status(404).json({ error: 'Subscriber not found.' });
      return;
    }
    res.json({ ok: true });
  });

  app.patch('/api/admin/inquiries/:kind/:id', requireAuth(['admin']), (req: AuthenticatedRequest, res: Response) => {
    const kind = String(req.params.kind || '') as 'collaboration' | 'partner' | 'sponsor';
    const id = String(req.params.id || '');
    if (!['collaboration', 'partner', 'sponsor'].includes(kind)) {
      res.status(400).json({ error: 'Invalid inquiry type.' });
      return;
    }
    const status = cleanStr(req.body.status, 30) as ReviewStatus;
    if (!['pending_review', 'approved', 'rejected'].includes(status)) {
      res.status(400).json({ error: 'Invalid status.' });
      return;
    }
    const adminNote = typeof req.body.adminNote === 'string' ? cleanStr(req.body.adminNote, 400) : undefined;
    const updated = reviewInquiryRecord(kind, id, status, adminNote);
    if (!updated) {
      res.status(404).json({ error: 'Inquiry not found.' });
      return;
    }
    res.json({ ok: true, inquiry: updated });
  });

  app.delete('/api/admin/inquiries/:kind/:id', requireAuth(['admin']), (req: AuthenticatedRequest, res: Response) => {
    const kind = String(req.params.kind || '') as 'collaboration' | 'partner' | 'sponsor';
    const id = String(req.params.id || '');
    if (!['collaboration', 'partner', 'sponsor'].includes(kind)) {
      res.status(400).json({ error: 'Invalid inquiry type.' });
      return;
    }
    if (!deleteInquiryRecord(kind, id)) {
      res.status(404).json({ error: 'Inquiry not found.' });
      return;
    }
    res.json({ ok: true });
  });

  app.post('/api/admin/payouts/:creatorId', requireAuth(['admin']), (req: AuthenticatedRequest, res: Response) => {
    try {
      const creatorId = String(req.params.creatorId || '');
      const payout = recordMonthlyPayoutForCreator(creatorId);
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

  app.post('/api/collaborations', (req: Request, res: Response) => {
    try {
      const creatorId = cleanStr(req.body.creatorId, 100);
      const creatorName = cleanStr(req.body.creatorName, 120);
      const requesterName = cleanStr(req.body.requesterName, 120);
      const requesterEmail = cleanStr(req.body.requesterEmail, 160);
      const requesterOrganization = cleanStr(req.body.requesterOrganization, 160);
      const country = cleanStr(req.body.country, 100);
      const collaborationFormat = cleanStr(req.body.collaborationFormat, 160);
      const campaignBrief = cleanStr(req.body.campaignBrief, 2000);
      const proposedTimeline = cleanStr(req.body.proposedTimeline, 160);
      const proposedBudget = cleanStr(req.body.proposedBudget, 120);

      if (!creatorId || !creatorName || !requesterName || !EMAIL_REGEX.test(requesterEmail) || !campaignBrief) {
        res.status(400).json({ error: 'Please complete your name, valid email, selected profile, and campaign brief.' });
        return;
      }

      const result = createCollaborationRequest({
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
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to submit collaboration request.' });
    }
  });

  app.post('/api/partners', (req: Request, res: Response) => {
    try {
      const organizationName = cleanStr(req.body.organizationName, 160);
      const website = cleanStr(req.body.website, 300);
      const contactPerson = cleanStr(req.body.contactPerson, 120);
      const email = cleanStr(req.body.email, 160);
      const country = cleanStr(req.body.country, 100);
      const organizationType = cleanStr(req.body.organizationType, 120);
      const proposedCollaboration = cleanStr(req.body.proposedCollaboration, 2000);
      const additionalInfo = cleanStr(req.body.additionalInfo, 2000);

      if (!organizationName || !contactPerson || !EMAIL_REGEX.test(email) || !country || !organizationType || !proposedCollaboration) {
        res.status(400).json({ error: 'Please complete all required organization, contact, and collaboration proposal fields.' });
        return;
      }
      if (website && !isValidHttpUrl(website)) {
        res.status(400).json({ error: 'If provided, website URL must begin with http:// or https://.' });
        return;
      }

      const result = createIndustryPartnerInquiry({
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
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to submit partner inquiry.' });
    }
  });

  app.post('/api/sponsors', (req: Request, res: Response) => {
    try {
      const companyName = cleanStr(req.body.companyName, 160);
      const contactPerson = cleanStr(req.body.contactPerson, 120);
      const email = cleanStr(req.body.email, 160);
      const country = cleanStr(req.body.country, 100);
      const programme = cleanStr(req.body.programme, 160);
      const proposedBudget = cleanStr(req.body.proposedBudget, 120);
      const message = cleanStr(req.body.message, 2000);

      if (!companyName || !contactPerson || !EMAIL_REGEX.test(email) || !country || !programme || !message) {
        res.status(400).json({ error: 'Please complete all required brand, contact, programme, and message fields.' });
        return;
      }

      const result = createSponsorshipInquiry({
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
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to submit sponsorship inquiry.' });
    }
  });

  app.post('/api/contact', (req: Request, res: Response) => {
    try {
      const inquiryType = cleanStr(req.body.inquiryType, 100);
      const fullName = cleanStr(req.body.fullName, 120);
      const email = cleanStr(req.body.email, 160);
      const organizationOrRole = cleanStr(req.body.organizationOrRole, 160);
      const whatsapp = cleanStr(req.body.whatsapp, 60);
      const subject = cleanStr(req.body.subject, 200);
      const message = cleanStr(req.body.message, 2500);

      if (!inquiryType || !fullName || !EMAIL_REGEX.test(email) || !subject || !message) {
        res.status(400).json({ error: 'Please select an inquiry category and complete your name, valid email, subject, and message.' });
        return;
      }

      const result = createContactMessage({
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
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to send message.' });
    }
  });

  app.post('/api/newsletter', (req: Request, res: Response) => {
    try {
      const email = cleanStr(req.body?.email, 160);
      const name = cleanStr(req.body?.name, 120);
      const source = cleanStr(req.body?.source, 60) || 'footer';
      if (!EMAIL_REGEX.test(email)) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }
      const result = createNewsletterSubscriber({ email, name: name || undefined, source });
      res.status(201).json({
        ok: true,
        referenceId: result.referenceId,
        createdAt: result.createdAt,
        message: result.alreadySubscribed
          ? 'You are already subscribed to VYBZ NETWORK updates.'
          : 'Subscribed! Welcome to VYBZ NETWORK updates.',
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to subscribe right now.' });
    }
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const status = typeof (err as { status?: number })?.status === 'number' ? (err as { status: number }).status : 500;
    const message = err instanceof Error ? err.message : 'Unexpected server error.';
    res.status(status).json({ error: message });
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false, watch: null },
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
