import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Crown,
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
  PackagePlanItem,
  PackageTierId,
  UserPackageSummary,
  WithdrawalMethod,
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

export function Packages3DShowcase({
  token,
  currentSummary,
  requireForActionLabel,
  onUpdated,
  onSelectCompleted,
  compact = false,
}: Packages3DShowcaseProps) {
  const [plans, setPlans] = useState<PackagePlanItem[]>([]);
  const [instructions, setInstructions] = useState('');
  const [serverSummary, setServerSummary] = useState<UserPackageSummary | null>(
    currentSummary ?? null,
  );
  const [loading, setLoading] = useState(true);
  const [activatingFree, setActivatingFree] = useState(false);
  const [checkoutPlan, setCheckoutPlan] = useState<PackagePlanItem | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [method, setMethod] = useState<WithdrawalMethod>('mpesa');
  const [transactionRef, setTransactionRef] = useState('');
  const [payerNote, setPayerNote] = useState('');
  const [details, setDetails] = useState({
    mpesaFullName: '',
    mpesaPhone: '',
    mpesaNetwork: 'Safaricom M-Pesa (Kenya)',
    bankAccountName: '',
    bankName: '',
    bankAccountNumber: '',
    bankSwiftCode: '',
    bankCountry: '',
    paypalEmail: '',
    paypalAccountName: '',
  });
  const [submittingOrder, setSubmittingOrder] = useState(false);

  const loadPackages = useCallback(async () => {
    setLoading(true);
    try {
      const { res, data } = await fetchJsonSafe<{
        plans?: PackagePlanItem[];
        paymentInstructions?: string;
        myPackage?: UserPackageSummary | null;
      }>('/api/packages', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        if (Array.isArray(data.plans)) setPlans(data.plans);
        if (typeof data.paymentInstructions === 'string') {
          setInstructions(data.paymentInstructions);
        }
        if (data.myPackage !== undefined) {
          setServerSummary(data.myPackage);
        }
      }
    } catch {
      // Transient read error handled silently
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadPackages();
  }, [loadPackages]);

  const effectiveSummary = serverSummary || currentSummary || null;
  const activePlans = plans.filter((p) => p.isActive);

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
        throw new Error(data.error || 'Could not activate Free package.');
      }
      if (data.packageSummary) {
        setServerSummary(data.packageSummary);
      }
      setStatusMsg({
        type: 'ok',
        text:
          data.message ||
          'Free tier selected. You can now join Sound Campaigns and submit TikTok videos (35% platform fee applies).',
      });
      onUpdated?.(data.packageSummary);
      onSelectCompleted?.('free');
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to select Free tier.',
      });
    } finally {
      setActivatingFree(false);
    }
  };

  const handlePaidOrderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkoutPlan) return;
    setStatusMsg(null);

    const paymentDetails =
      method === 'mpesa'
        ? {
            mpesaFullName: details.mpesaFullName.trim(),
            mpesaPhone: details.mpesaPhone.trim(),
            mpesaNetwork: details.mpesaNetwork.trim(),
          }
        : method === 'wire_transfer'
          ? {
              bankAccountName: details.bankAccountName.trim(),
              bankName: details.bankName.trim(),
              bankAccountNumber: details.bankAccountNumber.trim(),
              bankSwiftCode: details.bankSwiftCode.trim(),
              bankCountry: details.bankCountry.trim(),
            }
          : {
              paypalEmail: details.paypalEmail.trim(),
              paypalAccountName: details.paypalAccountName.trim(),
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
          transactionRef: transactionRef.trim(),
          payerNote: payerNote.trim(),
        }),
      });
      if (!res.ok) {
        throw new Error(data.error || 'Could not submit package upgrade payment.');
      }
      setStatusMsg({
        type: 'ok',
        text:
          data.message ||
          `Upgrade payment submitted for ${checkoutPlan.name}. Once Admin confirms, 100% payouts & priority quality review unlock immediately!`,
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

  return (
    <div className="space-y-6">
      {requireForActionLabel && (
        <div className="rounded-2xl border border-[#25F4EE]/45 bg-[#25F4EE]/10 px-5 py-4 text-xs sm:text-sm">
          <p className="font-display font-extrabold text-[#0F1115] dark:text-[#25F4EE]">
            Choose a Package to {requireForActionLabel}
          </p>
          <p className="mt-1 text-black/75 dark:text-white/80 leading-relaxed">
            Pick the <strong>Free Package ($0)</strong> to join Sound Campaigns and submit TikTok
            videos right away (35% platform fee applies), or choose any{' '}
            <strong>Paid Package</strong> to keep <strong>100% of every payout</strong> and unlock{' '}
            <strong>priority Admin quality review &amp; Blue Tick eligibility</strong>.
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
                    <span>Priority Review &amp; Sound Campaigns</span>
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
                  Upgrade Pending Admin: {effectiveSummary.pendingOrder.packageName} ($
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

      {/* 4 3D Package Cards Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
          {[1, 2, 3, 4].map((idx) => (
            <div
              key={idx}
              className="h-80 rounded-3xl border border-black/10 dark:border-white/10 bg-[#12151E]/60 animate-pulse"
            />
          ))}
        </div>
      ) : (
        <div
          className={`vybz-3d-stage grid grid-cols-1 md:grid-cols-2 ${
            compact ? 'xl:grid-cols-4' : 'xl:grid-cols-4'
          } gap-5 pt-2 pb-4`}
        >
          {activePlans.map((plan) => {
            const tone = getToneStyles(plan);
            const Icon = tone.icon;
            const isCurrent = effectiveSummary?.packageId === plan.id;
            const isPendingThis = effectiveSummary?.pendingOrder?.packageId === plan.id;
            const keepPercent = Number(Math.max(0, 100 - plan.platformFeePercent).toFixed(0));

            return (
              <div
                key={plan.id}
                data-popular={plan.isPopular ? 'true' : 'false'}
                className={`vybz-3d-card ${tone.plinth} ${tone.surface} rounded-3xl border p-5 sm:p-6 flex flex-col justify-between gap-5`}
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-9 h-9 rounded-xl border border-white/15 bg-white/5 flex items-center justify-center ${tone.accentText}`}
                      >
                        <Icon className="w-4 h-4" aria-hidden="true" />
                      </span>
                      <div>
                        <p className={`text-[11px] font-bold uppercase tracking-wider ${tone.accentText}`}>
                          {plan.badge || (plan.priceUsd === 0 ? 'Free Tier' : 'Paid Access')}
                        </p>
                        <h3 className="font-display text-lg font-extrabold text-white leading-tight">
                          {plan.name}
                        </h3>
                      </div>
                    </div>

                    {isCurrent && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/20 border border-emerald-400/45 px-2 py-0.5 text-[10px] font-extrabold text-emerald-300 shrink-0">
                        <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                        <span>Active</span>
                      </span>
                    )}
                  </div>

                  {/* Price & Revenue Split Highlight */}
                  <div className="rounded-2xl border border-white/10 bg-black/40 p-3.5 space-y-2">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="font-mono text-3xl font-extrabold text-white tabular-nums">
                        ${plan.priceUsd.toFixed(0)}
                        <span className="text-xs font-sans font-normal text-white/55 ml-1">
                          {plan.priceUsd === 0 ? 'free' : 'USD'}
                        </span>
                      </p>
                      <span
                        className={`font-mono text-xs font-extrabold tabular-nums ${
                          plan.platformFeePercent === 0 ? 'text-emerald-400' : 'text-amber-300'
                        }`}
                      >
                        {keepPercent}% Payout
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-1 border-t border-white/10 text-[11px]">
                      <div className="flex items-center gap-1 text-white/80 font-mono tabular-nums">
                        <span>{plan.platformFeePercent === 0 ? '0% Fee' : `-${plan.platformFeePercent}% Fee`}</span>
                      </div>
                      <div
                        className={`flex items-center justify-end gap-1 font-bold ${
                          plan.platformFeePercent === 0 ? 'text-[#25F4EE]' : 'text-white/70'
                        }`}
                      >
                        {plan.platformFeePercent === 0 ? (
                          <>
                            <Sparkles className="w-3 h-3" aria-hidden="true" />
                            <span>Priority Review</span>
                          </>
                        ) : (
                          <>
                            <Music2 className="w-3 h-3" aria-hidden="true" />
                            <span>Sound Campaigns</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-white/75 leading-relaxed">{plan.tagline}</p>

                  <ul className="space-y-2 text-xs text-white/85">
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

                <div className="pt-2">
                  {plan.id === 'free' ? (
                    <button
                      type="button"
                      disabled={activatingFree || isCurrent}
                      onClick={handleActivateFree}
                      className={`w-full rounded-xl px-4 py-2.5 text-xs font-extrabold transition-all disabled:opacity-55 ${
                        isCurrent
                          ? 'border border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                          : tone.cta
                      }`}
                    >
                      {isCurrent
                        ? 'Current Package (Free)'
                        : activatingFree
                          ? 'Activating...'
                          : `Choose Free (${plan.platformFeePercent}% Fee)`}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={isCurrent || isPendingThis}
                      onClick={() => setCheckoutPlan(plan)}
                      className={`w-full rounded-xl px-4 py-2.5 text-xs font-extrabold transition-all disabled:opacity-55 ${
                        isCurrent
                          ? 'border border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                          : isPendingThis
                            ? 'border border-amber-400/45 bg-amber-500/15 text-amber-200'
                            : tone.cta
                      }`}
                    >
                      {isCurrent
                        ? `Current Plan (100% Payouts)`
                        : isPendingThis
                          ? 'Pending Admin Approval...'
                          : `Activate ${plan.name} ($${plan.priceUsd.toFixed(0)})`}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Paid Package Escrow Checkout Modal */}
      {checkoutPlan && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl border border-white/15 bg-[#0B0C10] text-white p-6 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-xs font-bold text-[#25F4EE]">
                  VYBZ Package Checkout · 100% Payouts + Priority Review
                </span>
                <h3 className="mt-1 font-display text-xl font-extrabold">
                  Activate {checkoutPlan.name} (${checkoutPlan.priceUsd.toFixed(2)})
                </h3>
                <p className="text-xs text-white/65 mt-0.5">
                  Send your package payment via Admin Escrow. Once Admin confirms, 0% fee deduction,
                  priority video quality review, and Blue Tick eligibility activate immediately.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCheckoutPlan(null)}
                aria-label="Close package checkout"
                className="rounded-lg border border-white/15 p-1.5 text-white/70 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl border border-[#25F4EE]/35 bg-[#25F4EE]/10 p-4 flex items-center justify-between gap-4">
              <div>
                <p className="text-[11px] text-white/70">Total Package Price</p>
                <p className="font-mono text-2xl font-extrabold tabular-nums text-[#25F4EE]">
                  ${checkoutPlan.priceUsd.toFixed(2)} USD
                </p>
              </div>
              <div className="text-right text-xs">
                <p className="font-bold text-emerald-300">
                  {100 - checkoutPlan.platformFeePercent}% Creator Payouts
                </p>
                <p className="text-white/70">Priority Review Included</p>
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#12141A] p-4 space-y-1.5">
              <p className="text-xs font-bold text-[#25F4EE] flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                <span>Official Admin Escrow Instructions</span>
              </p>
              <p className="text-xs text-white/75 leading-relaxed whitespace-pre-line">
                {instructions}
              </p>
            </div>

            <form onSubmit={handlePaidOrderSubmit} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    ['mpesa', 'M-Pesa', Smartphone],
                    ['wire_transfer', 'Wire', Landmark],
                    ['paypal', 'PayPal', Wallet],
                  ] as const
                ).map(([key, label, MethodIcon]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setMethod(key)}
                    className={`flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2 font-bold transition-colors ${
                      method === key
                        ? 'bg-[#25F4EE] text-black border-[#25F4EE]'
                        : 'bg-[#12141A] text-white/80 border-white/15'
                    }`}
                  >
                    <MethodIcon className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>

              {method === 'mpesa' && (
                <div className="space-y-2.5">
                  <input
                    type="text"
                    required
                    placeholder="Sender Registered M-Pesa Name *"
                    value={details.mpesaFullName}
                    onChange={(e) => setDetails({ ...details, mpesaFullName: e.target.value })}
                    className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-white"
                  />
                  <input
                    type="tel"
                    required
                    placeholder="Sender M-Pesa Number *"
                    value={details.mpesaPhone}
                    onChange={(e) => setDetails({ ...details, mpesaPhone: e.target.value })}
                    className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-white"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Mobile Network *"
                    value={details.mpesaNetwork}
                    onChange={(e) => setDetails({ ...details, mpesaNetwork: e.target.value })}
                    className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-white"
                  />
                </div>
              )}

              {method === 'wire_transfer' && (
                <div className="space-y-2.5">
                  <input
                    type="text"
                    required
                    placeholder="Account Holder Name *"
                    value={details.bankAccountName}
                    onChange={(e) => setDetails({ ...details, bankAccountName: e.target.value })}
                    className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-white"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Bank Name *"
                    value={details.bankName}
                    onChange={(e) => setDetails({ ...details, bankName: e.target.value })}
                    className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-white"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      required
                      placeholder="Account / IBAN *"
                      value={details.bankAccountNumber}
                      onChange={(e) =>
                        setDetails({ ...details, bankAccountNumber: e.target.value })
                      }
                      className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 font-mono text-white"
                    />
                    <input
                      type="text"
                      required
                      placeholder="SWIFT / BIC *"
                      value={details.bankSwiftCode}
                      onChange={(e) => setDetails({ ...details, bankSwiftCode: e.target.value })}
                      className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 font-mono text-white"
                    />
                  </div>
                  <input
                    type="text"
                    required
                    placeholder="Bank Country *"
                    value={details.bankCountry}
                    onChange={(e) => setDetails({ ...details, bankCountry: e.target.value })}
                    className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-white"
                  />
                </div>
              )}

              {method === 'paypal' && (
                <div className="space-y-2.5">
                  <input
                    type="email"
                    required
                    placeholder="Sender PayPal Email *"
                    value={details.paypalEmail}
                    onChange={(e) => setDetails({ ...details, paypalEmail: e.target.value })}
                    className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-white"
                  />
                  <input
                    type="text"
                    required
                    placeholder="PayPal Account Name *"
                    value={details.paypalAccountName}
                    onChange={(e) => setDetails({ ...details, paypalAccountName: e.target.value })}
                    className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-white"
                  />
                </div>
              )}

              <input
                type="text"
                required
                placeholder="Transaction Code / Reference ID *"
                value={transactionRef}
                onChange={(e) => setTransactionRef(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 font-mono text-white"
              />
              <input
                type="text"
                placeholder="Optional note for Admin"
                value={payerNote}
                onChange={(e) => setPayerNote(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-white"
              />

              <button
                type="submit"
                disabled={submittingOrder}
                className="w-full rounded-xl bg-[#FE2C55] px-5 py-3 text-xs sm:text-sm font-extrabold text-white hover:bg-[#ff4066] disabled:opacity-50 transition-colors"
              >
                {submittingOrder
                  ? 'Sending Payment Proof...'
                  : `Submit $${checkoutPlan.priceUsd.toFixed(2)} for Admin Activation`}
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
      <div className="w-full max-w-6xl max-h-[92vh] overflow-y-auto rounded-3xl border border-black/10 dark:border-white/15 bg-white dark:bg-[#080A0F] text-[#0F1115] dark:text-white p-5 sm:p-8 space-y-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-[#FE2C55] dark:text-[#25F4EE]">
              VYBZ Membership Plans · 4 Access Tiers
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold mt-0.5">
              Choose Your Package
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
