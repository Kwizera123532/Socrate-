import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, MessageCircle, Send, ShieldCheck, X } from 'lucide-react';
import { AppInstallButton, OfflineBanner } from './AppInstallButton';
import { fetchJsonSafe } from '../lib/safeFetch';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  showSupport?: boolean;
}

const WHATSAPP_URL =
  'https://wa.me/256761374126?text=Hello%20VYBZ%20NETWORK%20Team%2C%20I%20would%20like%20Customer%20Support.';

const SUPPORT_REQUEST_REGEX =
  /\b(customer\s*support|customer\s*care|human\s*support|live\s*support|support\s*agent|live\s*agent|human\s*agent|talk\s*to\s*(?:a\s*)?(?:person|human|support|someone|agent)|speak\s*(?:to|with)\s*(?:a\s*)?(?:person|human|support|someone|agent|management)|chat\s*with\s*(?:customer\s*)?support|contact\s*support|whatsapp|niongee\s*na\s*support|kuongea\s*na\s*support|kuchat\s*na\s*support|customer\s*supports|huduma\s*kwa\s*wateja|mtoa\s*huduma)\b/i;

const EXECUTIVE_PROMPTS = [
  'How do Creator payouts on the 26th work?',
  'Walk me through Artist link review & live tracking.',
  'How do labels and sponsors partner with VYBZ NETWORK?',
];

export function DobeChatWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [errorNeedsSupport, setErrorNeedsSupport] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome-team',
      role: 'assistant',
      text: 'Welcome to VYBZ NETWORK. You are connected with the VYBZ Team.\n\nWhether you are an Artist preparing a release campaign, a Creator scaling verified views ahead of our 26th monthly payout cycle, or a Brand Partner exploring African music culture, ask anything in English or Swahili.',
      showSupport: false,
    },
  ]);

  const listEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) {
      listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen, loading]);

  const sendMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || loading) return;

    const askedForSupport = SUPPORT_REQUEST_REGEX.test(trimmed);

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };
    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput('');
    setErrorMsg(null);
    setErrorNeedsSupport(false);
    setLoading(true);

    try {
      const { res, data } = await fetchJsonSafe<{ reply?: string; showSupport?: boolean; error?: string }>(
        '/api/dobe-chat',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messages: nextMessages.map((m) => ({ role: m.role, text: m.text })),
          }),
        },
      );
      if (!res.ok || !data.reply) {
        throw new Error(
          data.error || 'VYBZ Team Concierge is momentarily busy. Please try again in a moment.',
        );
      }
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: String(data.reply),
          showSupport: Boolean(data.showSupport),
        },
      ]);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to reach VYBZ Team Concierge right now. Please try again shortly.',
      );
      setErrorNeedsSupport(askedForSupport);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  return (
    <>
      <OfflineBanner />
      <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-50">
        {!isOpen ? (
          <div className="flex flex-col items-end gap-2">
            <button
              type="button"
              onClick={() => setIsOpen(true)}
              aria-label="Open Chat with Team"
              className="group flex items-center gap-2 rounded-xl border border-white/15 bg-[#07090D]/95 backdrop-blur-md px-3 py-2 shadow-lg hover:border-[#25F4EE]/70 hover:bg-[#0D1017] transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#25F4EE]"
            >
              <span className="relative flex h-6 w-6 items-center justify-center rounded-lg bg-black border border-white/15 p-0.5 shrink-0">
                <img
                  src="/assets/vybz-mark.png"
                  alt="VYBZ"
                  className="h-full w-full object-contain"
                />
                <span
                  className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-emerald-400 border border-[#07090D]"
                  aria-hidden="true"
                />
              </span>
              <span className="font-display text-xs font-bold tracking-tight text-white group-hover:text-[#25F4EE] transition-colors whitespace-nowrap">
                Chat with Team
              </span>
            </button>
            <AppInstallButton />
          </div>
        ) : (
        <div
          role="dialog"
          aria-label="Chat with Team"
          className="w-[calc(100vw-2rem)] sm:w-[410px] max-h-[84vh] flex flex-col rounded-2xl border border-white/15 bg-[#080A0F] shadow-[0_28px_80px_rgba(0,0,0,0.85)] overflow-hidden"
        >
          {/* Executive Header */}
          <div className="px-4 py-3.5 bg-[#040508] border-b border-white/10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-10 w-10 rounded-xl bg-black border border-white/15 p-1.5 flex items-center justify-center shrink-0">
                <img
                  src="/assets/vybz-mark.png"
                  alt="VYBZ NETWORK"
                  className="h-full w-full object-contain"
                />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="font-display text-sm font-extrabold tracking-tight text-white truncate">
                    Chat with Team
                  </h2>
                </div>
                <p className="text-[11px] text-white/60 flex items-center gap-1.5 mt-0.5">
                  <span
                    className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-400"
                    aria-hidden="true"
                  />
                  <span>Online 24 Hours · VYBZ Executive Concierge</span>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close Chat with Team"
              className="w-8 h-8 rounded-lg border border-white/10 text-white/65 hover:text-white hover:bg-white/10 flex items-center justify-center transition-colors shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {/* Conversation Stream */}
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3.5 min-h-[290px] max-h-[440px]">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-4 py-3 text-[13px] leading-[1.6] whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-[#25F4EE] text-black font-semibold rounded-br-sm shadow-sm'
                      : 'bg-[#121620] border border-white/10 text-white/92 rounded-bl-sm'
                  }`}
                >
                  {msg.text}
                </div>

                {/* Hidden Customer Support WhatsApp card: revealed ONLY after explicit user request */}
                {msg.role === 'assistant' && msg.showSupport && (
                  <div className="mt-2.5 w-full max-w-[88%] rounded-xl border border-emerald-400/35 bg-[#0C1714] p-3.5 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-300">
                          <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>Direct Customer Support Unlocked</span>
                        </p>
                        <p className="text-[11px] text-white/70 mt-1">
                          Connect directly with our Support Team on WhatsApp:{' '}
                          <span className="font-mono font-semibold text-white">
                            +256 761 374126
                          </span>
                        </p>
                      </div>
                    </div>
                    <a
                      href={WHATSAPP_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-400 px-3.5 py-2.5 text-xs font-extrabold text-black hover:bg-emerald-300 transition-colors"
                    >
                      <MessageCircle className="w-4 h-4" aria-hidden="true" />
                      <span>Message Customer Support on WhatsApp</span>
                      <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  </div>
                )}
              </div>
            ))}

            {messages.length === 1 && !loading && (
              <div className="pt-1 space-y-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-white/40 px-0.5">
                  Suggested Inquiries
                </p>
                <div className="flex flex-col gap-1.5">
                  {EXECUTIVE_PROMPTS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => sendMessage(q)}
                      className="text-left text-xs rounded-xl border border-white/10 bg-[#10131C] px-3.5 py-2.5 text-white/80 hover:border-[#25F4EE]/55 hover:text-white hover:bg-[#151A26] transition-colors"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {loading && (
              <div className="flex justify-start">
                <div className="rounded-2xl rounded-bl-sm bg-[#121620] border border-white/10 px-4 py-2.5 text-xs font-medium text-[#25F4EE]">
                  VYBZ Team is typing...
                </div>
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="rounded-xl border border-[#FE2C55]/45 bg-[#FE2C55]/10 px-3.5 py-3 text-xs text-[#FE2C55] space-y-2.5"
              >
                <p>{errorMsg}</p>
                {errorNeedsSupport && (
                  <a
                    href={WHATSAPP_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-400 px-3 py-2 text-xs font-extrabold text-black hover:bg-emerald-300 transition-colors"
                  >
                    <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>WhatsApp Customer Support (+256 761 374126)</span>
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                )}
              </div>
            )}

            <div ref={listEndRef} />
          </div>

          {/* Executive Composer */}
          <form
            onSubmit={handleSubmit}
            className="p-3 border-t border-white/10 bg-[#040508] flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Message VYBZ Team (English / Swahili)..."
              className="flex-1 rounded-xl border border-white/15 bg-[#10131C] px-3.5 py-2.5 text-xs text-white placeholder:text-white/40 focus:border-[#25F4EE] focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Send message to VYBZ Team"
              className="h-10 w-10 rounded-xl bg-[#25F4EE] text-black flex items-center justify-center hover:bg-[#52F7F2] disabled:opacity-40 transition-colors shrink-0"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
            </button>
          </form>
        </div>
      )}
      </div>
    </>
  );
}
