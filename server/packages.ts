import {
  CommunityState,
  PackageChatOverrideMode,
  PackageOrderRecord,
  PackagePlanRecord,
  PackageTierId,
  PackagesState,
  UserPackageSummary,
} from './dbTypes.js';

export const SETTING_KEY_PACKAGES = 'vybz_packages_state';

export const DEFAULT_PACKAGE_PAYMENT_INSTRUCTIONS =
  'Send the exact package amount (USD or local equivalent) to the official VYBZ NETWORK Admin Escrow account (M-Pesa / Bank Wire / PayPal), then enter your transaction code below. Once Admin approves, 100% earnings and Open 1-on-1 Chat across all creators and artists activate immediately.';

export const DEFAULT_PACKAGE_PLANS: PackagePlanRecord[] = [
  {
    id: 'free',
    name: 'Free Starter',
    tagline: 'Submit links & content with a 35% platform fee',
    badge: 'Free Tier',
    priceUsd: 0,
    platformFeePercent: 35,
    chatEnabled: false,
    accentTone: 'slate',
    features: [
      'Submit music & video content links',
      '65% creator net payouts (35% platform fee)',
      'Monthly settlement every 26th',
      'Direct 1-on-1 chat locked until upgrade',
    ],
    isPopular: false,
    isActive: true,
    sortOrder: 1,
  },
  {
    id: 'starter',
    name: 'Starter Pro',
    tagline: 'Unlock 100% payouts & open chat everywhere',
    badge: '100% Payouts',
    priceUsd: 15,
    platformFeePercent: 0,
    chatEnabled: true,
    accentTone: 'cyan',
    features: [
      '100% creator payouts (0% fee cut)',
      'Open Direct Chat with all creators & artists',
      'Unlimited music & content link submissions',
      'Standard 15m–24h link verification',
    ],
    isPopular: false,
    isActive: true,
    sortOrder: 2,
  },
  {
    id: 'growth',
    name: 'Growth Pass',
    tagline: 'Priority campaigns, 100% revenue & open chat',
    badge: 'Most Popular',
    priceUsd: 35,
    platformFeePercent: 0,
    chatEnabled: true,
    accentTone: 'crimson',
    features: [
      '100% creator payouts (0% fee cut)',
      'Open Direct Chat with all creators & artists',
      'Priority review for artist & creator links',
      'Eligible for paid brand briefs & collabs',
    ],
    isPopular: true,
    isActive: true,
    sortOrder: 3,
  },
  {
    id: 'vip',
    name: 'VIP All-Access',
    tagline: 'Full 100% earnings, VIP slide & open chat access',
    badge: 'VIP Priority',
    priceUsd: 75,
    platformFeePercent: 0,
    chatEnabled: true,
    accentTone: 'gold',
    features: [
      '100% creator payouts (0% fee cut)',
      'Open Direct Chat with all creators & artists',
      'Top priority for Featured Showcase & Blue Tick',
      'Dedicated sponsor & label matchmaking',
    ],
    isPopular: false,
    isActive: true,
    sortOrder: 4,
  },
];

export const DEFAULT_PACKAGES_STATE: PackagesState = {
  plans: DEFAULT_PACKAGE_PLANS,
  orders: [],
  paymentInstructions: DEFAULT_PACKAGE_PAYMENT_INSTRUCTIONS,
};

const VALID_TIER_IDS = new Set<PackageTierId>(['free', 'starter', 'growth', 'vip']);

export function isValidPackageTierId(val: unknown): val is PackageTierId {
  return typeof val === 'string' && VALID_TIER_IDS.has(val as PackageTierId);
}

export function normalizePackagePlans(rawPlans: unknown): PackagePlanRecord[] {
  const byId = new Map<PackageTierId, PackagePlanRecord>();
  for (const def of DEFAULT_PACKAGE_PLANS) {
    byId.set(def.id, { ...def, features: def.features.slice() });
  }

  if (Array.isArray(rawPlans)) {
    for (const item of rawPlans) {
      if (!item || typeof item !== 'object') continue;
      const obj = item as Partial<PackagePlanRecord>;
      if (!isValidPackageTierId(obj.id)) continue;
      const base = byId.get(obj.id)!;
      const priceUsd =
        typeof obj.priceUsd === 'number' && Number.isFinite(obj.priceUsd) && obj.priceUsd >= 0
          ? Number(Math.min(50000, obj.priceUsd).toFixed(2))
          : base.priceUsd;
      const platformFeePercent =
        typeof obj.platformFeePercent === 'number' &&
        Number.isFinite(obj.platformFeePercent) &&
        obj.platformFeePercent >= 0 &&
        obj.platformFeePercent <= 95
          ? Number(obj.platformFeePercent.toFixed(2))
          : base.platformFeePercent;
      const features =
        Array.isArray(obj.features) && obj.features.length > 0
          ? obj.features.map((f) => String(f).trim()).filter(Boolean).slice(0, 10)
          : base.features;

      byId.set(obj.id, {
        ...base,
        name: typeof obj.name === 'string' && obj.name.trim() ? obj.name.trim().slice(0, 60) : base.name,
        tagline:
          typeof obj.tagline === 'string' && obj.tagline.trim()
            ? obj.tagline.trim().slice(0, 140)
            : base.tagline,
        badge:
          typeof obj.badge === 'string'
            ? obj.badge.trim().slice(0, 40) || undefined
            : base.badge,
        priceUsd: obj.id === 'free' ? 0 : priceUsd,
        platformFeePercent,
        chatEnabled: typeof obj.chatEnabled === 'boolean' ? obj.chatEnabled : base.chatEnabled,
        accentTone:
          obj.accentTone === 'slate' ||
          obj.accentTone === 'cyan' ||
          obj.accentTone === 'crimson' ||
          obj.accentTone === 'gold'
            ? obj.accentTone
            : base.accentTone,
        features,
        isPopular: typeof obj.isPopular === 'boolean' ? obj.isPopular : base.isPopular,
        isActive: typeof obj.isActive === 'boolean' ? obj.isActive : base.isActive,
        sortOrder:
          typeof obj.sortOrder === 'number' && Number.isFinite(obj.sortOrder)
            ? obj.sortOrder
            : base.sortOrder,
      });
    }
  }

  return Array.from(byId.values()).sort((a, b) => a.sortOrder - b.sortOrder);
}

export function normalizePackagesState(raw: unknown): PackagesState {
  if (!raw || typeof raw !== 'object') {
    return {
      plans: DEFAULT_PACKAGE_PLANS.map((p) => ({ ...p, features: p.features.slice() })),
      orders: [],
      paymentInstructions: DEFAULT_PACKAGE_PAYMENT_INSTRUCTIONS,
    };
  }
  const obj = raw as Partial<PackagesState>;
  return {
    plans: normalizePackagePlans(obj.plans),
    orders: Array.isArray(obj.orders) ? (obj.orders as PackageOrderRecord[]).slice() : [],
    paymentInstructions:
      typeof obj.paymentInstructions === 'string' && obj.paymentInstructions.trim()
        ? obj.paymentInstructions.trim()
        : DEFAULT_PACKAGE_PAYMENT_INSTRUCTIONS,
  };
}

export function resolveUserPackageSummary(
  packagesState: PackagesState,
  community: CommunityState,
  userId: string,
): UserPackageSummary {
  const meta = community.profilesMeta[userId] || {};
  const plans = packagesState.plans.length > 0 ? packagesState.plans : DEFAULT_PACKAGE_PLANS;

  const selectedId = isValidPackageTierId(meta.selectedPackageId) ? meta.selectedPackageId : null;
  const matchedPlan = selectedId ? plans.find((p) => p.id === selectedId) : null;

  const pendingOrder =
    packagesState.orders
      .filter((o) => o.userId === userId && o.status === 'pending_admin')
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))[0] || null;

  const freePlan = plans.find((p) => p.id === 'free') || DEFAULT_PACKAGE_PLANS[0];
  const rawFee = matchedPlan
    ? matchedPlan.platformFeePercent
    : freePlan.platformFeePercent;
  const platformFeePercent =
    typeof meta.platformFeeOverridePercent === 'number' &&
    Number.isFinite(meta.platformFeeOverridePercent) &&
    meta.platformFeeOverridePercent >= 0 &&
    meta.platformFeeOverridePercent <= 95
      ? Number(meta.platformFeeOverridePercent.toFixed(2))
      : rawFee;

  const chatOverrideMode: PackageChatOverrideMode =
    meta.chatOverrideMode === 'open' || meta.chatOverrideMode === 'locked'
      ? meta.chatOverrideMode
      : 'auto';

  const baseChatEnabled = matchedPlan ? matchedPlan.chatEnabled : false;
  const chatEnabled =
    chatOverrideMode === 'open'
      ? true
      : chatOverrideMode === 'locked'
        ? false
        : baseChatEnabled;

  return {
    hasSelectedPackage: Boolean(matchedPlan),
    packageId: matchedPlan ? matchedPlan.id : null,
    packageName: matchedPlan ? matchedPlan.name : 'No Package Selected',
    priceUsd: matchedPlan ? matchedPlan.priceUsd : 0,
    isPaidPackage: Boolean(matchedPlan && matchedPlan.id !== 'free' && matchedPlan.priceUsd > 0),
    platformFeePercent,
    platformFeeOverridePercent:
      typeof meta.platformFeeOverridePercent === 'number' &&
      Number.isFinite(meta.platformFeeOverridePercent)
        ? Number(meta.platformFeeOverridePercent.toFixed(2))
        : null,
    creatorSharePercent: Number(Math.max(0, 100 - platformFeePercent).toFixed(2)),
    chatEnabled,
    chatOverrideMode,
    activatedAt: meta.packageActivatedAt,
    pendingOrder,
  };
}
