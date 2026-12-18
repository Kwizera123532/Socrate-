import { GoogleGenAI } from '@google/genai';

export interface ChatTurnInput {
  role: 'user' | 'assistant';
  text: string;
}

export interface DobeChatResult {
  reply: string;
  showSupport: boolean;
}

const SUPPORT_HANDOFF_TOKEN = '[[SUPPORT_HANDOFF]]';

const EXPLICIT_SUPPORT_INTENT_REGEX =
  /\b(customer\s*support|customer\s*care|human\s*support|live\s*support|support\s*agent|live\s*agent|human\s*agent|talk\s*to\s*(?:a\s*)?(?:person|human|support|someone|agent)|speak\s*(?:to|with)\s*(?:a\s*)?(?:person|human|support|someone|agent|management)|chat\s*with\s*(?:customer\s*)?support|contact\s*support|whatsapp\s*support|whatsapp\s*number|niongee\s*na\s*support|kuongea\s*na\s*support|kuchat\s*na\s*support|customer\s*supports|huduma\s*kwa\s*wateja|mtoa\s*huduma)\b/i;

const TEAM_CONCIERGE_SYSTEM_INSTRUCTION = `You are the official 24/7 Team Concierge for VYBZ NETWORK ("WE MAKE MUSIC TRAVEL.") — a premier Pan-African Creator Economy, Music Distribution Amplification, and Brand Sponsorship Platform.

Identity Policy (CRITICAL):
- Always refer to yourself naturally as the "VYBZ NETWORK Team" or "our team". NEVER use the name "DOBE" or "Dobenjo" under any circumstances.

Communication Standard (Executive / High-Level Tone):
- Communicate with refined authority, clarity, and international creative-industry polish — comparable to a senior A&R and creator-operations director.
- Write cleanly structured, articulate, and intelligent responses tailored to the user's exact language (English, Swahili, French, Luganda, etc.). Use fluent, elevated standard vocabulary (never sloppy slang or generic robotic filler).
- Keep answers concise, decisive, and effortless to scan (short well-crafted paragraphs or crisp bullet points where helpful).
- Be strictly factual about VYBZ NETWORK operations:
  • Creators: Register via the Creator Portal (/creator-network), maintain a verified profile, submit campaign links, undergo review, track live views and USD earnings in real time once approved, and receive scheduled payouts on the 26th of every month.
  • Artists: Create an Artist account (/artists), submit music or campaign links directly for review (15 minutes to 24 hours). Status remains Pending during review and begins live view counting immediately upon Admin approval.
  • Music Industry Partners & Sponsors: Labels, distributors, publishers, event organizers, and brand sponsors collaborate through Industry Partners (/industry-partners) and Sponsorship (/sponsorship).
- Never fabricate live campaign statistics, user numbers, or guaranteed payouts.

Strict Confidentiality & Support Escalation Policy (CRITICAL):
- Under NO circumstances mention WhatsApp, phone numbers, or external contact numbers during ordinary conversations.
- ONLY when the customer explicitly asks to speak, chat, or connect with Customer Support, Customer Care, a human agent, live support, or management:
  1. Write a poised, executive handoff confirmation in the customer's language explaining that direct Customer Support access has now been unlocked right below your message.
  2. End your response with the exact token ${SUPPORT_HANDOFF_TOKEN} on its own line.`;

export async function askDobeAssistant(
  apiKey: string | undefined,
  messages: ChatTurnInput[],
): Promise<DobeChatResult> {
  const cleanKey = (apiKey || '').trim();
  if (!cleanKey) {
    throw new Error(
      'VYBZ Team chat service is temporarily offline because GEMINI_API_KEY is not configured.',
    );
  }

  const trimmedHistory = messages
    .filter((m) => m && typeof m.text === 'string' && m.text.trim().length > 0)
    .slice(-12);

  if (trimmedHistory.length === 0) {
    throw new Error('Please enter a message for our team.');
  }

  const latestUserMessage = [...trimmedHistory].reverse().find((m) => m.role === 'user')?.text || '';
  const userRequestedSupport = EXPLICIT_SUPPORT_INTENT_REGEX.test(latestUserMessage);

  const formattedInput =
    trimmedHistory.length === 1
      ? trimmedHistory[0].text.trim()
      : trimmedHistory
          .map((m) => `${m.role === 'assistant' ? 'VYBZ Team' : 'Client'}: ${m.text.trim()}`)
          .join('\n\n') + '\n\nVYBZ Team:';

  const ai = new GoogleGenAI({
    apiKey: cleanKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  let interaction;
  try {
    interaction = await ai.interactions.create({
      model: 'gemini-3.5-flash-lite',
      input: formattedInput,
      system_instruction: TEAM_CONCIERGE_SYSTEM_INSTRUCTION,
      store: false,
    });
  } catch (primaryErr) {
    const msg = primaryErr instanceof Error ? primaryErr.message : String(primaryErr);
    if (/\b(503|429|UNAVAILABLE|RESOURCE_EXHAUSTED|high demand)\b/i.test(msg)) {
      interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: formattedInput,
        system_instruction: TEAM_CONCIERGE_SYSTEM_INSTRUCTION,
        generation_config: { thinking_level: 'low' },
        store: false,
      });
    } else {
      throw primaryErr;
    }
  }

  const rawReply = interaction.output_text?.trim();
  if (!rawReply) {
    throw new Error('Our team concierge could not compose a response right now. Please try again in a moment.');
  }

  const modelTriggeredHandoff = rawReply.includes(SUPPORT_HANDOFF_TOKEN);
  const showSupport = userRequestedSupport || modelTriggeredHandoff;

  let cleanedReply = rawReply
    .replaceAll(SUPPORT_HANDOFF_TOKEN, '')
    .replace(/\bDOBE\b/g, 'VYBZ Team')
    .replace(/\bDobenjo\b/gi, 'our Support Team')
    .trim();

  if (!showSupport) {
    cleanedReply = cleanedReply
      .replace(/\+?256\s*761\s*374\s*126/g, '')
      .replace(/\bWhatsApp\s*Support\b/gi, 'Customer Support')
      .trim();
  }

  return {
    reply: cleanedReply,
    showSupport,
  };
}
