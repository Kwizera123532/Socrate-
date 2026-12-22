import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Crown,
  Gem,
  Landmark,
  Music2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import {
  PackagePaymentMethod,
  PackagePaymentMethodConfig,
  PackagePlanItem,
  PackageTierId,
  UserPackageSummary,
} from '../types/platform';
import { fetchJsonSafe } from '../lib/safeFetch';

interface Packages3DShowcaseProps {
  token: string;
  currentSummary?: UserPackageSummary | null;
  requireForActionLabel?: string;
  onUpdated?: (nextSummary?: UserPackageSummary | null) => void;
  onSelectCompleted?: (selectedTierId?: PackageTierId) => void;
  compact?: boolean;
}

const FALLBACK_PAYMENT_METHODS: PackagePaymentMethodConfig[] = [
  {
    id: 'mpesa',
    enabled: true,
    label: 'Mobile Money / M-Pesa',
    extraInfo: 'M-Pesa · Airtel Money · MTN MoMo · Mixx by Yas',
  },
  {
    id: 'wire_transfer',
    enabled: true,
    label: 'Bank / Wire Transfer',
    extraInfo: 'Local Bank · SWIFT · IBAN',
  },
  {
    id: 'paypal',
    enabled: true,
    label: 'PayPal',
    extraInfo: 'Instant USD transfer worldwide',
  },
  {
    id: 'other',
    enabled: true,
    label: 'Card / Crypto / Other',
    extraInfo: 'Card Link · USDT · CashApp · WorldRemit',
  },
];

function formatPriceDisplay(plan: PackagePlanItem): string {
  if (plan.priceLabel && plan.priceLabel.trim()) return plan.priceLabel.trim();
  if (plan.isCustomQuote && plan.priceUsd <= 0) return 'Custom Quote';
  if (plan.priceUsd <= 0) return '$0';
  return Number.isInteger(plan.priceUsd)
    ? `$${plan.priceUsd.toFixed(0)}`
    : `$${plan.priceUsd.toFixed(2)}`;
}

function getMethodIcon(id: PackagePaymentMethod) {
  switch (id) {
    case 'mpesa':
      return Smartphone;
    case 'wire_transfer':
      return Landmark;
    case 'paypal':
      return Wallet;
    default:
      return CreditCard;
  }
}

export function Packages3DShowcase({
  token,
  currentSummary,
  requireForActionLabel,
  onUpdated,
  onSelectCompleted,
}: Packages3DShowcaseProps) {
  const [plans, setPlans] = useState<PackagePlanItem[]>([]);
  const [instructions, setInstructions] = useState('');
  const [paymentMethods, setPaymentMethods] = useState<PackagePaymentMethodConfig[]>(
    FALLBACK_PAYMENT_METHODS,
  );
  const [serverSummary, setServerSummary] = useState<UserPackageSummary | null>(
    currentSummary ?? null,
  );
  const [loading, setLoading] = useState(true);
  const [activatingFree, setActivatingFree] = useState(false);
  const [checkoutPlan, setCheckoutPlan] = useState<PackagePlanItem | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [method, setMethod] = useState<PackagePaymentMethod>('mpesa');
  const [customAmountUsd, setCustomAmountUsd] = useState('');
  const [transactionRef, setTransactionRef] = useState('');
  const [payerNote, setPayerNote] = useState('');
  const [details, setDetails] = useState({
    mpesaFullName: '',
    mpesaPhone: '',
    mpesaNetwork: 'M-Pesa / Mobile Money',
    bankAccountName: '',
    bankName: '',
    bankAccountNumber: '',
    bankSwiftCode: '',
    bankCountry: '',
    paypalEmail: '',
    paypalAccountName: '',
    otherChannel: '',
    otherSenderName: '',
    otherSenderContact: '',
  });
  const [submittingOrder, setSubmittingOrder] = useState(false);

  const loadPackages = useCallback(async () => {
    setLoading(true);
    try {
      const { res, data } = await fetchJsonSafe<{
        plans?: PackagePlanItem[];
        paymentInstructions?: string;
        paymentMethods?: PackagePaymentMethodConfig[];
        myPackage?: UserPackageSummary | null;
      }>('/api/packages', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        if (Array.isArray(data.plans)) setPlans(data.plans);
        if (typeof data.paymentInstructions === 'string') {
          setInstructions(data.paymentInstructions);
        }
        if (Array.isArray(data.paymentMethods) && data.paymentMethods.length > 0) {
          setPaymentMethods(data.paymentMethods);
          const firstEnabled = data.paymentMethods.find((m) => m.enabled);
          if (firstEnabled) {
            setMethod((prev) =>
              data.paymentMethods!.some((m) => m.id === prev && m.enabled)
                ? prev
                : firstEnabled.id,
            );
          }
        }
        if (data.myPackage !== undefined) {
          setServerSummary(data.myPackage);
        }
      }
    } catch {
      // Silent transient read error
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadPackages();
  }, [loadPackages]);

  const effectiveSummary = serverSummary || currentSummary || null;
  const activePlans = plans.filter((p) => p.isActive);
  const enabledMethods = paymentMethods.filter((m) => m.enabled);
  const activeMethodsList =
    enabledMethods.length > 0 ? enabledMethods : FALLBACK_PAYMENT_METHODS;
  const selectedMethodConfig =
    activeMethodsList.find((m) => m.id === method) || activeMethodsList[0];

  const handleCopyValue = async (key: string, value: string) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Ignore clipboard failure in restricted iframes
    }
  };

  const openCheckout = (plan: PackagePlanItem) => {
    setStatusMsg(null);
    setCheckoutPlan(plan);
    setCustomAmountUsd(plan.priceUsd > 0 ? String(plan.priceUsd) : '');
    if (!activeMethodsList.some((m) => m.id === method)) {
      setMethod(activeMethodsList[0].id);
    }
  };

  const handleActivateFree = async () => {
    setStatusMsg(null);
    setActivatingFree(true);
    try {
      const { res, data } = await fetchJsonSafe<{
        ok?: boolean;
        packageSummary?: UserPackageSummary;
        message?: string;
        error?: string;
      }>('/api/account/package/select-free', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({}),
      });
      if (!res.ok) {
        throw new Error(data.error || 'Could not activate Free Plan.');
      }
      if (data.packageSummary) {
        setServerSummary(data.packageSummary);
      }
      setStatusMsg({
        type: 'ok',
        text:
          data.message ||
          'Free Plan activated! You can now join Sound Campaigns and submit TikTok videos (35% platform fee applies).',
      });
      onUpdated?.(data.packageSummary);
      onSelectCompleted?.('free');
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to select Free Plan.',
      });
    } finally {
      setActivatingFree(false);
    }
  };

  const handlePaidOrderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkoutPlan) return;
    setStatusMsg(null);

    const requiresCustomAmount = Boolean(
      checkoutPlan.isCustomQuote || checkoutPlan.priceUsd <= 0,
    );
    const parsedCustom = Number(customAmountUsd);
    if (requiresCustomAmount && (!Number.isFinite(parsedCustom) || parsedCustom <= 0)) {
      setStatusMsg({
        type: 'err',
        text: `Please enter your agreed USD amount for ${checkoutPlan.name}.`,
      });
      return;
    }

    const paymentDetails =
      method === 'mpesa'
        ? {
            mpesaFullName: details.mpesaFullName.trim(),
            mpesaPhone: details.mpesaPhone.trim(),
            mpesaNetwork: details.mpesaNetwork.trim() || 'Mobile Money',
          }
        : method === 'wire_transfer'
          ? {
              bankAccountName: details.bankAccountName.trim(),
              bankName: details.bankName.trim(),
              bankAccountNumber: details.bankAccountNumber.trim(),
              bankSwiftCode: details.bankSwiftCode.trim(),
              bankCountry: details.bankCountry.trim(),
            }
          : method === 'paypal'
            ? {
                paypalEmail: details.paypalEmail.trim(),
                paypalAccountName: details.paypalAccountName.trim(),
              }
            : {
                otherChannel: details.otherChannel.trim(),
                otherSenderName: details.otherSenderName.trim(),
                otherSenderContact: details.otherSenderContact.trim(),
              };

    setSubmittingOrder(true);
    try {
      const { res, data } = await fetchJsonSafe<{
        ok?: boolean;
        message?: string;
        error?: string;
      }>('/api/account/package/purchase', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          packageId: checkoutPlan.id,
          method,
          paymentDetails,
          customAmountUsd: requiresCustomAmount ? parsedCustom : undefined,
          transactionRef: transactionRef.trim(),
          payerNote: payerNote.trim(),
        }),
      });
      if (!res.ok) {
        throw new Error(data.error || 'Could not submit package payment.');
      }
      setStatusMsg({
        type: 'ok',
        text:
          data.message ||
          `Payment sent for ${checkoutPlan.name}! Admin will verify quickly and activate your membership.`,
      });
      setCheckoutPlan(null);
      setTransactionRef('');
      setPayerNote('');
      await loadPackages();
      onUpdated?.();
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to send package payment.',
      });
    } finally {
      setSubmittingOrder(false);
    }
  };

  const getToneStyles = (plan: PackagePlanItem) => {
    switch (plan.accentTone) {
      case 'cyan':
        return {
          plinth: 'vybz-3d-plinth-cyan',
          surface:
            'border-[#25F4EE]/45 bg-gradient-to-b from-[#0E1E24] via-[#0B1218] to-[#080B10] text-white',
          accentText: 'text-[#25F4EE]',
          cta: 'bg-[#25F4EE] text-black hover:bg-[#52F7F2]',
          icon: Zap,
        };
      case 'crimson':
        return {
          plinth: 'vybz-3d-plinth-crimson',
          surface:
            'border-[#FE2C55]/55 bg-gradient-to-b from-[#230E16] via-[#130B10] to-[#09080C] text-white',
          accentText: 'text-[#FE2C55]',
          cta: 'bg-[#FE2C55] text-white hover:bg-[#ff4066]',
          icon: Sparkles,
        };
      case 'gold':
        return {
          plinth: 'vybz-3d-plinth-gold',
          surface:
            'border-amber-400/50 bg-gradient-to-b from-[#221909] via-[#13100A] to-[#090807] text-white',
          accentText: 'text-amber-300',
          cta: 'bg-amber-400 text-black hover:bg-amber-300',
          icon: Crown,
        };
      case 'violet':
        return {
          plinth: 'vybz-3d-plinth-violet',
          surface:
            'border-purple-400/55 bg-gradient-to-b from-[#1E1030] via-[#120B1C] to-[#09070F] text-white',
          accentText: 'text-purple-300',
          cta: 'bg-gradient-to-r from-purple-400 to-fuchsia-400 text-black hover:opacity-95',
          icon: Gem,
        };
      default:
        return {
          plinth: 'vybz-3d-plinth-slate',
          surface:
            'border-white/15 bg-gradient-to-b from-[#161922] via-[#10131B] to-[#0A0C11] text-white',
          accentText: 'text-white/80',
          cta: 'bg-white text-black hover:bg-white/90',
          icon: ShieldCheck,
        };
    }
  };

  const checkoutNeedsCustomAmount = Boolean(
    checkoutPlan && (checkoutPlan.isCustomQuote || checkoutPlan.priceUsd <= 0),
  );
  const checkoutDisplayAmount = checkoutPlan
    ? checkoutNeedsCustomAmount
      ? Number(customAmountUsd) > 0
        ? `$${Number(customAmountUsd).toFixed(2)} USD`
        : 'Enter amount'
      : `${formatPriceDisplay(checkoutPlan)} USD`
    : '';

  return (
    <div className="space-y-6">
      {requireForActionLabel && (
        <div className="rounded-2xl border border-[#25F4EE]/45 bg-[#25F4EE]/10 px-5 py-4 text-xs sm:text-sm">
          <p className="font-display font-extrabold text-[#0F1115] dark:text-[#25F4EE]">
            Choose a Package to {requireForActionLabel}
          </p>
          <p className="mt-1 text-black/75 dark:text-white/80 leading-relaxed">
            Pick the <strong>Free Plan ($0 · 35% fee)</strong> to start immediately, or select any{' '}
            <strong>Paid / Custom Membership</strong> to open instant payment checkout and keep{' '}
            <strong>100% of every payout</strong>.
          </p>
        </div>
      )}

      {/* Current Active Plan Status Strip */}
      {effectiveSummary && (
        <div className="rounded-2xl border border-black/10 dark:border-white/15 bg-[#F7F7F8] dark:bg-[#0D1017] p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-[11px] font-mono uppercase tracking-wider text-black/55 dark:text-white/55">
              Your Active Membership &amp; Split
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-display text-lg sm:text-xl font-extrabold text-[#0F1115] dark:text-white">
                {effectiveSummary.packageName}
              </span>
              <span
                className={`rounded-md px-2.5 py-0.5 font-mono text-xs font-bold tabular-nums ${
                  effectiveSummary.platformFeePercent === 0
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/35'
                    : 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-400/35'
                }`}
              >
                {effectiveSummary.creatorSharePercent}% Creator / {effectiveSummary.platformFeePercent}% Fee
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-0.5 text-xs font-bold ${
                  effectiveSummary.platformFeePercent === 0
                    ? 'bg-[#25F4EE]/15 text-cyan-800 dark:text-[#25F4EE] border border-[#25F4EE]/40'
                    : 'bg-white/10 text-black/70 dark:text-white/75 border border-black/10 dark:border-white/15'
                }`}
              >
                {effectiveSummary.platformFeePercent === 0 ? (
                  <>
                    <Sparkles className="w-3 h-3" aria-hidden="true" />
                    <span>Priority Review &amp; 100% Payouts</span>
                  </>
                ) : (
                  <>
                    <Music2 className="w-3 h-3" aria-hidden="true" />
                    <span>Standard Sound Access</span>
                  </>
                )}
              </span>
            </div>
          </div>

          {effectiveSummary.pendingOrder && (
            <div className="rounded-xl border border-amber-400/45 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-900 dark:text-amber-200 flex items-center gap-2 shrink-0">
              <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-bold">
                  Pending Verification: {effectiveSummary.pendingOrder.packageName} ($
                  {effectiveSummary.pendingOrder.amountUsd.toFixed(2)})
                </p>
                <p className="font-mono text-[11px] opacity-80">
                  Ref: {effectiveSummary.pendingOrder.referenceId}
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {statusMsg && (
        <div
          role="status"
          className={`rounded-xl px-4 py-3 text-xs border ${
            statusMsg.type === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-800 dark:text-emerald-300'
              : 'bg-[#FE2C55]/10 border-[#FE2C55]/40 text-[#FE2C55]'
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      {/* 5-Tier 3D Package Cards Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
          {[1, 2, 3, 4, 5].map((idx) => (
            <div
              key={idx}
              className="h-80 rounded-3xl border border-black/10 dark:border-white/10 bg-[#12151E]/60 animate-pulse"
            />
          ))}
        </div>
      ) : (
        <div className="vybz-3d-stage grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4 pt-2 pb-4">
          {activePlans.map((plan) => {
            const tone = getToneStyles(plan);
            const Icon = tone.icon;
            const isCurrent = effectiveSummary?.packageId === plan.id;
            const isPendingThis = effectiveSummary?.pendingOrder?.packageId === plan.id;
            const keepPercent = Number(Math.max(0, 100 - plan.platformFeePercent).toFixed(0));
            const priceText = formatPriceDisplay(plan);
            const defaultCta =
              plan.id === 'free'
                ? `Start Free (${plan.platformFeePercent}% Fee)`
                : plan.isCustomQuote && plan.priceUsd <= 0
                  ? 'Choose Custom Plan'
                  : `Pay ${priceText} & Activate`;

            return (
              <div
                key={plan.id}
                data-popular={plan.isPopular ? 'true' : 'false'}
                className={`vybz-3d-card ${tone.plinth} ${tone.surface} rounded-3xl border p-5 flex flex-col justify-between gap-4`}
              >
                <div className="space-y-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-8 h-8 rounded-xl border border-white/15 bg-white/5 flex items-center justify-center shrink-0 ${tone.accentText}`}
                      >
                        <Icon className="w-4 h-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className={`text-[10px] font-bold uppercase tracking-wider truncate ${tone.accentText}`}>
                          {plan.badge || (plan.id === 'free' ? 'Free Plan' : 'Membership')}
                        </p>
                        <h3 className="font-display text-base font-extrabold text-white leading-tight">
                          {plan.name}
                        </h3>
                      </div>
                    </div>

                    {isCurrent && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/20 border border-emerald-400/45 px-1.5 py-0.5 text-[10px] font-extrabold text-emerald-300 shrink-0">
                        <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                        <span>Active</span>
                      </span>
                    )}
                  </div>

                  {/* Price & Revenue Split Highlight */}
                  <div className="rounded-2xl border border-white/10 bg-black/40 p-3 space-y-1.5">
                    <div className="flex flex-wrap items-baseline justify-between gap-1.5">
                      <p className="font-mono text-2xl font-extrabold text-white tabular-nums leading-none">
                        {priceText}
                      </p>
                      <span
                        className={`font-mono text-[11px] font-extrabold tabular-nums ${
                          plan.platformFeePercent === 0 ? 'text-emerald-400' : 'text-amber-300'
                        }`}
                      >
                        {keepPercent}% Payout
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-1 pt-1.5 border-t border-white/10 text-[10px]">
                      <span className="text-white/65 truncate">
                        {plan.billingLabel || (plan.id === 'free' ? 'forever free' : 'USD')}
                      </span>
                      <span className="font-mono font-bold text-white/80 tabular-nums shrink-0">
                        {plan.platformFeePercent === 0 ? '0% Fee' : `-${plan.platformFeePercent}% Fee`}
                      </span>
                    </div>
                  </div>

                  <p className="text-[11px] text-white/75 leading-relaxed">{plan.tagline}</p>

                  <ul className="space-y-1.5 text-[11px] text-white/85">
                    {plan.features.map((feat, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <Check
                          className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${tone.accentText}`}
                          aria-hidden="true"
                        />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-1">
                  {plan.id === 'free' ? (
                    <button
                      type="button"
                      disabled={activatingFree || isCurrent}
                      onClick={handleActivateFree}
                      className={`w-full rounded-xl px-3.5 py-2.5 text-xs font-extrabold transition-all disabled:opacity-55 ${
                        isCurrent
                          ? 'border border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                          : tone.cta
                      }`}
                    >
                      {isCurrent
                        ? 'Current Plan (Free)'
                        : activatingFree
                          ? 'Activating...'
                          : plan.ctaText || defaultCta}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={isCurrent || isPendingThis}
                      onClick={() => openCheckout(plan)}
                      className={`w-full rounded-xl px-3.5 py-2.5 text-xs font-extrabold transition-all disabled:opacity-55 ${
                        isCurrent
                          ? 'border border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                          : isPendingThis
                            ? 'border border-amber-400/45 bg-amber-500/15 text-amber-200'
                            : tone.cta
                      }`}
                    >
                      {isCurrent
                        ? `Current Plan (${keepPercent}%)`
                        : isPendingThis
                          ? 'Pending Verification...'
                          : plan.ctaText || defaultCta}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Fast Multi-Method Package Payment Checkout Modal */}
      {checkoutPlan && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[60] bg-black/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
        >
          <div className="w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-3xl border border-white/15 bg-[#0B0C10] text-white p-5 sm:p-6 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-xs font-bold text-[#25F4EE]">
                  Instant Payment Checkout · Choose Any Payment Method
                </span>
                <h3 className="mt-1 font-display text-xl sm:text-2xl font-extrabold">
                  {checkoutPlan.name}
                </h3>
                <p className="text-xs text-white/65 mt-0.5 leading-relaxed">
                  Select how you want to pay below, send the exact amount, and submit your receipt
                  reference. Admin activates your membership immediately after confirming.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCheckoutPlan(null)}
                aria-label="Close package checkout"
                className="rounded-lg border border-white/15 p-1.5 text-white/70 hover:text-white shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Price Summary Banner */}
            <div className="rounded-2xl border border-[#25F4EE]/35 bg-[#25F4EE]/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-[11px] text-white/70">Total Due</p>
                <p className="font-mono text-2xl font-extrabold tabular-nums text-[#25F4EE]">
                  {checkoutDisplayAmount}
                </p>
              </div>
              <div className="sm:text-right text-xs">
                <p className="font-bold text-emerald-300">
                  {100 - checkoutPlan.platformFeePercent}% Creator Payouts
                </p>
                <p className="text-white/70">
                  {checkoutPlan.platformFeePercent === 0
                    ? '0% platform fee deducted'
                    : `${checkoutPlan.platformFeePercent}% platform fee`}
                </p>
              </div>
            </div>

            <form onSubmit={handlePaidOrderSubmit} className="space-y-4 text-xs">
              {/* Custom Quote Amount Field (for Custom Plan Premium) */}
              {checkoutNeedsCustomAmount && (
                <div className="rounded-2xl border border-purple-400/40 bg-purple-500/10 p-3.5 space-y-1.5">
                  <label className="block font-bold text-purple-200">
                    Your Custom Plan Budget / Agreed Amount (USD) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    required
                    placeholder="e.g. 250.00"
                    value={customAmountUsd}
                    onChange={(e) => setCustomAmountUsd(e.target.value)}
                    className="w-full rounded-xl border border-purple-300/40 bg-black px-3.5 py-2.5 font-mono text-sm font-bold text-white"
                  />
                </div>
              )}

              {/* Step 1: Choose Payment Method */}
              <div className="space-y-2">
                <p className="font-bold text-white/90">1. Choose Payment Method</p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {activeMethodsList.map((m) => {
                    const MethodIcon = getMethodIcon(m.id);
                    const isSelected = method === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setMethod(m.id)}
                        className={`flex flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2.5 text-[11px] font-bold transition-colors text-center ${
                          isSelected
                            ? 'bg-[#25F4EE] text-black border-[#25F4EE]'
                            : 'bg-[#12141A] text-white/80 border-white/15 hover:border-white/35'
                        }`}
                      >
                        <MethodIcon className="w-4 h-4" aria-hidden="true" />
                        <span className="leading-tight">{m.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Selected Payment Account Instructions (Copy-Ready) */}
              <div className="rounded-2xl border border-white/15 bg-[#12141A] p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-[#25F4EE] flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                      <span>{selectedMethodConfig.label} Details</span>
                    </p>
                    {selectedMethodConfig.extraInfo && (
                      <p className="text-[11px] text-white/55 mt-0.5">
                        {selectedMethodConfig.extraInfo}
                      </p>
                    )}
                  </div>
                </div>

                {(selectedMethodConfig.accountTitle || selectedMethodConfig.accountValue) && (
                  <div className="rounded-xl border border-white/10 bg-black px-3 py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      {selectedMethodConfig.accountTitle && (
                        <p className="text-[10px] text-white/55 uppercase tracking-wider">
                          {selectedMethodConfig.accountTitle}
                        </p>
                      )}
                      {selectedMethodConfig.accountValue && (
                        <p className="font-mono text-sm font-bold text-white truncate">
                          {selectedMethodConfig.accountValue}
                        </p>
                      )}
                    </div>
                    {selectedMethodConfig.accountValue && (
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyValue(
                            selectedMethodConfig.id,
                            selectedMethodConfig.accountValue!,
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-white/10 shrink-0"
                      >
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{copiedKey === selectedMethodConfig.id ? 'Copied' : 'Copy'}</span>
                      </button>
                    )}
                  </div>
                )}

                <p className="text-[11px] text-white/75 leading-relaxed whitespace-pre-line">
                  {selectedMethodConfig.instructions || instructions}
                </p>
              </div>

              {/* Step 2: Sender Info & Receipt */}
              <div className="space-y-2.5">
                <p className="font-bold text-white/90">2. Confirm Your Payment Details</p>

                {method === 'mpesa' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      required
                      placeholder="Sender Registered Name *"
                      value={details.mpesaFullName}
                      onChange={(e) => setDetails({ ...details, mpesaFullName: e.target.value })}
                      className="w-full rounded-xl border border-white/15 bg-[#12141A] px-3 py-2.5 text-white"
                    />
                    <input
                      type="tel"
                      required
                      placeholder="Sender Phone Number *"
                      value={details.mpesaPhone}
                      onChange={(e) => setDetails({ ...details, mpesaPhone: e.target.value })}
                      className="w-full rounded-xl border border-white/15 bg-[#12141A] px-3 py-2.5 text-white"
                    />
                    <input
                      type="text"
                      placeholder="Network (M-Pesa, Airtel, MTN, Mixx...)"
                      value={details.mpesaNetwork}
                      onChange={(e) => setDetails({ ...details, mpesaNetwork: e.target.value })}
                      className="sm:col-span-2 w-full rounded-xl border border-white/15 bg-[#12141A] px-3 py-2.5 text-white"
                    />
                  </div>
                )}

                {method === 'wire_transfer' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      required
                      placeholder="Account Holder Name *"
                      value={details.bankAccountName}
                      onChange={(e) => setDetails({ ...details, bankAccountName: e.target.value })}
                      className="w-full rounded-xl border border-white/15 bg-[#12141A] px-3 py-2.5 text-white"
                    />
                    <input
                      type="text"
                      required
                      placeholder="Bank Name *"
                      value={details.bankName}
                      onChange={(e) => setDetails({ ...details, bankName: e.target.value })}
                      className="w-full rounded-xl border border-white/15 bg-[#12141A] px-3 py-2.5 text-white"
                    />
                    <input
                      type="text"
                      placeholder="Account / IBAN (optional)"
                      value={details.bankAccountNumber}
                      onChange={(e) =>
                        setDetails({ ...details, bankAccountNumber: e.target.value })
                      }
                      className="w-full rounded-xl border border-white/15 bg-[#12141A] px-3 py-2.5 font-mono text-white"
                    />
                    <input
                      type="text"
                      placeholder="SWIFT / Country (optional)"
                      value={details.bankCountry}
                      onChange={(e) => setDetails({ ...details, bankCountry: e.target.value })}
                      className="w-full rounded-xl border border-white/15 bg-[#12141A] px-3 py-2.5 text-white"
                    />
                  </div>
                )}

                {method === 'paypal' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="email"
                      required
                      placeholder="Sender PayPal Email *"
                      value={details.paypalEmail}
                      onChange={(e) => setDetails({ ...details, paypalEmail: e.target.value })}
                      className="w-full rounded-xl border border-white/15 bg-[#12141A] px-3 py-2.5 text-white"
                    />
                    <input
                      type="text"
                      required
                      placeholder="PayPal Account Name *"
                      value={details.paypalAccountName}
                      onChange={(e) =>
                        setDetails({ ...details, paypalAccountName: e.target.value })
                      }
                      className="w-full rounded-xl border border-white/15 bg-[#12141A] px-3 py-2.5 text-white"
                    />
                  </div>
                )}

                {method === 'other' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      required
                      placeholder="Payment Channel (Card, USDT, CashApp...) *"
                      value={details.otherChannel}
                      onChange={(e) => setDetails({ ...details, otherChannel: e.target.value })}
                      className="sm:col-span-2 w-full rounded-xl border border-white/15 bg-[#12141A] px-3 py-2.5 text-white"
                    />
                    <input
                      type="text"
                      required
                      placeholder="Your Full Name *"
                      value={details.otherSenderName}
                      onChange={(e) =>
                        setDetails({ ...details, otherSenderName: e.target.value })
                      }
                      className="w-full rounded-xl border border-white/15 bg-[#12141A] px-3 py-2.5 text-white"
                    />
                    <input
                      type="text"
                      placeholder="Phone / Email / Wallet (optional)"
                      value={details.otherSenderContact}
                      onChange={(e) =>
                        setDetails({ ...details, otherSenderContact: e.target.value })
                      }
                      className="w-full rounded-xl border border-white/15 bg-[#12141A] px-3 py-2.5 text-white"
                    />
                  </div>
                )}

                <input
                  type="text"
                  required
                  placeholder="Transaction Code / Receipt Reference ID *"
                  value={transactionRef}
                  onChange={(e) => setTransactionRef(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-[#12141A] px-3.5 py-2.5 font-mono text-white"
                />
                <input
                  type="text"
                  placeholder="Optional note or WhatsApp for fast confirmation"
                  value={payerNote}
                  onChange={(e) => setPayerNote(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-[#12141A] px-3.5 py-2.5 text-white"
                />
              </div>

              <button
                type="submit"
                disabled={submittingOrder}
                className="w-full rounded-xl bg-[#FE2C55] px-5 py-3 text-xs sm:text-sm font-extrabold text-white hover:bg-[#ff4066] disabled:opacity-50 transition-colors"
              >
                {submittingOrder
                  ? 'Sending Payment Confirmation...'
                  : `Confirm Payment (${checkoutDisplayAmount})`}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

interface Packages3DModalProps {
  token: string;
  currentSummary?: UserPackageSummary | null;
  requireForActionLabel: string;
  onClose: () => void;
  onUpdated?: (nextSummary?: UserPackageSummary | null) => void;
  onSelectCompleted?: (selectedTierId?: PackageTierId) => void;
}

export function Packages3DModal({
  token,
  currentSummary,
  requireForActionLabel,
  onClose,
  onUpdated,
  onSelectCompleted,
}: Packages3DModalProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
    >
      <div className="w-full max-w-7xl max-h-[92vh] overflow-y-auto rounded-3xl border border-black/10 dark:border-white/15 bg-white dark:bg-[#080A0F] text-[#0F1115] dark:text-white p-5 sm:p-7 space-y-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-[#FE2C55] dark:text-[#25F4EE]">
              VYBZ Membership Plans · 5 Flexible Tiers
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold mt-0.5">
              Choose Your Package &amp; Pay Instantly
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close packages selector"
            className="rounded-lg border border-black/15 dark:border-white/15 p-2 text-black/65 dark:text-white/70 hover:text-black dark:hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <Packages3DShowcase
          token={token}
          currentSummary={currentSummary}
          requireForActionLabel={requireForActionLabel}
          onUpdated={onUpdated}
          onSelectCompleted={(tierId) => {
            onSelectCompleted?.(tierId);
            if (tierId === 'free') {
              onClose();
            }
          }}
        />
      </div>
    </div>
  );
}
