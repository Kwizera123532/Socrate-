import React, { useEffect, useRef, useState } from 'react';
import { Bot, ExternalLink, MessageCircle, Send, X } from 'lucide-react';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

const WHATSAPP_URL =
  'https://wa.me/256761374126?text=Hello%20Dobenjo%2C%20I%20need%20customer%20support%20on%20VYBZ%20NETWORK.';

const QUICK_PROMPTS = [
  'How do Creator payouts on the 26th work?',
  'How long does Artist link review take?',
  'I want direct WhatsApp Customer Support',
];

export function DobeChatWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome-dobe',
      role: 'assistant',
      text: 'Hello! I am DOBE, your 24/7 AI Assistant on VYBZ NETWORK. Ask me anything about Creator accounts, Artist link reviews, live counts, or monthly payouts on the 26th — or tap Customer Support anytime to chat directly with Dobenjo on WhatsApp (+256 761 374126).',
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

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };
    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput('');
    setErrorMsg(null);
    setLoading(true);

    try {
      const res = await fetch('/api/dobe-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextMessages.map((m) => ({ role: m.role, text: m.text })),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.reply) {
        throw new Error(
          data.error ||
            'Unable to reach DOBE AI right now. Please contact Dobenjo on WhatsApp (+256 761 374126).',
        );
      }
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: String(data.reply),
        },
      ]);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to connect to DOBE right now. Use WhatsApp Support below.',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  return (
    <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-50">
      {!isOpen ? (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label="Open Chat with DOBE AI Assistant"
          className="group flex items-center gap-3 rounded-2xl border border-[#25F4EE]/60 bg-[#0B0C10]/95 px-4 py-3 shadow-2xl hover:border-[#25F4EE] hover:bg-[#12141A] transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#25F4EE]"
        >
          <span className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#25F4EE] to-[#FE2C55] text-black shrink-0">
            <Bot className="w-5 h-5" aria-hidden="true" />
            <span
              className="absolute -top-0.5 -right-0.5 h-3 w-3 rounded-full bg-emerald-400 border-2 border-[#0B0C10]"
              aria-hidden="true"
            />
          </span>
          <span className="text-left">
            <span className="block font-display text-sm font-extrabold text-white group-hover:text-[#25F4EE] transition-colors">
              Chat with DOBE
            </span>
            <span className="block text-[11px] font-medium text-emerald-400">
              Online 24 Hours · AI &amp; Support
            </span>
          </span>
        </button>
      ) : (
        <div
          role="dialog"
          aria-label="Chat with DOBE"
          className="w-[calc(100vw-2rem)] sm:w-[390px] max-h-[82vh] flex flex-col rounded-2xl border border-white/15 bg-[#0B0C10] shadow-2xl overflow-hidden"
        >
          {/* Chat Header */}
          <div className="px-4 py-3.5 bg-[#050608] border-b border-white/10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-[#25F4EE] to-[#FE2C55] text-black flex items-center justify-center shrink-0">
                <Bot className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2 className="font-display text-sm font-extrabold text-white truncate">
                  Chat with DOBE
                </h2>
                <p className="text-[11px] text-emerald-400 flex items-center gap-1.5">
                  <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
                  <span>Online 24 Hours · VYBZ AI Assistant</span>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close Chat with DOBE"
              className="w-8 h-8 rounded-lg border border-white/10 text-white/70 hover:text-white hover:bg-white/10 flex items-center justify-center transition-colors shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {/* Direct WhatsApp Customer Support Banner */}
          <div className="px-4 py-2.5 bg-[#12141A] border-b border-white/10 flex items-center justify-between gap-2">
            <div className="text-[11px] text-white/75 leading-tight">
              <span className="font-semibold text-white">Need Customer Support?</span>
              <span className="block text-white/55">Direct WhatsApp: +256 761 374126</span>
            </div>
            <a
              href={WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-[11px] font-extrabold text-black hover:bg-emerald-400 transition-colors shrink-0"
            >
              <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>WhatsApp Dobenjo</span>
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
            </a>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3 min-h-[260px] max-h-[420px]">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-[#25F4EE] text-black font-semibold rounded-br-sm'
                      : 'bg-[#161922] border border-white/10 text-white/90 rounded-bl-sm'
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            ))}

            {messages.length === 1 && !loading && (
              <div className="pt-1 flex flex-wrap gap-1.5">
                {QUICK_PROMPTS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => sendMessage(q)}
                    className="text-left text-[11px] rounded-lg border border-white/15 bg-[#12141A] px-2.5 py-1.5 text-white/80 hover:border-[#25F4EE]/60 hover:text-white transition-colors"
                  >
                    {q}
                  </button>
                ))}
              </div>
            )}

            {loading && (
              <div className="flex justify-start">
                <div className="rounded-2xl rounded-bl-sm bg-[#161922] border border-white/10 px-3.5 py-2.5 text-xs text-[#25F4EE]">
                  DOBE is typing...
                </div>
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="rounded-xl border border-[#FE2C55]/45 bg-[#FE2C55]/10 px-3 py-2.5 text-[11px] text-[#FE2C55] space-y-2"
              >
                <p>{errorMsg}</p>
                <a
                  href={WHATSAPP_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-bold text-emerald-400 underline"
                >
                  <span>Connect on WhatsApp (+256 761 374126)</span>
                  <ExternalLink className="w-3 h-3" aria-hidden="true" />
                </a>
              </div>
            )}

            <div ref={listEndRef} />
          </div>

          {/* Input */}
          <form onSubmit={handleSubmit} className="p-3 border-t border-white/10 bg-[#050608] flex items-center gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask DOBE anything (Swahili / English)..."
              className="flex-1 rounded-xl border border-white/15 bg-[#12141A] px-3.5 py-2.5 text-xs text-white placeholder:text-white/40 focus:border-[#25F4EE] focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Send message to DOBE"
              className="h-9 w-9 rounded-xl bg-[#25F4EE] text-black flex items-center justify-center hover:bg-[#52F7F2] disabled:opacity-40 transition-colors shrink-0"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
