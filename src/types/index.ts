// Const arrays (NOT Drizzle enums) — values are stored as text columns.

export const LANGUAGES = [
  'HINDI',
  'KANNADA',
  'TAMIL',
  'TELUGU',
  'MALAYALAM',
  'BENGALI',
  'MARATHI',
] as const;
export type Language = (typeof LANGUAGES)[number];

export const TONES = [
  'FUNNY',
  'EMOTIONAL',
  'INFORMATIVE',
  'MOTIVATIONAL',
  'CONVERSATIONAL',
  'FORMAL',
] as const;
export type Tone = (typeof TONES)[number];

export const PLATFORMS = ['INSTAGRAM', 'FACEBOOK', 'YOUTUBE'] as const;
export type Platform = (typeof PLATFORMS)[number];

export const TRANSLATION_STYLES = ['CASUAL', 'FORMAL', 'CREATIVE'] as const;
export type TranslationStyle = (typeof TRANSLATION_STYLES)[number];

export const PLANS = ['FREE', 'STARTER', 'PRO', 'AGENCY'] as const;
export type Plan = (typeof PLANS)[number];

export const TREND_SOURCES = ['INSTAGRAM', 'YOUTUBE', 'GOOGLE', 'INTERNAL'] as const;
export type TrendSource = (typeof TREND_SOURCES)[number];

export const TREND_KINDS = ['TOPIC', 'HASHTAG', 'AUDIO', 'FORMAT'] as const;
export type TrendKind = (typeof TREND_KINDS)[number];

export const NICHES = [
  'FOOD',
  'FASHION',
  'TECH',
  'TRAVEL',
  'FITNESS',
  'EDUCATION',
  'ENTERTAINMENT',
  'BEAUTY',
  'FINANCE',
  'LIFESTYLE',
] as const;
export type Niche = (typeof NICHES)[number];

export const LANGUAGE_META: Record<
  Language,
  { native: string; english: string; speakers: string }
> = {
  HINDI: { native: 'हिन्दी', english: 'Hindi', speakers: '600M+' },
  KANNADA: { native: 'ಕನ್ನಡ', english: 'Kannada', speakers: '60M' },
  TAMIL: { native: 'தமிழ்', english: 'Tamil', speakers: '80M' },
  TELUGU: { native: 'తెలుగు', english: 'Telugu', speakers: '95M' },
  MALAYALAM: { native: 'മലയാളം', english: 'Malayalam', speakers: '38M' },
  BENGALI: { native: 'বাংলা', english: 'Bengali', speakers: '230M' },
  MARATHI: { native: 'मराठी', english: 'Marathi', speakers: '95M' },
};

export interface ApiError {
  error: string;
  code:
    | 'UNAUTHORIZED'
    | 'PLAN_LIMIT_REACHED'
    | 'LANGUAGE_NOT_UNLOCKED'
    | 'INVALID_INPUT'
    | 'AI_ERROR'
    | 'PLAN_REQUIRED'
    | 'NOT_FOUND'
    | 'RATE_LIMITED'
    | 'IG_NOT_CONNECTED'
    | 'INTERNAL';
}
