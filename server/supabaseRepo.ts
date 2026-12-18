import { SupabaseClient } from '@supabase/supabase-js';
import {
  AdminCredentialRecord,
  AdminSectionPost,
  ArtistAccountRecord,
  ArtistSubmissionRecord,
  CategoryRecord,
  CollaborationRequestRecord,
  ContactMessageRecord,
  CreatorAccountRecord,
  CreatorPostRecord,
  DatabaseSchema,
  DEFAULT_CATEGORIES,
  DEFAULT_SERVER_SITE_CONFIG,
  HomepageBannerRecord,
  IndustryPartnerRecord,
  MediaAssetRecord,
  mergeSiteConfig,
  NewsletterSubscriberRecord,
  PayoutRecord,
  PUBLIC_SAMPLE_CREATOR_PROFILES,
  PublicCreatorProfile,
  SecurityAuditLogRecord,
  SiteContentConfig,
  SponsorshipInquiryRecord,
  WithdrawalRequestRecord,
} from './dbTypes.js';
import { makeSlug } from './security.js';
import { withRetry } from './supabase.js';

function assertOk<T>(result: { data: T; error: { message: string } | null }, context: string): T {
  if (result.error) {
    throw new Error(`${context}: ${result.error.message}`);
  }
  return result.data;
}

function mapMediaAssetRow(r: Record<string, unknown>): MediaAssetRecord {
  return {
    id: String(r.id),
    bucket: String(r.bucket || 'vybz-media'),
    storagePath: String(r.storage_path),
    publicUrl: String(r.public_url),
    mediaType: r.media_type === 'video' ? 'video' : 'image',
    mimeType: String(r.mime_type),
    sizeBytes: Number(r.size_bytes || 0),
    originalFilename: r.original_filename ? String(r.original_filename) : undefined,
    altText: r.alt_text ? String(r.alt_text) : undefined,
    uploadedBy: r.uploaded_by ? String(r.uploaded_by) : undefined,
    createdAt: String(r.created_at),
  };
}

function mapCategoryRow(r: Record<string, unknown>): CategoryRecord {
  return {
    id: String(r.id),
    name: String(r.name),
    slug: String(r.slug),
    description: r.description ? String(r.description) : undefined,
    sortOrder: Number(r.sort_order || 0),
    createdAt: String(r.created_at),
  };
}

function mapBannerRow(r: Record<string, unknown>): HomepageBannerRecord {
  return {
    id: String(r.id),
    bannerKey: String(r.banner_key),
    eyebrow: r.eyebrow ? String(r.eyebrow) : undefined,
    title: String(r.title),
    subtitle: r.subtitle ? String(r.subtitle) : undefined,
    ctaLabel: r.cta_label ? String(r.cta_label) : undefined,
    ctaUrl: r.cta_url ? String(r.cta_url) : undefined,
    mediaAssetId: r.media_asset_id ? String(r.media_asset_id) : undefined,
    imageUrl: r.image_url ? String(r.image_url) : undefined,
    videoAssetId: r.video_asset_id ? String(r.video_asset_id) : undefined,
    videoUrl: r.video_url ? String(r.video_url) : undefined,
    isActive: r.is_active !== false,
    sortOrder: Number(r.sort_order || 0),
    createdAt: String(r.created_at),
    updatedAt: r.updated_at ? String(r.updated_at) : undefined,
  };
}

function mapSectionPostRow(r: Record<string, unknown>): AdminSectionPost {
  const statusRaw = String(r.status || (r.is_active === false ? 'draft' : 'published'));
  const status =
    statusRaw === 'draft' || statusRaw === 'archived' ? statusRaw : 'published';
  return {
    id: String(r.id),
    slug: String(r.slug || r.id),
    section: String(r.section) as AdminSectionPost['section'],
    badge: String(r.badge || 'Featured Update'),
    title: String(r.title),
    description: String(r.description),
    body: r.body ? String(r.body) : undefined,
    categoryId: r.category_id ? String(r.category_id) : undefined,
    categoryName: r.category_name ? String(r.category_name) : undefined,
    tags: Array.isArray(r.tags) ? r.tags.map(String) : [],
    featuredImageId: r.featured_image_id ? String(r.featured_image_id) : undefined,
    imageUrl: r.image_url ? String(r.image_url) : undefined,
    videoAssetId: r.video_asset_id ? String(r.video_asset_id) : undefined,
    videoUrl: r.video_url ? String(r.video_url) : undefined,
    linkLabel: r.link_label ? String(r.link_label) : undefined,
    linkUrl: r.link_url ? String(r.link_url) : undefined,
    status,
    isActive: r.is_active !== false && status === 'published',
    isFeatured: Boolean(r.is_featured),
    publishedAt: r.published_at ? String(r.published_at) : undefined,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at || r.created_at),
  };
}

function mapFeaturedCreatorRow(r: Record<string, unknown>): PublicCreatorProfile {
  return {
    id: String(r.id),
    slug: String(r.slug),
    name: String(r.name),
    primaryRole: String(r.primary_role),
    categories: Array.isArray(r.categories) ? r.categories.map(String) : [],
    isIllustrativeSample: Boolean(r.is_illustrative_sample),
    mediaAssetId: r.media_asset_id ? String(r.media_asset_id) : undefined,
    imageUrl: r.image_url ? String(r.image_url) : undefined,
    portraitTone: (['gold', 'cobalt', 'ember', 'stone'].includes(String(r.portrait_tone))
      ? String(r.portrait_tone)
      : 'gold') as PublicCreatorProfile['portraitTone'],
    countryLabel: r.country_label ? String(r.country_label) : 'Verified upon official onboarding',
    audienceStatsLabel: r.audience_stats_label
      ? String(r.audience_stats_label)
      : 'Verified analytics pending profile confirmation',
    languagesLabel: r.languages_label ? String(r.languages_label) : 'Provided upon profile verification',
    previousCampaignsLabel: r.previous_campaigns_label
      ? String(r.previous_campaigns_label)
      : 'Curated VYBZ showcase profile',
    portfolioSummary: String(r.portfolio_summary),
    availableFormats: Array.isArray(r.available_formats) ? r.available_formats.map(String) : [],
    safeguardingNote: r.safeguarding_note ? String(r.safeguarding_note) : undefined,
    disclaimer: String(r.disclaimer),
  };
}

function mapCreatorAccountRow(r: Record<string, unknown>): CreatorAccountRecord {
  return {
    id: String(r.id),
    referenceId: String(r.reference_id),
    email: String(r.email),
    passwordHash: String(r.password_hash),
    passwordSalt: String(r.password_salt),
    fullName: String(r.full_name),
    stageName: String(r.stage_name),
    country: String(r.country),
    city: String(r.city),
    whatsapp: String(r.whatsapp),
    bio: String(r.bio || ''),
    platforms: Array.isArray(r.platforms) ? r.platforms.map(String) : [],
    profileLinks: String(r.profile_links || ''),
    categories: Array.isArray(r.categories) ? r.categories.map(String) : [],
    languages: String(r.languages || ''),
    payoutMethod: String(r.payout_method || 'Mobile Money'),
    payoutDetails: String(r.payout_details || ''),
    ageConfirmed: Boolean(r.age_confirmed),
    isMinorWithGuardianConsent: Boolean(r.is_minor_with_guardian_consent),
    guardianName: r.guardian_name ? String(r.guardian_name) : undefined,
    guardianContact: r.guardian_contact ? String(r.guardian_contact) : undefined,
    photoAssetId: r.photo_asset_id ? String(r.photo_asset_id) : undefined,
    photoUrl: r.photo_url ? String(r.photo_url) : undefined,
    paidOutUsd: Number(r.paid_out_usd || 0),
    manualAdjustmentUsd: Number(r.manual_adjustment_usd || 0),
    accountStatus: r.account_status === 'suspended' ? 'suspended' : 'active',
    adminDashboardNote: r.admin_dashboard_note ? String(r.admin_dashboard_note) : undefined,
    createdAt: String(r.created_at),
  };
}

function mapCreatorPostRow(r: Record<string, unknown>): CreatorPostRecord {
  return {
    id: String(r.id),
    referenceId: String(r.reference_id),
    creatorId: String(r.creator_id),
    creatorStageName: String(r.creator_stage_name),
    title: String(r.title),
    platform: String(r.platform),
    contentUrl: String(r.content_url),
    songOrCampaign: String(r.song_or_campaign || ''),
    notes: String(r.notes || ''),
    status: String(r.status) as CreatorPostRecord['status'],
    adminNote: r.admin_note ? String(r.admin_note) : undefined,
    baseViews: Number(r.base_views || 0),
    liveRatePerSec: Number(r.live_rate_per_sec || 0),
    earningPer1kViewsUsd: Number(r.earning_per_1k_views_usd || 1.5),
    bonusEarningsUsd: Number(r.bonus_earnings_usd || 0),
    approvedAt: r.approved_at ? String(r.approved_at) : undefined,
    createdAt: String(r.created_at),
  };
}

function mapArtistAccountRow(r: Record<string, unknown>): ArtistAccountRecord {
  return {
    id: String(r.id),
    referenceId: String(r.reference_id),
    email: String(r.email),
    passwordHash: String(r.password_hash),
    passwordSalt: String(r.password_salt),
    artistName: String(r.artist_name),
    stageName: String(r.stage_name),
    country: String(r.country),
    phoneOrWhatsapp: String(r.phone_or_whatsapp),
    socialLinks: String(r.social_links || ''),
    accountStatus: r.account_status === 'suspended' ? 'suspended' : 'active',
    adminDashboardNote: r.admin_dashboard_note ? String(r.admin_dashboard_note) : undefined,
    createdAt: String(r.created_at),
  };
}

function mapArtistSubmissionRow(r: Record<string, unknown>): ArtistSubmissionRecord {
  return {
    id: String(r.id),
    referenceId: String(r.reference_id),
    artistId: String(r.artist_id),
    artistStageName: String(r.artist_stage_name),
    artistEmail: String(r.artist_email),
    songTitle: String(r.song_title),
    contentLink: String(r.content_link),
    platform: String(r.platform),
    objective: String(r.objective),
    notes: String(r.notes || ''),
    status: String(r.status) as ArtistSubmissionRecord['status'],
    adminNote: r.admin_note ? String(r.admin_note) : undefined,
    baseViews: Number(r.base_views || 0),
    liveRatePerSec: Number(r.live_rate_per_sec || 0),
    approvedAt: r.approved_at ? String(r.approved_at) : undefined,
    createdAt: String(r.created_at),
  };
}

export class SupabaseRepo {
  private seeded = false;

  constructor(private readonly client: SupabaseClient) {}

  async ensureSeeded(): Promise<void> {
    if (this.seeded) return;

    // Seed site_settings if absent
    const settingsRes = await this.client
      .from('site_settings')
      .select('key')
      .eq('key', 'default')
      .maybeSingle();
    if (settingsRes.error) {
      throw new Error(`Supabase site_settings check failed: ${settingsRes.error.message}`);
    }
    if (!settingsRes.data) {
      assertOk(
        await this.client
          .from('site_settings')
          .upsert({ key: 'default', config: DEFAULT_SERVER_SITE_CONFIG }, { onConflict: 'key' }),
        'Seed site_settings',
      );
    }

    // Seed categories if empty
    const catsRes = await this.client.from('categories').select('id').limit(1);
    if (!catsRes.error && (!catsRes.data || catsRes.data.length === 0)) {
      await this.client.from('categories').upsert(
        DEFAULT_CATEGORIES.map((c) => ({
          name: c.name,
          slug: c.slug,
          description: c.description || null,
          sort_order: c.sortOrder,
        })),
        { onConflict: 'slug' },
      );
    }

    // Seed featured_creators only on initial project bootstrap (when site_settings was absent)
    if (!settingsRes.data) {
      const fcRes = await this.client.from('featured_creators').select('id').limit(1);
      if (!fcRes.error && (!fcRes.data || fcRes.data.length === 0)) {
        await this.client.from('featured_creators').upsert(
          PUBLIC_SAMPLE_CREATOR_PROFILES.map((p) => ({
            slug: p.slug,
            name: p.name,
            primary_role: p.primaryRole,
            categories: p.categories,
            is_illustrative_sample: true,
            image_url: p.imageUrl || null,
            portrait_tone: p.portraitTone,
            country_label: p.countryLabel,
            audience_stats_label: p.audienceStatsLabel,
            languages_label: p.languagesLabel,
            previous_campaigns_label: p.previousCampaignsLabel,
            portfolio_summary: p.portfolioSummary,
            available_formats: p.availableFormats,
            safeguarding_note: p.safeguardingNote || null,
            disclaimer: p.disclaimer,
          })),
          { onConflict: 'slug' },
        );
      }
    }

    this.seeded = true;
  }

  async readFullDatabase(): Promise<DatabaseSchema> {
    await this.ensureSeeded();
    const [
      adminRes,
      settingsRes,
      categoriesRes,
      mediaRes,
      bannersRes,
      featuredRes,
      postsRes,
      creatorsRes,
      creatorPostsRes,
      artistsRes,
      artistSubsRes,
      payoutsRes,
      withdrawalsRes,
      collabsRes,
      partnersRes,
      sponsorsRes,
      contactsRes,
      newsletterRes,
      auditRes,
    ] = await withRetry(() =>
      Promise.all([
        this.client.from('admin_users').select('*').eq('is_active', true).order('claimed_at', { ascending: false }).limit(1),
        this.client.from('site_settings').select('*').eq('key', 'default').maybeSingle(),
        this.client.from('categories').select('*').order('sort_order', { ascending: true }),
        this.client.from('media_assets').select('*').order('created_at', { ascending: false }),
        this.client.from('homepage_banners').select('*').order('sort_order', { ascending: true }),
        this.client.from('featured_creators').select('*').order('created_at', { ascending: true }),
        this.client.from('section_posts').select('*').order('created_at', { ascending: false }),
        this.client.from('creator_accounts').select('*').order('created_at', { ascending: false }),
        this.client.from('creator_posts').select('*').order('created_at', { ascending: false }),
        this.client.from('artist_accounts').select('*').order('created_at', { ascending: false }),
        this.client.from('artist_submissions').select('*').order('created_at', { ascending: false }),
        this.client.from('payouts').select('*').order('created_at', { ascending: false }),
        this.client.from('withdrawal_requests').select('*').order('created_at', { ascending: false }),
        this.client.from('collaboration_requests').select('*').order('created_at', { ascending: false }),
        this.client.from('industry_partners').select('*').order('created_at', { ascending: false }),
        this.client.from('sponsorship_inquiries').select('*').order('created_at', { ascending: false }),
        this.client.from('contact_messages').select('*').order('created_at', { ascending: false }),
        this.client.from('newsletter_subscribers').select('*').order('created_at', { ascending: false }),
        this.client.from('security_audit_logs').select('*').order('created_at', { ascending: false }).limit(200),
      ]),
    );

    const adminRow = assertOk(adminRes, 'Load admin_users')?.[0];
    const adminCredential: AdminCredentialRecord | null = adminRow
      ? {
          hash: String(adminRow.password_hash),
          salt: String(adminRow.password_salt),
          tokenVersion: Number(adminRow.token_version || 1),
          claimedAt: String(adminRow.claimed_at),
        }
      : null;

    const settingsRow = assertOk(settingsRes, 'Load site_settings');
    const siteConfig = mergeSiteConfig(
      DEFAULT_SERVER_SITE_CONFIG,
      (settingsRow?.config as Partial<SiteContentConfig>) || undefined,
    );

    return {
      adminCredential,
      siteConfig,
      categories: (assertOk(categoriesRes, 'Load categories') || []).map(mapCategoryRow),
      media_assets: (assertOk(mediaRes, 'Load media_assets') || []).map(mapMediaAssetRow),
      homepage_banners: (assertOk(bannersRes, 'Load homepage_banners') || []).map(mapBannerRow),
      featured_creators: (assertOk(featuredRes, 'Load featured_creators') || []).map(
        mapFeaturedCreatorRow,
      ),
      section_posts: (assertOk(postsRes, 'Load section_posts') || []).map(mapSectionPostRow),
      creator_accounts: (assertOk(creatorsRes, 'Load creator_accounts') || []).map(
        mapCreatorAccountRow,
      ),
      creator_posts: (assertOk(creatorPostsRes, 'Load creator_posts') || []).map(
        mapCreatorPostRow,
      ),
      artist_accounts: (assertOk(artistsRes, 'Load artist_accounts') || []).map(
        mapArtistAccountRow,
      ),
      artist_submissions: (assertOk(artistSubsRes, 'Load artist_submissions') || []).map(
        mapArtistSubmissionRow,
      ),
      payouts: (assertOk(payoutsRes, 'Load payouts') || []).map((r) => ({
        id: String(r.id),
        referenceId: String(r.reference_id),
        creatorId: String(r.creator_id),
        creatorStageName: String(r.creator_stage_name),
        amountUsd: Number(r.amount_usd),
        payoutDateLabel: String(r.payout_date_label),
        method: String(r.method),
        status: 'paid' as const,
        createdAt: String(r.created_at),
      })),
      withdrawal_requests: (assertOk(withdrawalsRes, 'Load withdrawal_requests') || []).map((r) => ({
        id: String(r.id),
        referenceId: String(r.reference_id),
        creatorId: String(r.creator_id),
        creatorStageName: String(r.creator_stage_name),
        creatorEmail: String(r.creator_email),
        amountUsd: Number(r.amount_usd),
        method: String(r.method) as WithdrawalRequestRecord['method'],
        paymentDetails: (r.payment_details || {}) as WithdrawalRequestRecord['paymentDetails'],
        creatorNote: r.creator_note ? String(r.creator_note) : undefined,
        status: String(r.status) as WithdrawalRequestRecord['status'],
        adminNote: r.admin_note ? String(r.admin_note) : undefined,
        transactionRef: r.transaction_ref ? String(r.transaction_ref) : undefined,
        payoutCycleLabel: String(r.payout_cycle_label),
        payoutRecorded: Boolean(r.payout_recorded),
        createdAt: String(r.created_at),
        updatedAt: r.updated_at ? String(r.updated_at) : undefined,
      })),
      collaboration_requests: (assertOk(collabsRes, 'Load collaboration_requests') || []).map(
        (r) => ({
          id: String(r.id),
          referenceId: String(r.reference_id),
          creatorId: String(r.creator_id),
          creatorName: String(r.creator_name),
          requesterName: String(r.requester_name),
          requesterEmail: String(r.requester_email),
          requesterOrganization: String(r.requester_organization || ''),
          country: String(r.country || ''),
          collaborationFormat: String(r.collaboration_format || ''),
          campaignBrief: String(r.campaign_brief),
          proposedTimeline: String(r.proposed_timeline || ''),
          proposedBudget: String(r.proposed_budget || ''),
          status: String(r.status) as CollaborationRequestRecord['status'],
          adminNote: r.admin_note ? String(r.admin_note) : undefined,
          createdAt: String(r.created_at),
        }),
      ),
      industry_partners: (assertOk(partnersRes, 'Load industry_partners') || []).map((r) => ({
        id: String(r.id),
        referenceId: String(r.reference_id),
        organizationName: String(r.organization_name),
        website: String(r.website || ''),
        contactPerson: String(r.contact_person),
        email: String(r.email),
        country: String(r.country),
        organizationType: String(r.organization_type),
        proposedCollaboration: String(r.proposed_collaboration),
        additionalInfo: String(r.additional_info || ''),
        status: String(r.status) as IndustryPartnerRecord['status'],
        adminNote: r.admin_note ? String(r.admin_note) : undefined,
        createdAt: String(r.created_at),
      })),
      sponsorship_inquiries: (assertOk(sponsorsRes, 'Load sponsorship_inquiries') || []).map(
        (r) => ({
          id: String(r.id),
          referenceId: String(r.reference_id),
          companyName: String(r.company_name),
          contactPerson: String(r.contact_person),
          email: String(r.email),
          country: String(r.country),
          programme: String(r.programme),
          proposedBudget: String(r.proposed_budget || ''),
          message: String(r.message),
          status: String(r.status) as SponsorshipInquiryRecord['status'],
          adminNote: r.admin_note ? String(r.admin_note) : undefined,
          createdAt: String(r.created_at),
        }),
      ),
      contact_messages: (assertOk(contactsRes, 'Load contact_messages') || []).map((r) => ({
        id: String(r.id),
        referenceId: String(r.reference_id),
        inquiryType: String(r.inquiry_type),
        fullName: String(r.full_name),
        email: String(r.email),
        organizationOrRole: String(r.organization_or_role || ''),
        whatsapp: r.whatsapp ? String(r.whatsapp) : undefined,
        subject: String(r.subject),
        message: String(r.message),
        status: String(r.status) as ContactMessageRecord['status'],
        adminNote: r.admin_note ? String(r.admin_note) : undefined,
        repliedAt: r.replied_at ? String(r.replied_at) : undefined,
        createdAt: String(r.created_at),
      })),
      newsletter_subscribers: (assertOk(newsletterRes, 'Load newsletter_subscribers') || []).map(
        (r) => ({
          id: String(r.id),
          referenceId: String(r.reference_id),
          email: String(r.email),
          name: r.name ? String(r.name) : undefined,
          source: String(r.source || 'footer'),
          status: String(r.status) as NewsletterSubscriberRecord['status'],
          adminNote: r.admin_note ? String(r.admin_note) : undefined,
          createdAt: String(r.created_at),
        }),
      ),
      security_audit_logs: (assertOk(auditRes, 'Load security_audit_logs') || []).map((r) => ({
        id: String(r.id),
        eventType: String(r.event_type),
        actorRole: r.actor_role ? String(r.actor_role) : undefined,
        actorId: r.actor_id ? String(r.actor_id) : undefined,
        ipAddress: r.ip_address ? String(r.ip_address) : undefined,
        path: r.path ? String(r.path) : undefined,
        details: (r.details || {}) as Record<string, unknown>,
        createdAt: String(r.created_at),
      })),
    };
  }

  async getAdminCredential(): Promise<AdminCredentialRecord | null> {
    const res = await this.client
      .from('admin_users')
      .select('*')
      .eq('is_active', true)
      .order('claimed_at', { ascending: false })
      .limit(1);
    const row = assertOk(res, 'Check admin credential')?.[0];
    if (!row) return null;
    return {
      hash: String(row.password_hash),
      salt: String(row.password_salt),
      tokenVersion: Number(row.token_version || 1),
      claimedAt: String(row.claimed_at),
    };
  }

  async saveAdminCredential(cred: AdminCredentialRecord): Promise<void> {
    assertOk(
      await this.client.from('admin_users').upsert(
        {
          email: 'admin@vybz.local',
          role: 'admin',
          password_hash: cred.hash,
          password_salt: cred.salt,
          token_version: cred.tokenVersion,
          is_active: true,
          claimed_at: cred.claimedAt,
        },
        { onConflict: 'email' },
      ),
      'Save admin credential',
    );
  }

  async insertMediaAsset(asset: Omit<MediaAssetRecord, 'id' | 'createdAt'>): Promise<MediaAssetRecord> {
    const res = await withRetry(async () =>
      await this.client
        .from('media_assets')
        .insert({
          bucket: asset.bucket,
          storage_path: asset.storagePath,
          public_url: asset.publicUrl,
          media_type: asset.mediaType,
          mime_type: asset.mimeType,
          size_bytes: asset.sizeBytes,
          original_filename: asset.originalFilename || null,
          alt_text: asset.altText || null,
          uploaded_by: asset.uploadedBy || null,
        })
        .select('*')
        .single(),
    );
    return mapMediaAssetRow(assertOk(res, 'Insert media asset'));
  }

  async updateMediaAsset(
    id: string,
    updates: { originalFilename?: string; altText?: string },
  ): Promise<MediaAssetRecord | null> {
    const patch: Record<string, unknown> = {};
    if (updates.originalFilename !== undefined) patch.original_filename = updates.originalFilename || null;
    if (updates.altText !== undefined) patch.alt_text = updates.altText || null;
    const res = await this.client
      .from('media_assets')
      .update(patch)
      .eq('id', id)
      .select('*')
      .maybeSingle();
    const row = assertOk(res, 'Update media asset');
    return row ? mapMediaAssetRow(row) : null;
  }

  async deleteMediaAsset(id: string): Promise<void> {
    assertOk(await this.client.from('media_assets').delete().eq('id', id), 'Delete media asset');
  }

  async saveSiteConfig(config: SiteContentConfig): Promise<SiteContentConfig> {
    assertOk(
      await this.client
        .from('site_settings')
        .upsert({ key: 'default', config }, { onConflict: 'key' }),
      'Update site_settings',
    );
    return config;
  }

  async syncTagsForPost(postId: string, tags: string[]): Promise<void> {
    await this.client.from('post_tags').delete().eq('post_id', postId);
    if (!tags || tags.length === 0) return;

    const cleanTags = Array.from(new Set(tags.map((t) => t.trim()).filter(Boolean))).slice(0, 15);
    if (cleanTags.length === 0) return;

    const tagPayload = cleanTags.map((name) => ({
      name,
      slug: makeSlug(name, 'tag'),
    }));

    const upserted = assertOk(
      await this.client.from('tags').upsert(tagPayload, { onConflict: 'slug' }).select('id, slug'),
      'Upsert tags',
    );
    if (upserted && upserted.length > 0) {
      await this.client.from('post_tags').upsert(
        upserted.map((t) => ({ post_id: postId, tag_id: t.id })),
        { onConflict: 'post_id,tag_id' },
      );
    }
  }

  async insertSectionPost(post: Omit<AdminSectionPost, 'id' | 'createdAt' | 'updatedAt'>): Promise<AdminSectionPost> {
    const res = await withRetry(async () =>
      await this.client
        .from('section_posts')
        .insert({
          slug: post.slug,
          section: post.section,
          badge: post.badge,
          title: post.title,
          description: post.description,
          body: post.body || null,
          category_id: post.categoryId || null,
          category_name: post.categoryName || null,
          tags: post.tags,
          featured_image_id: post.featuredImageId || null,
          image_url: post.imageUrl || null,
          video_asset_id: post.videoAssetId || null,
          video_url: post.videoUrl || null,
          link_label: post.linkLabel || null,
          link_url: post.linkUrl || null,
          status: post.status,
          is_active: post.isActive,
          is_featured: post.isFeatured,
          published_at: post.publishedAt || null,
        })
        .select('*')
        .single(),
    );
    const created = mapSectionPostRow(assertOk(res, 'Insert section_post'));
    await this.syncTagsForPost(created.id, created.tags);
    return created;
  }

  async updateSectionPost(
    id: string,
    updates: Partial<AdminSectionPost>,
  ): Promise<AdminSectionPost | null> {
    const patch: Record<string, unknown> = {};
    if (updates.slug !== undefined) patch.slug = updates.slug;
    if (updates.section !== undefined) patch.section = updates.section;
    if (updates.badge !== undefined) patch.badge = updates.badge;
    if (updates.title !== undefined) patch.title = updates.title;
    if (updates.description !== undefined) patch.description = updates.description;
    if (updates.body !== undefined) patch.body = updates.body || null;
    if (updates.categoryId !== undefined) patch.category_id = updates.categoryId || null;
    if (updates.categoryName !== undefined) patch.category_name = updates.categoryName || null;
    if (updates.tags !== undefined) patch.tags = updates.tags;
    if (updates.featuredImageId !== undefined) patch.featured_image_id = updates.featuredImageId || null;
    if (updates.imageUrl !== undefined) patch.image_url = updates.imageUrl || null;
    if (updates.videoAssetId !== undefined) patch.video_asset_id = updates.videoAssetId || null;
    if (updates.videoUrl !== undefined) patch.video_url = updates.videoUrl || null;
    if (updates.linkLabel !== undefined) patch.link_label = updates.linkLabel || null;
    if (updates.linkUrl !== undefined) patch.link_url = updates.linkUrl || null;
    if (updates.status !== undefined) patch.status = updates.status;
    if (updates.isActive !== undefined) patch.is_active = updates.isActive;
    if (updates.isFeatured !== undefined) patch.is_featured = updates.isFeatured;
    if (updates.publishedAt !== undefined) patch.published_at = updates.publishedAt || null;

    const res = await this.client
      .from('section_posts')
      .update(patch)
      .eq('id', id)
      .select('*')
      .maybeSingle();
    const updatedRow = assertOk(res, 'Update section_post');
    if (!updatedRow) return null;
    const mapped = mapSectionPostRow(updatedRow);
    if (updates.tags !== undefined) {
      await this.syncTagsForPost(mapped.id, mapped.tags);
    }
    return mapped;
  }

  async deleteSectionPost(id: string): Promise<boolean> {
    const res = await this.client.from('section_posts').delete().eq('id', id).select('id');
    const rows = assertOk(res, 'Delete section_post');
    return Boolean(rows && rows.length > 0);
  }

  async insertCategory(input: { name: string; slug: string; description?: string; sortOrder?: number }): Promise<CategoryRecord> {
    const res = await this.client
      .from('categories')
      .insert({
        name: input.name,
        slug: input.slug,
        description: input.description || null,
        sort_order: input.sortOrder ?? 10,
      })
      .select('*')
      .single();
    return mapCategoryRow(assertOk(res, 'Insert category'));
  }

  async updateCategory(
    id: string,
    updates: { name?: string; slug?: string; description?: string; sortOrder?: number },
  ): Promise<CategoryRecord | null> {
    const patch: Record<string, unknown> = {};
    if (updates.name !== undefined) patch.name = updates.name;
    if (updates.slug !== undefined) patch.slug = updates.slug;
    if (updates.description !== undefined) patch.description = updates.description || null;
    if (updates.sortOrder !== undefined) patch.sort_order = updates.sortOrder;
    const res = await this.client
      .from('categories')
      .update(patch)
      .eq('id', id)
      .select('*')
      .maybeSingle();
    const row = assertOk(res, 'Update category');
    return row ? mapCategoryRow(row) : null;
  }

  async deleteCategory(id: string): Promise<boolean> {
    const res = await this.client.from('categories').delete().eq('id', id).select('id');
    return (assertOk(res, 'Delete category') || []).length > 0;
  }

  async upsertBanner(input: Omit<HomepageBannerRecord, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }): Promise<HomepageBannerRecord> {
    const payload = {
      banner_key: input.bannerKey,
      eyebrow: input.eyebrow || null,
      title: input.title,
      subtitle: input.subtitle || null,
      cta_label: input.ctaLabel || null,
      cta_url: input.ctaUrl || null,
      media_asset_id: input.mediaAssetId || null,
      image_url: input.imageUrl || null,
      video_asset_id: input.videoAssetId || null,
      video_url: input.videoUrl || null,
      is_active: input.isActive,
      sort_order: input.sortOrder,
    };
    const res = input.id
      ? await this.client.from('homepage_banners').update(payload).eq('id', input.id).select('*').single()
      : await this.client.from('homepage_banners').upsert(payload, { onConflict: 'banner_key' }).select('*').single();
    return mapBannerRow(assertOk(res, 'Upsert homepage_banner'));
  }

  async deleteBanner(id: string): Promise<boolean> {
    const res = await this.client.from('homepage_banners').delete().eq('id', id).select('id');
    return (assertOk(res, 'Delete homepage_banner') || []).length > 0;
  }

  async insertFeaturedCreator(profile: Omit<PublicCreatorProfile, 'id'>): Promise<PublicCreatorProfile> {
    const res = await this.client
      .from('featured_creators')
      .insert({
        slug: profile.slug,
        name: profile.name,
        primary_role: profile.primaryRole,
        categories: profile.categories,
        is_illustrative_sample: Boolean(profile.isIllustrativeSample),
        media_asset_id: profile.mediaAssetId || null,
        image_url: profile.imageUrl || null,
        portrait_tone: profile.portraitTone,
        country_label: profile.countryLabel,
        audience_stats_label: profile.audienceStatsLabel,
        languages_label: profile.languagesLabel,
        previous_campaigns_label: profile.previousCampaignsLabel,
        portfolio_summary: profile.portfolioSummary,
        available_formats: profile.availableFormats,
        safeguarding_note: profile.safeguardingNote || null,
        disclaimer: profile.disclaimer,
      })
      .select('*')
      .single();
    return mapFeaturedCreatorRow(assertOk(res, 'Insert featured_creator'));
  }

  async updateFeaturedCreator(id: string, updates: Partial<PublicCreatorProfile>): Promise<PublicCreatorProfile | null> {
    const patch: Record<string, unknown> = {};
    if (updates.name !== undefined) patch.name = updates.name;
    if (updates.primaryRole !== undefined) patch.primary_role = updates.primaryRole;
    if (updates.categories !== undefined) patch.categories = updates.categories;
    if (updates.isIllustrativeSample !== undefined) {
      patch.is_illustrative_sample = Boolean(updates.isIllustrativeSample);
    }
    if (updates.mediaAssetId !== undefined) patch.media_asset_id = updates.mediaAssetId || null;
    if (updates.imageUrl !== undefined) patch.image_url = updates.imageUrl || null;
    if (updates.portraitTone !== undefined) patch.portrait_tone = updates.portraitTone;
    if (updates.countryLabel !== undefined) patch.country_label = updates.countryLabel;
    if (updates.audienceStatsLabel !== undefined) patch.audience_stats_label = updates.audienceStatsLabel;
    if (updates.languagesLabel !== undefined) patch.languages_label = updates.languagesLabel;
    if (updates.previousCampaignsLabel !== undefined) patch.previous_campaigns_label = updates.previousCampaignsLabel;
    if (updates.portfolioSummary !== undefined) patch.portfolio_summary = updates.portfolioSummary;
    if (updates.availableFormats !== undefined) patch.available_formats = updates.availableFormats;
    if (updates.safeguardingNote !== undefined) patch.safeguarding_note = updates.safeguardingNote || null;
    if (updates.disclaimer !== undefined) {
      patch.disclaimer = updates.disclaimer;
    } else if (updates.isIllustrativeSample === false) {
      patch.disclaimer =
        'Featured creator profile managed by VYBZ NETWORK Admin. Collaboration inquiries reviewed individually.';
    }

    const res = await this.client
      .from('featured_creators')
      .update(patch)
      .eq('id', id)
      .select('*')
      .maybeSingle();
    const row = assertOk(res, 'Update featured_creator');
    return row ? mapFeaturedCreatorRow(row) : null;
  }

  async deleteFeaturedCreator(id: string): Promise<boolean> {
    const res = await this.client.from('featured_creators').delete().eq('id', id).select('id');
    return (assertOk(res, 'Delete featured_creator') || []).length > 0;
  }

  async insertSecurityLog(entry: Omit<SecurityAuditLogRecord, 'id' | 'createdAt'>): Promise<void> {
    await this.client.from('security_audit_logs').insert({
      id: globalThis.crypto.randomUUID(),
      event_type: entry.eventType,
      actor_role: entry.actorRole || null,
      actor_id: entry.actorId || null,
      ip_address: entry.ipAddress || null,
      path: entry.path || null,
      details: entry.details || {},
    });
  }

  // Account & platform operations
  async insertCreatorAccount(record: Omit<CreatorAccountRecord, 'id' | 'createdAt'>): Promise<CreatorAccountRecord> {
    const res = await this.client
      .from('creator_accounts')
      .insert({
        reference_id: record.referenceId,
        email: record.email,
        password_hash: record.passwordHash,
        password_salt: record.passwordSalt,
        full_name: record.fullName,
        stage_name: record.stageName,
        country: record.country,
        city: record.city,
        whatsapp: record.whatsapp,
        bio: record.bio,
        platforms: record.platforms,
        profile_links: record.profileLinks,
        categories: record.categories,
        languages: record.languages,
        payout_method: record.payoutMethod,
        payout_details: record.payoutDetails,
        age_confirmed: record.ageConfirmed,
        is_minor_with_guardian_consent: record.isMinorWithGuardianConsent,
        guardian_name: record.guardianName || null,
        guardian_contact: record.guardianContact || null,
        photo_asset_id: record.photoAssetId || null,
        photo_url: record.photoUrl || null,
        paid_out_usd: record.paidOutUsd,
        manual_adjustment_usd: record.manualAdjustmentUsd || 0,
        account_status: record.accountStatus || 'active',
      })
      .select('*')
      .single();
    return mapCreatorAccountRow(assertOk(res, 'Insert creator_account'));
  }

  async updateCreatorAccount(id: string, patch: Record<string, unknown>): Promise<CreatorAccountRecord | null> {
    const res = await this.client
      .from('creator_accounts')
      .update(patch)
      .eq('id', id)
      .select('*')
      .maybeSingle();
    const row = assertOk(res, 'Update creator_account');
    return row ? mapCreatorAccountRow(row) : null;
  }

  async deleteCreatorAccount(id: string): Promise<boolean> {
    const res = await this.client.from('creator_accounts').delete().eq('id', id).select('id');
    return (assertOk(res, 'Delete creator_account') || []).length > 0;
  }

  async insertCreatorPost(record: Omit<CreatorPostRecord, 'id' | 'createdAt'>): Promise<CreatorPostRecord> {
    const res = await this.client
      .from('creator_posts')
      .insert({
        reference_id: record.referenceId,
        creator_id: record.creatorId,
        creator_stage_name: record.creatorStageName,
        title: record.title,
        platform: record.platform,
        content_url: record.contentUrl,
        song_or_campaign: record.songOrCampaign,
        notes: record.notes,
        status: record.status,
        base_views: record.baseViews,
        live_rate_per_sec: record.liveRatePerSec,
        earning_per_1k_views_usd: record.earningPer1kViewsUsd,
        bonus_earnings_usd: record.bonusEarningsUsd,
      })
      .select('*')
      .single();
    return mapCreatorPostRow(assertOk(res, 'Insert creator_post'));
  }

  async updateCreatorPost(id: string, patch: Record<string, unknown>): Promise<CreatorPostRecord | null> {
    const res = await this.client
      .from('creator_posts')
      .update(patch)
      .eq('id', id)
      .select('*')
      .maybeSingle();
    const row = assertOk(res, 'Update creator_post');
    return row ? mapCreatorPostRow(row) : null;
  }

  async deleteCreatorPost(id: string): Promise<boolean> {
    const res = await this.client.from('creator_posts').delete().eq('id', id).select('id');
    return (assertOk(res, 'Delete creator_post') || []).length > 0;
  }

  async insertWithdrawalRequest(record: Omit<WithdrawalRequestRecord, 'id' | 'createdAt'>): Promise<WithdrawalRequestRecord> {
    const res = assertOk(
      await this.client
        .from('withdrawal_requests')
        .insert({
          reference_id: record.referenceId,
          creator_id: record.creatorId,
          creator_stage_name: record.creatorStageName,
          creator_email: record.creatorEmail,
          amount_usd: record.amountUsd,
          method: record.method,
          payment_details: record.paymentDetails,
          creator_note: record.creatorNote || null,
          status: record.status,
          payout_cycle_label: record.payoutCycleLabel,
          payout_recorded: Boolean(record.payoutRecorded),
        })
        .select('*')
        .single(),
      'Insert withdrawal_request',
    );
    return {
      id: String(res.id),
      referenceId: String(res.reference_id),
      creatorId: String(res.creator_id),
      creatorStageName: String(res.creator_stage_name),
      creatorEmail: String(res.creator_email),
      amountUsd: Number(res.amount_usd),
      method: String(res.method) as WithdrawalRequestRecord['method'],
      paymentDetails: (res.payment_details || {}) as WithdrawalRequestRecord['paymentDetails'],
      creatorNote: res.creator_note ? String(res.creator_note) : undefined,
      status: String(res.status) as WithdrawalRequestRecord['status'],
      adminNote: res.admin_note ? String(res.admin_note) : undefined,
      transactionRef: res.transaction_ref ? String(res.transaction_ref) : undefined,
      payoutCycleLabel: String(res.payout_cycle_label),
      payoutRecorded: Boolean(res.payout_recorded),
      createdAt: String(res.created_at),
      updatedAt: res.updated_at ? String(res.updated_at) : undefined,
    };
  }

  async updateWithdrawalRequest(id: string, patch: Record<string, unknown>): Promise<WithdrawalRequestRecord | null> {
    const res = assertOk(
      await this.client.from('withdrawal_requests').update(patch).eq('id', id).select('*').maybeSingle(),
      'Update withdrawal_request',
    );
    if (!res) return null;
    return {
      id: String(res.id),
      referenceId: String(res.reference_id),
      creatorId: String(res.creator_id),
      creatorStageName: String(res.creator_stage_name),
      creatorEmail: String(res.creator_email),
      amountUsd: Number(res.amount_usd),
      method: String(res.method) as WithdrawalRequestRecord['method'],
      paymentDetails: (res.payment_details || {}) as WithdrawalRequestRecord['paymentDetails'],
      creatorNote: res.creator_note ? String(res.creator_note) : undefined,
      status: String(res.status) as WithdrawalRequestRecord['status'],
      adminNote: res.admin_note ? String(res.admin_note) : undefined,
      transactionRef: res.transaction_ref ? String(res.transaction_ref) : undefined,
      payoutCycleLabel: String(res.payout_cycle_label),
      payoutRecorded: Boolean(res.payout_recorded),
      createdAt: String(res.created_at),
      updatedAt: res.updated_at ? String(res.updated_at) : undefined,
    };
  }

  async insertPayout(record: Omit<PayoutRecord, 'id' | 'createdAt'>): Promise<PayoutRecord> {
    const res = assertOk(
      await this.client
        .from('payouts')
        .insert({
          reference_id: record.referenceId,
          creator_id: record.creatorId,
          creator_stage_name: record.creatorStageName,
          amount_usd: record.amountUsd,
          payout_date_label: record.payoutDateLabel,
          method: record.method,
          status: 'paid',
        })
        .select('*')
        .single(),
      'Insert payout',
    );
    return {
      id: String(res.id),
      referenceId: String(res.reference_id),
      creatorId: String(res.creator_id),
      creatorStageName: String(res.creator_stage_name),
      amountUsd: Number(res.amount_usd),
      payoutDateLabel: String(res.payout_date_label),
      method: String(res.method),
      status: 'paid',
      createdAt: String(res.created_at),
    };
  }

  async deletePayoutByReference(referenceId: string): Promise<void> {
    assertOk(await this.client.from('payouts').delete().eq('reference_id', referenceId), 'Delete payout');
  }

  async insertArtistAccount(record: Omit<ArtistAccountRecord, 'id' | 'createdAt'>): Promise<ArtistAccountRecord> {
    const res = await this.client
      .from('artist_accounts')
      .insert({
        reference_id: record.referenceId,
        email: record.email,
        password_hash: record.passwordHash,
        password_salt: record.passwordSalt,
        artist_name: record.artistName,
        stage_name: record.stageName,
        country: record.country,
        phone_or_whatsapp: record.phoneOrWhatsapp,
        social_links: record.socialLinks,
        account_status: record.accountStatus || 'active',
      })
      .select('*')
      .single();
    return mapArtistAccountRow(assertOk(res, 'Insert artist_account'));
  }

  async updateArtistAccount(id: string, patch: Record<string, unknown>): Promise<ArtistAccountRecord | null> {
    const res = await this.client
      .from('artist_accounts')
      .update(patch)
      .eq('id', id)
      .select('*')
      .maybeSingle();
    const row = assertOk(res, 'Update artist_account');
    return row ? mapArtistAccountRow(row) : null;
  }

  async deleteArtistAccount(id: string): Promise<boolean> {
    const res = await this.client.from('artist_accounts').delete().eq('id', id).select('id');
    return (assertOk(res, 'Delete artist_account') || []).length > 0;
  }

  async insertArtistSubmission(record: Omit<ArtistSubmissionRecord, 'id' | 'createdAt'>): Promise<ArtistSubmissionRecord> {
    const res = await this.client
      .from('artist_submissions')
      .insert({
        reference_id: record.referenceId,
        artist_id: record.artistId,
        artist_stage_name: record.artistStageName,
        artist_email: record.artistEmail,
        song_title: record.songTitle,
        content_link: record.contentLink,
        platform: record.platform,
        objective: record.objective,
        notes: record.notes,
        status: record.status,
        base_views: record.baseViews,
        live_rate_per_sec: record.liveRatePerSec,
      })
      .select('*')
      .single();
    return mapArtistSubmissionRow(assertOk(res, 'Insert artist_submission'));
  }

  async updateArtistSubmission(id: string, patch: Record<string, unknown>): Promise<ArtistSubmissionRecord | null> {
    const res = await this.client
      .from('artist_submissions')
      .update(patch)
      .eq('id', id)
      .select('*')
      .maybeSingle();
    const row = assertOk(res, 'Update artist_submission');
    return row ? mapArtistSubmissionRow(row) : null;
  }

  async deleteArtistSubmission(id: string): Promise<boolean> {
    const res = await this.client.from('artist_submissions').delete().eq('id', id).select('id');
    return (assertOk(res, 'Delete artist_submission') || []).length > 0;
  }

  async insertGeneric(table: string, row: Record<string, unknown>): Promise<Record<string, unknown>> {
    const res = await this.client.from(table).insert(row).select('*').single();
    return assertOk(res, `Insert ${table}`);
  }

  async updateGeneric(table: string, id: string, patch: Record<string, unknown>): Promise<Record<string, unknown> | null> {
    const res = await this.client.from(table).update(patch).eq('id', id).select('*').maybeSingle();
    return assertOk(res, `Update ${table}`);
  }

  async deleteGeneric(table: string, id: string): Promise<boolean> {
    const res = await this.client.from(table).delete().eq('id', id).select('id');
    return (assertOk(res, `Delete ${table}`) || []).length > 0;
  }

  async getSettingJson<T>(key: string, fallback: T): Promise<T> {
    const res = await this.client
      .from('site_settings')
      .select('config')
      .eq('key', key)
      .maybeSingle();
    if (res.error || !res.data || res.data.config === null || res.data.config === undefined) {
      return fallback;
    }
    return res.data.config as T;
  }

  async saveSettingJson(key: string, value: unknown): Promise<void> {
    assertOk(
      await this.client
        .from('site_settings')
        .upsert({ key, config: value }, { onConflict: 'key' }),
      `Save setting ${key}`,
    );
  }

  async getAuthUserStatus(role: 'creator' | 'artist', id: string): Promise<boolean> {
    const table = role === 'creator' ? 'creator_accounts' : 'artist_accounts';
    const res = await this.client
      .from(table)
      .select('id, account_status')
      .eq('id', id)
      .maybeSingle();
    if (res.error || !res.data) return false;
    return res.data.account_status !== 'suspended';
  }

  private emptyDatabaseShell(): DatabaseSchema {
    return {
      adminCredential: null,
      siteConfig: DEFAULT_SERVER_SITE_CONFIG,
      categories: [],
      media_assets: [],
      homepage_banners: [],
      featured_creators: [],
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
  }

  async readCommunityTables(): Promise<DatabaseSchema> {
    const [creatorsRes, creatorPostsRes, artistsRes, artistSubsRes] = await withRetry(() =>
      Promise.all([
        this.client.from('creator_accounts').select('*').order('created_at', { ascending: false }),
        this.client.from('creator_posts').select('*').order('created_at', { ascending: false }),
        this.client.from('artist_accounts').select('*').order('created_at', { ascending: false }),
        this.client.from('artist_submissions').select('*').order('created_at', { ascending: false }),
      ]),
    );
    const base = this.emptyDatabaseShell();
    base.creator_accounts = (assertOk(creatorsRes, 'Load creator_accounts') || []).map(mapCreatorAccountRow);
    base.creator_posts = (assertOk(creatorPostsRes, 'Load creator_posts') || []).map(mapCreatorPostRow);
    base.artist_accounts = (assertOk(artistsRes, 'Load artist_accounts') || []).map(mapArtistAccountRow);
    base.artist_submissions = (assertOk(artistSubsRes, 'Load artist_submissions') || []).map(mapArtistSubmissionRow);
    return base;
  }

  async readCreatorDashboardTables(): Promise<DatabaseSchema> {
    const [creatorsRes, creatorPostsRes, payoutsRes, withdrawalsRes] = await withRetry(() =>
      Promise.all([
        this.client.from('creator_accounts').select('*').order('created_at', { ascending: false }),
        this.client.from('creator_posts').select('*').order('created_at', { ascending: false }),
        this.client.from('payouts').select('*').order('created_at', { ascending: false }),
        this.client.from('withdrawal_requests').select('*').order('created_at', { ascending: false }),
      ]),
    );
    const base = this.emptyDatabaseShell();
    base.creator_accounts = (assertOk(creatorsRes, 'Load creator_accounts') || []).map(mapCreatorAccountRow);
    base.creator_posts = (assertOk(creatorPostsRes, 'Load creator_posts') || []).map(mapCreatorPostRow);
    base.payouts = (assertOk(payoutsRes, 'Load payouts') || []).map((r) => ({
      id: String(r.id),
      referenceId: String(r.reference_id),
      creatorId: String(r.creator_id),
      creatorStageName: String(r.creator_stage_name),
      amountUsd: Number(r.amount_usd),
      payoutDateLabel: String(r.payout_date_label),
      method: String(r.method),
      status: 'paid' as const,
      createdAt: String(r.created_at),
    }));
    base.withdrawal_requests = (assertOk(withdrawalsRes, 'Load withdrawal_requests') || []).map((r) => ({
      id: String(r.id),
      referenceId: String(r.reference_id),
      creatorId: String(r.creator_id),
      creatorStageName: String(r.creator_stage_name),
      creatorEmail: String(r.creator_email),
      amountUsd: Number(r.amount_usd),
      method: String(r.method) as WithdrawalRequestRecord['method'],
      paymentDetails: (r.payment_details || {}) as WithdrawalRequestRecord['paymentDetails'],
      creatorNote: r.creator_note ? String(r.creator_note) : undefined,
      status: String(r.status) as WithdrawalRequestRecord['status'],
      adminNote: r.admin_note ? String(r.admin_note) : undefined,
      transactionRef: r.transaction_ref ? String(r.transaction_ref) : undefined,
      payoutCycleLabel: String(r.payout_cycle_label),
      payoutRecorded: Boolean(r.payout_recorded),
      createdAt: String(r.created_at),
      updatedAt: r.updated_at ? String(r.updated_at) : undefined,
    }));
    return base;
  }

  async readArtistDashboardTables(): Promise<DatabaseSchema> {
    const [artistsRes, artistSubsRes] = await withRetry(() =>
      Promise.all([
        this.client.from('artist_accounts').select('*').order('created_at', { ascending: false }),
        this.client.from('artist_submissions').select('*').order('created_at', { ascending: false }),
      ]),
    );
    const base = this.emptyDatabaseShell();
    base.artist_accounts = (assertOk(artistsRes, 'Load artist_accounts') || []).map(mapArtistAccountRow);
    base.artist_submissions = (assertOk(artistSubsRes, 'Load artist_submissions') || []).map(mapArtistSubmissionRow);
    return base;
  }
}

