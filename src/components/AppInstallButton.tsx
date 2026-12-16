import React, { useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Smartphone,
  WifiOff,
  X,
} from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export function AppInstallButton() {
  const { isInstallable, isInstalled, isIOS, isInAppBrowser, install } = usePWAInstall();
  const [showModal, setShowModal] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [installSuccess, setInstallSuccess] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const outcome = await install();
      if (outcome === 'accepted') {
        setInstallSuccess(true);
        return;
      }
    }
    setShowModal(true);
  };

  const handleCopyUrl = async () => {
    try {
      const targetUrl =
        typeof window !== 'undefined' ? window.location.origin : 'https://vybznetwork.com';
      await navigator.clipboard.writeText(targetUrl);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 3000);
    } catch {
      // Ignore clipboard permission restrictions
    }
  };

  const appUrl =
    typeof window !== 'undefined' ? window.location.origin : 'https://vybznetwork.com';

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        aria-label="Download VYBZ Mobile App"
        className="group flex items-center gap-2 rounded-xl border border-[#25F4EE]/35 bg-[#07090D]/95 backdrop-blur-md px-3 py-2 shadow-lg hover:border-[#25F4EE] hover:bg-[#0D1017] transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#25F4EE]"
      >
        <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#25F4EE]/15 border border-[#25F4EE]/40 text-[#25F4EE] shrink-0">
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
        </span>
        <span className="font-display text-xs font-bold tracking-tight text-white group-hover:text-[#25F4EE] transition-colors whitespace-nowrap">
          {installSuccess ? 'Installed!' : 'Download App'}
        </span>
      </button>

      {showModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Install VYBZ NETWORK Mobile App"
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#0B0C10] text-white shadow-2xl overflow-hidden">
            <div className="px-5 py-4 bg-[#050608] border-b border-white/10 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-black border border-white/15 p-1.5 flex items-center justify-center shrink-0">
                  <img
                    src="/assets/vybz-mark.png"
                    alt="VYBZ NETWORK"
                    className="h-full w-full object-contain"
                  />
                </div>
                <div>
                  <h2 className="font-display text-base font-extrabold text-white">
                    VYBZ NETWORK Mobile App
                  </h2>
                  <p className="text-[11px] text-[#25F4EE] font-semibold">
                    Install directly on Android &amp; iOS — Full Access
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                aria-label="Close app install dialog"
                className="w-8 h-8 rounded-lg border border-white/10 text-white/65 hover:text-white hover:bg-white/10 flex items-center justify-center"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="rounded-xl border border-white/10 bg-[#12141A] p-3.5 space-y-1.5 text-white/80 leading-relaxed">
                <p className="font-bold text-white flex items-center gap-2">
                  <Smartphone className="w-4 h-4 text-[#25F4EE] shrink-0" aria-hidden="true" />
                  <span>Full App Experience on Your Phone</span>
                </p>
                <p className="text-white/70">
                  Installs cleanly onto your home screen and app drawer with full access to Creator
                  Dashboards, 26th Withdrawals (M-Pesa, Wire Transfer, PayPal), Artist Live Views,
                  24/7 Team Chat, and VYBZ Admin.
                </p>
              </div>

              {isInstallable && (
                <button
                  type="button"
                  onClick={async () => {
                    const res = await install();
                    if (res === 'accepted') {
                      setInstallSuccess(true);
                      setShowModal(false);
                    }
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#25F4EE] px-4 py-3 text-sm font-extrabold text-black hover:bg-[#52F7F2] transition-colors"
                >
                  <Download className="w-4 h-4" aria-hidden="true" />
                  <span>Install App on Android Now</span>
                </button>
              )}

              {isInAppBrowser && (
                <div className="rounded-xl border border-amber-400/40 bg-amber-500/10 p-3.5 text-amber-200 space-y-1">
                  <p className="font-bold">Opened Inside Social / Chat Browser</p>
                  <p className="text-[11px] text-white/80">
                    Tap the top-right menu (<strong>⋮</strong>) and choose{' '}
                    <strong>Open in Chrome</strong> (or Safari), then tap{' '}
                    <strong>Download App</strong> to install directly to your phone.
                  </p>
                </div>
              )}

              {isIOS ? (
                <div className="rounded-xl border border-white/10 bg-[#12141A] p-4 space-y-2">
                  <p className="font-bold text-white">Install on iPhone / iPad (Safari)</p>
                  <ol className="list-decimal list-inside space-y-1.5 text-white/75">
                    <li>
                      Tap the <strong>Share</strong> icon in Safari at the bottom of your screen.
                    </li>
                    <li>
                      Scroll down and tap <strong>Add to Home Screen</strong>.
                    </li>
                    <li>
                      Tap <strong>Add</strong> — VYBZ NETWORK appears on your Home Screen.
                    </li>
                  </ol>
                </div>
              ) : (
                <div className="rounded-xl border border-white/10 bg-[#12141A] p-4 space-y-2">
                  <p className="font-bold text-white">Install Direct on Android (Chrome / Edge)</p>
                  <ol className="list-decimal list-inside space-y-1.5 text-white/75">
                    <li>
                      Open <strong>{appUrl.replace(/^https?:\/\//, '')}</strong> in Google Chrome.
                    </li>
                    <li>
                      Tap the <strong>⋮</strong> menu in the top-right corner of Chrome.
                    </li>
                    <li>
                      Tap <strong>Install app</strong> (or <strong>Add to Home screen</strong> &rarr;{' '}
                      <strong>Install</strong>).
                    </li>
                    <li>
                      Your phone installs the standalone VYBZ NETWORK app with full features.
                    </li>
                  </ol>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#12141A] px-3.5 py-2.5 font-bold text-white hover:border-[#25F4EE] hover:text-[#25F4EE] transition-colors"
                >
                  {copiedUrl ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                      <span className="text-emerald-300">App Link Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" aria-hidden="true" />
                      <span>Copy App Link</span>
                    </>
                  )}
                </button>
                <a
                  href={appUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 px-3.5 py-2.5 font-bold text-white/85 hover:text-white hover:bg-white/10 transition-colors"
                >
                  <span>Open in Browser</span>
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineBanner() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 z-40 flex items-center gap-2 rounded-xl border border-amber-400/50 bg-[#141108]/95 px-3.5 py-2 text-xs font-semibold text-amber-300 shadow-lg"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>Offline Mode — Viewing cached app shell</span>
    </div>
  );
}
