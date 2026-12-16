import { GoogleGenAI } from '@google/genai';

export interface ChatTurnInput {
  role: 'user' | 'assistant';
  text: string;
}

const DOBE_SYSTEM_INSTRUCTION = `You are DOBE, the official 24/7 AI Assistant for VYBZ NETWORK ("WE MAKE MUSIC TRAVEL.") — an African Creator Economy & Music Opportunities Platform.

Your purpose:
- Help Creators understand how to create an account, update their profile, post campaign content links, track live view counts and USD earnings after Admin approval, and receive monthly payouts on the 26th of every month.
- Help Artists understand how to create an Artist account, submit music or content links directly for review (15 minutes up to 24 hours), and track live view counts immediately once approved.
- Help Music Industry Partners (labels, distributors, managers, event organizers) and Brand Sponsors learn about VYBZ NETWORK programmes and collaboration inquiries.
- Reply clearly, warmly, and concisely in the exact language the user writes in (Swahili, English, French, Luganda, etc.).
- Be honest and accurate: never invent fake user statistics, analytics, or guaranteed earnings.
- Whenever the user asks for direct human customer support, urgent link review, payout assistance, business deals, or speaking with management, clearly direct them to click the "WhatsApp Support (+256 761 374126)" button right inside this chat window to message Dobenjo directly on WhatsApp (+256 761 374126).`;

export async function askDobeAssistant(
  apiKey: string | undefined,
  messages: ChatTurnInput[],
): Promise<string> {
  const cleanKey = (apiKey || '').trim();
  if (!cleanKey) {
    throw new Error(
      'AI chat service is temporarily unavailable because GEMINI_API_KEY is not configured. Please reach Dobenjo directly on WhatsApp (+256 761 374126).',
    );
  }

  const trimmedHistory = messages
    .filter((m) => m && typeof m.text === 'string' && m.text.trim().length > 0)
    .slice(-12);

  if (trimmedHistory.length === 0) {
    throw new Error('Please type a message for DOBE.');
  }

  const formattedInput =
    trimmedHistory.length === 1
      ? trimmedHistory[0].text.trim()
      : trimmedHistory
          .map((m) => `${m.role === 'assistant' ? 'DOBE' : 'User'}: ${m.text.trim()}`)
          .join('\n\n') + '\n\nDOBE:';

  const ai = new GoogleGenAI({
    apiKey: cleanKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  const interaction = await ai.interactions.create({
    model: 'gemini-4-hydrogen',
    input: formattedInput,
    system_instruction: DOBE_SYSTEM_INSTRUCTION,
    store: false,
  });

  const reply = interaction.output_text?.trim();
  if (!reply) {
    throw new Error('DOBE could not generate a response right now. Please try again or contact WhatsApp Support (+256 761 374126).');
  }
  return reply;
}
