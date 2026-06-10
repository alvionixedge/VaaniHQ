import { z } from 'zod';
import { LANGUAGES, TONES, PLATFORMS, TRANSLATION_STYLES, NICHES } from '@/types';

export const generateSchema = z.object({
  topic: z.string().min(2).max(500),
  language: z.enum(LANGUAGES),
  tone: z.enum(TONES),
  platform: z.enum(PLATFORMS),
});

export const translateSchema = z.object({
  input_text: z.string().min(2).max(2000),
  target_language: z.enum(LANGUAGES),
  style: z.enum(TRANSLATION_STYLES).default('CASUAL'),
});

export const scheduleSchema = z.object({
  caption: z.string().min(1).max(2200),
  language: z.enum(LANGUAGES),
  platform: z.enum(PLATFORMS),
  media_key: z.string().max(512).optional(),
  scheduled_at: z.string().datetime({ offset: true }),
});

export const uploadUrlSchema = z.object({
  content_type: z.enum(['image/jpeg', 'image/png', 'image/webp', 'video/mp4']),
});

export const subscribeSchema = z.object({
  plan: z.enum(['STARTER', 'PRO', 'AGENCY']),
});

export const assistantChatSchema = z.object({
  message: z.string().min(1).max(2000),
});

export const brandSchema = z.object({
  name: z.string().min(2).max(120),
  website: z.string().url().optional(),
});

export const campaignSchema = z.object({
  title: z.string().min(4).max(160),
  brief: z.string().min(20).max(5000),
  languages: z.array(z.enum(LANGUAGES)).min(1),
  regions: z.array(z.string().max(16)).optional(),
  niche: z.enum(NICHES).optional(),
  budget_min_inr: z.number().int().positive(),
  budget_max_inr: z.number().int().positive(),
});

export const applySchema = z.object({
  pitch: z.string().max(2000).optional(),
  quote_inr: z.number().int().positive(),
});

export const awardSchema = z.object({
  application_id: z.string().uuid(),
});
