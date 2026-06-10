import Anthropic from '@anthropic-ai/sdk';

// Spec lists claude-haiku-4-5 for cost (~₹0.4/caption). Override via env if
// the lineup changes — verify current models/pricing at docs.claude.com.
export const CLAUDE_MODEL = process.env.CLAUDE_MODEL ?? 'claude-haiku-4-5';

let _client: Anthropic | null = null;
export function getAnthropic(): Anthropic {
  if (!_client) {
    _client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY ?? '' });
  }
  return _client;
}

export interface ClaudeResult {
  text: string;
  tokensUsed: number;
}

export async function callClaude(opts: {
  system: string;
  user: string;
  maxTokens?: number;
  temperature?: number;
}): Promise<ClaudeResult> {
  const res = await getAnthropic().messages.create({
    model: CLAUDE_MODEL,
    max_tokens: opts.maxTokens ?? 400,
    temperature: opts.temperature ?? 0.8,
    system: opts.system,
    messages: [{ role: 'user', content: opts.user }],
  });
  const text = res.content
    .filter((b): b is Anthropic.TextBlock => b.type === 'text')
    .map((b) => b.text)
    .join('')
    .trim();
  return { text, tokensUsed: res.usage.input_tokens + res.usage.output_tokens };
}

/** Creative tones get 0.8; FORMAL/INFORMATIVE get 0.4 (Section 08). */
export function temperatureForTone(tone: string): number {
  return tone === 'FORMAL' || tone === 'INFORMATIVE' ? 0.4 : 0.8;
}
