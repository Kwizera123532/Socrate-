import {
  CommunityState,
  PackageAccentTone,
  PackageChatOverrideMode,
  PackageOrderRecord,
  PackagePaymentDetails,
  PackagePaymentMethod,
  PackagePaymentMethodConfig,
  PackagePlanRecord,
  PackageTierId,
  PackagesState,
  UserPackageSummary,
} from './dbTypes.js';

export const SETTING_KEY_PACKAGES = 'vybz_packages_state';
export const CURRENT_PACKAGES_SCHEMA_VERSION = 2;

export const DEFAULT_PACKAGE_PAYMENT_INSTRUCTIONS =
  'Choose your preferred payment method below, send the exact package amount (USD or local equivalent), then paste your transaction reference code. Admin verifies fast and activates your membership immediately.';

export const DEFAULT_PACKAGE_PAYMENT_METHODS: PackagePaymentMethodConfig[] = [
  {
    id: 'mpesa',
    enabled: true,
    label: 'Mobile Money / M-Pesa',
    accountTitle: 'VYBZ NETWORK Admin',
    accountValue: '',
    extraInfo: 'M-Pesa · Airtel Money · MTN MoMo · Mixx by Yas',
    instructions:
      'Send to the official Mobile Money number or Paybill shown above (or confirm via Admin support), then enter your sender name, phone number, and SMS receipt code.',
  },
  {
    id: 'wire_transfer',
    enabled: true,
    label: 'Bank / Wire Transfer',
    accountTitle: 'VYBZ NETWORK Official Account',
    accountValue: '',
    extraInfo: 'Local Bank · SWIFT · IBAN',
    instructions:
      'Transfer the exact package amount to our bank account, then paste your bank transfer reference below for quick Admin verification.',
  },
  {
    id: 'paypal',
    enabled: true,
    label: 'PayPal',
    accountTitle: 'VYBZ NETWORK PayPal',
    accountValue: '',
    extraInfo: 'Instant USD transfer worldwide',
    instructions:
      'Send via PayPal in USD to the official email/link above, then enter your PayPal email and transaction ID below.',
  },
  {
    id: 'other',
    enabled: true,
    label: 'Card / Crypto / Other',
    accountTitle: 'Alternative Payment Link / Wallet',
    accountValue: '',
    extraInfo: 'Visa/Mastercard Link · USDT · Flutterwave · CashApp',
    instructions:
      'Use any alternative payment channel arranged with VYBZ Admin (Card link, USDT, WorldRemit, Western Union, etc.), then enter your channel and receipt code below.',
  },
];

export const DEFAULT_PACKAGE_PLANS: PackagePlanRecord[] = [
  {
    id: 'free',
    name: 'Free Plan',
    tagline: 'Start immediately & earn from Artist Sound Campaigns (35% platform fee)',
    badge: 'Free Plan · 35% Fee',
    priceUsd: 0,
    priceLabel: '$0',
    billingLabel: 'forever free',
    ctaText: 'Start Free (35% Fee)',
    platformFeePercent: 35,
    chatEnabled: false,
    accentTone: 'slate',
    features: [
      'Browse all live Artist Sound Campaigns & submit TikTok links',
      '65% creator net payouts (35% platform fee deducted from earnings)',
      'Eligible for Top 20 Leaderboard & Winners showcase',
      'Scheduled payouts every 26th of the month',
    ],
    isPopular: false,
    isCustomQuote: false,
    isActive: true,
    sortOrder: 1,
  },
  {
    id: 'starter',
    name: 'Starter Membership',
    tagline: 'First paid membership — keep 100% of every payout with 0% fee cut',
    badge: 'Membership 1 · 100%',
    priceUsd: 29.99,
    priceLabel: '',
    billingLabel: 'membership',
    ctaText: 'Pay $29.99 & Activate',
    platformFeePercent: 0,
    chatEnabled: false,
    accentTone: 'cyan',
    features: [
      '100% creator payouts (0% platform fee deducted)',
      'Unlimited TikTok sound campaign submissions',
      'Faster Admin video quality inspection',
      'Full eligibility for Winner bonuses & prize pools',
    ],
    isPopular: false,
    isCustomQuote: false,
    isActive: true,
    sortOrder: 2,
  },
  {
    id: 'growth',
    name: 'Growth Membership',
    tagline: 'Scale your reach with priority Sound Campaigns & 100% earnings',
    badge: 'Most Popular',
    priceUsd: 72,
    priceLabel: '',
    billingLabel: 'membership',
    ctaText: 'Pay $72 & Activate',
    platformFeePercent: 0,
    chatEnabled: false,
    accentTone: 'crimson',
    features: [
      '100% creator payouts (0% platform fee deducted)',
      'Priority review queue for TikTok campaign videos',
      'Priority placement inside high-budget Sound Campaigns',
      'Blue Tick Verified Account fast-track eligibility',
    ],
    isPopular: true,
    isCustomQuote: false,
    isActive: true,
    sortOrder: 3,
  },
  {
    id: 'vip',
    name: 'VIP Membership',
    tagline: 'Elite creator & artist tier — 100% revenue, VIP briefs & top priority',
    badge: 'VIP Tier',
    priceUsd: 115,
    priceLabel: '',
    billingLabel: 'membership',
    ctaText: 'Pay $115 & Activate',
    platformFeePercent: 0,
    chatEnabled: false,
    accentTone: 'gold',
    features: [
      '100% creator payouts (0% platform fee deducted)',
      'Top priority for Blue Tick Verified Badge & Homepage Slide',
      'Access to exclusive VIP Sound Campaigns & label prize pools',
      'Dedicated Admin review & sponsor campaign priority',
    ],
    isPopular: false,
    isCustomQuote: false,
    isActive: true,
    sortOrder: 4,
  },
  {
    id: 'custom',
    name: 'Custom Plan Premium',
    tagline: 'Tailored deal for labels, big creators, agencies & custom brand campaigns',
    badge: 'Custom Premium',
    priceUsd: 0,
    priceLabel: 'Custom Quote',
    billingLabel: 'tailored plan',
    ctaText: 'Choose Custom Plan',
    platformFeePercent: 0,
    chatEnabled: false,
    accentTone: 'violet',
    features: [
      'Custom pricing & custom payout split negotiated with Admin',
      'Dedicated multi-sound or multi-creator campaign packages',
      'White-glove TikTok video inspection & rapid payouts',
      'Custom reporting, Winners spotlight & brand sponsorship rollout',
    ],
    isPopular: false,
    isCustomQuote: true,
    isActive: true,
    sortOrder: 5,
  },
];

export const DEFAULT_PACKAGES_STATE: PackagesState = {
  schemaVersion: CURRENT_PACKAGES_SCHEMA_VERSION,
  plans: DEFAULT_PACKAGE_PLANS,
  orders: [],
  paymentInstructions: DEFAULT_PACKAGE_PAYMENT_INSTRUCTIONS,
  paymentMethods: DEFAULT_PACKAGE_PAYMENT_METHODS,
};

const VALID_TIER_IDS = new Set<PackageTierId>(['free', 'starter', 'growth', 'vip', 'custom']);
const VALID_PAID_TIER_IDS = new Set<PackageTierId>(['starter', 'growth', 'vip', 'custom']);
const VALID_ACCENT_TONES = new Set<PackageAccentTone>(['slate', 'cyan', 'crimson', 'gold', 'violet']);
const VALID_PAYMENT_METHODS = new Set<PackagePaymentMethod>(['mpesa', 'wire_transfer', 'paypal', 'other']);

export function isValidPackageTierId(val: unknown): val is PackageTierId {
  return typeof val === 'string' && VALID_TIER_IDS.has(val as PackageTierId);
}

export function isValidPaidPackageTierId(val: unknown): val is PackageTierId {
  return typeof val === 'string' && VALID_PAID_TIER_IDS.has(val as PackageTierId);
}

export function isValidPackagePaymentMethod(val: unknown): val is PackagePaymentMethod {
  return typeof val === 'string' && VALID_PAYMENT_METHODS.has(val as PackagePaymentMethod);
}

export function formatPackagePrice(plan: Pick<PackagePlanRecord, 'priceUsd' | 'priceLabel' | 'isCustomQuote'>): string {
  if (plan.priceLabel && plan.priceLabel.trim()) return plan.priceLabel.trim();
  if (plan.isCustomQuote && plan.priceUsd <= 0) return 'Custom Quote';
  if (plan.priceUsd <= 0) return '$0';
  return Number.isInteger(plan.priceUsd)
    ? `$${plan.priceUsd.toFixed(0)}`
    : `$${plan.priceUsd.toFixed(2)}`;
}

export function normalizePackagePaymentMethods(rawMethods: unknown): PackagePaymentMethodConfig[] {
  const byId = new Map<PackagePaymentMethod, PackagePaymentMethodConfig>();
  for (const def of DEFAULT_PACKAGE_PAYMENT_METHODS) {
    byId.set(def.id, { ...def });
  }
  if (Array.isArray(rawMethods)) {
    for (const item of rawMethods) {
      if (!item || typeof item !== 'object') continue;
      const obj = item as Partial<PackagePaymentMethodConfig>;
      if (!isValidPackagePaymentMethod(obj.id)) continue;
      const base = byId.get(obj.id)!;
      byId.set(obj.id, {
        id: obj.id,
        enabled: typeof obj.enabled === 'boolean' ? obj.enabled : base.enabled,
        label:
          typeof obj.label === 'string' && obj.label.trim()
            ? obj.label.trim().slice(0, 60)
            : base.label,
        accountTitle:
          typeof obj.accountTitle === 'string'
            ? obj.accountTitle.trim().slice(0, 120)
            : base.accountTitle,
        accountValue:
          typeof obj.accountValue === 'string'
            ? obj.accountValue.trim().slice(0, 200)
            : base.accountValue,
        extraInfo:
          typeof obj.extraInfo === 'string'
            ? obj.extraInfo.trim().slice(0, 160)
            : base.extraInfo,
        instructions:
          typeof obj.instructions === 'string'
            ? obj.instructions.trim().slice(0, 500)
            : base.instructions,
      });
    }
  }
  return Array.from(byId.values());
}

export function normalizePackagePlans(rawPlans: unknown, isLegacyV1 = false): PackagePlanRecord[] {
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
      let priceUsd =
        typeof obj.priceUsd === 'number' && Number.isFinite(obj.priceUsd) && obj.priceUsd >= 0
          ? Number(Math.min(100000, obj.priceUsd).toFixed(2))
          : base.priceUsd;

      // One-time seamless migration from legacy 4-tier prices ($15/$35/$75) to new 5-tier defaults ($29.99/$72/$115 + Custom)
      if (isLegacyV1) {
        if (obj.id === 'starter' && priceUsd === 15) priceUsd = 29.99;
        if (obj.id === 'growth' && priceUsd === 35) priceUsd = 72;
        if (obj.id === 'vip' && priceUsd === 75) priceUsd = 115;
      }

      const platformFeePercent =
        typeof obj.platformFeePercent === 'number' &&
        Number.isFinite(obj.platformFeePercent) &&
        obj.platformFeePercent >= 0 &&
        obj.platformFeePercent <= 95
          ? Number(obj.platformFeePercent.toFixed(2))
          : base.platformFeePercent;
      const features =
        Array.isArray(obj.features) && obj.features.length > 0
          ? obj.features.map((f) => String(f).trim()).filter(Boolean).slice(0, 12)
          : base.features;

      byId.set(obj.id, {
        ...base,
        name:
          typeof obj.name === 'string' && obj.name.trim()
            ? obj.name.trim().slice(0, 60)
            : base.name,
        tagline:
          typeof obj.tagline === 'string' && obj.tagline.trim()
            ? obj.tagline.trim().slice(0, 160)
            : base.tagline,
        badge:
          typeof obj.badge === 'string'
            ? obj.badge.trim().slice(0, 40) || undefined
            : base.badge,
        priceUsd: obj.id === 'free' ? 0 : priceUsd,
        priceLabel:
          typeof obj.priceLabel === 'string'
            ? obj.priceLabel.trim().slice(0, 40)
            : base.priceLabel,
        billingLabel:
          typeof obj.billingLabel === 'string'
            ? obj.billingLabel.trim().slice(0, 40)
            : base.billingLabel,
        ctaText:
          typeof obj.ctaText === 'string'
            ? obj.ctaText.trim().slice(0, 50)
            : base.ctaText,
        platformFeePercent,
        chatEnabled: typeof obj.chatEnabled === 'boolean' ? obj.chatEnabled : base.chatEnabled,
        accentTone:
          obj.accentTone && VALID_ACCENT_TONES.has(obj.accentTone)
            ? obj.accentTone
            : base.accentTone,
        features,
        isPopular: typeof obj.isPopular === 'boolean' ? obj.isPopular : base.isPopular,
        isCustomQuote:
          typeof obj.isCustomQuote === 'boolean' ? obj.isCustomQuote : base.isCustomQuote,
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
      schemaVersion: CURRENT_PACKAGES_SCHEMA_VERSION,
      plans: DEFAULT_PACKAGE_PLANS.map((p) => ({ ...p, features: p.features.slice() })),
      orders: [],
      paymentInstructions: DEFAULT_PACKAGE_PAYMENT_INSTRUCTIONS,
      paymentMethods: DEFAULT_PACKAGE_PAYMENT_METHODS.map((m) => ({ ...m })),
    };
  }
  const obj = raw as Partial<PackagesState>;
  const isLegacyV1 = (obj.schemaVersion ?? 1) < CURRENT_PACKAGES_SCHEMA_VERSION;
  return {
    schemaVersion: CURRENT_PACKAGES_SCHEMA_VERSION,
    plans: normalizePackagePlans(obj.plans, isLegacyV1),
    orders: Array.isArray(obj.orders) ? (obj.orders as PackageOrderRecord[]).slice() : [],
    paymentInstructions:
      typeof obj.paymentInstructions === 'string' && obj.paymentInstructions.trim()
        ? obj.paymentInstructions.trim()
        : DEFAULT_PACKAGE_PAYMENT_INSTRUCTIONS,
    paymentMethods: normalizePackagePaymentMethods(obj.paymentMethods),
  };
}

function cleanStr(val: unknown, maxLen: number): string {
  return String(val ?? '')
    .replace(/[\r\n\t]+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

export function validatePackagePaymentDetails(
  method: PackagePaymentMethod,
  rawDetails: Record<string, unknown>,
): { details?: PackagePaymentDetails; error?: string } {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const out: PackagePaymentDetails = {};

  if (method === 'mpesa') {
    out.mpesaFullName = cleanStr(rawDetails.mpesaFullName, 120);
    out.mpesaPhone = cleanStr(rawDetails.mpesaPhone, 60);
    out.mpesaNetwork = cleanStr(rawDetails.mpesaNetwork, 80) || 'Mobile Money';
    if (!out.mpesaFullName || !out.mpesaPhone) {
      return { error: 'Please enter your Mobile Money sender name and phone number.' };
    }
    return { details: out };
  }

  if (method === 'wire_transfer') {
    out.bankAccountName = cleanStr(rawDetails.bankAccountName, 140);
    out.bankName = cleanStr(rawDetails.bankName, 140);
    out.bankAccountNumber = cleanStr(rawDetails.bankAccountNumber, 100);
    out.bankSwiftCode = cleanStr(rawDetails.bankSwiftCode, 60);
    out.bankCountry = cleanStr(rawDetails.bankCountry, 100);
    if (!out.bankAccountName || !out.bankName) {
      return { error: 'Please enter the sender account holder name and bank name.' };
    }
    return { details: out };
  }

  if (method === 'paypal') {
    out.paypalEmail = cleanStr(rawDetails.paypalEmail, 160);
    out.paypalAccountName = cleanStr(rawDetails.paypalAccountName, 120);
    if (!emailRegex.test(out.paypalEmail) || !out.paypalAccountName) {
      return { error: 'Please enter a valid PayPal email address and sender name.' };
    }
    return { details: out };
  }

  // 'other' — Card / Crypto / CashApp / WorldRemit / Any custom channel
  out.otherChannel = cleanStr(rawDetails.otherChannel, 100);
  out.otherSenderName = cleanStr(rawDetails.otherSenderName, 120);
  out.otherSenderContact = cleanStr(rawDetails.otherSenderContact, 160);
  if (!out.otherChannel || !out.otherSenderName) {
    return { error: 'Please specify the payment method used (e.g. Card, USDT, CashApp) and your name.' };
  }
  return { details: out };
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
    isPaidPackage: Boolean(
      matchedPlan && matchedPlan.id !== 'free' && (matchedPlan.priceUsd > 0 || matchedPlan.isCustomQuote),
    ),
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
