import {
  pgTable,
  uuid,
  text,
  integer,
  timestamp,
  index,
  primaryKey,
} from 'drizzle-orm/pg-core';

// ════════════════════════════ CORE (Wave 0) ════════════════════════════

// ── users ─────────────────────────────────────────────────────────────
export const users = pgTable('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  email: text('email').notNull().unique(),
  name: text('name'),
  emailVerified: timestamp('email_verified', { withTimezone: true }),
  avatarUrl: text('avatar_url'),
  image: text('image'),
  plan: text('plan').notNull().default('FREE'), // FREE|STARTER|PRO|AGENCY
  languages: text('languages').array().notNull().default(['HINDI']),
  regionCode: text('region_code'), // creator's primary region for trend context
  niche: text('niche'),
  usageCount: integer('usage_count').notNull().default(0),
  usageResetAt: timestamp('usage_reset_at', { withTimezone: true }).notNull().defaultNow(),
  igAccessToken: text('ig_access_token'), // AES-256-GCM encrypted
  igUserId: text('ig_user_id'),
  igTokenExpiry: timestamp('ig_token_expiry', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

// ── accounts (NextAuth OAuth linking) ─────────────────────────────────
// Property names are snake_case to match @auth/drizzle-adapter's
// DefaultPostgresAccountsTable shape — do not camelCase these.
export const accounts = pgTable(
  'accounts',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    type: text('type').notNull(),
    provider: text('provider').notNull(),
    providerAccountId: text('provider_account_id').notNull(),
    refresh_token: text('refresh_token'),
    access_token: text('access_token'),
    expires_at: integer('expires_at'),
    token_type: text('token_type'),
    scope: text('scope'),
    id_token: text('id_token'),
    session_state: text('session_state'),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.provider, t.providerAccountId] }),
  })
);

// ── sessions / verification_tokens (required by DrizzleAdapter shape;
//    unused at runtime — sessions are JWT cookies) ─────────────────────
export const sessions = pgTable('sessions', {
  sessionToken: text('session_token').primaryKey(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  expires: timestamp('expires', { withTimezone: true }).notNull(),
});

export const verificationTokens = pgTable(
  'verification_tokens',
  {
    identifier: text('identifier').notNull(),
    token: text('token').notNull(),
    expires: timestamp('expires', { withTimezone: true }).notNull(),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.identifier, t.token] }),
  })
);

// ── generations ───────────────────────────────────────────────────────
export const generations = pgTable(
  'generations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    topic: text('topic').notNull(),
    language: text('language').notNull(),
    tone: text('tone').notNull(),
    platform: text('platform').notNull(),
    inputText: text('input_text'),
    outputText: text('output_text').notNull(),
    tokensUsed: integer('tokens_used').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    userIdx: index('idx_gen_user').on(t.userId),
    dateIdx: index('idx_gen_date').on(t.createdAt),
  })
);

// ── scheduled_posts ───────────────────────────────────────────────────
export const scheduledPosts = pgTable(
  'scheduled_posts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    caption: text('caption').notNull(),
    language: text('language').notNull(),
    platform: text('platform').notNull(),
    mediaKey: text('media_key'), // Cloudflare R2 object key
    scheduledAt: timestamp('scheduled_at', { withTimezone: true }).notNull(),
    status: text('status').notNull().default('PENDING'), // PENDING|IN_PROGRESS|PUBLISHED|FAILED|CANCELLED
    igMediaId: text('ig_media_id'),
    errorMsg: text('error_msg'),
    attempts: integer('attempts').notNull().default(0), // cron retry counter
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    userIdx: index('idx_sp_user').on(t.userId),
    statusIdx: index('idx_sp_status').on(t.status),
    schedIdx: index('idx_sp_sched').on(t.scheduledAt),
  })
);

// ── subscriptions ─────────────────────────────────────────────────────
export const subscriptions = pgTable('subscriptions', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull().unique().references(() => users.id),
  razorpaySubId: text('razorpay_sub_id').notNull().unique(),
  razorpayCustomerId: text('razorpay_customer_id').notNull(),
  plan: text('plan').notNull(),
  status: text('status').notNull().default('ACTIVE'), // ACTIVE|PAST_DUE|CANCELLED
  currentPeriodEnd: timestamp('current_period_end', { withTimezone: true }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

// ═══════════════ CREATOR INTELLIGENCE (v5.1 — Waves 1-2) ═══════════════

// ── trends (Section 20) ───────────────────────────────────────────────
export const trends = pgTable(
  'trends',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    source: text('source').notNull(), // INSTAGRAM|YOUTUBE|GOOGLE|INTERNAL
    kind: text('kind').notNull(), // TOPIC|HASHTAG|AUDIO|FORMAT
    label: text('label').notNull(),
    language: text('language'), // HINDI|KANNADA|... or null (all)
    region: text('region'), // e.g. 'IN-KA', 'IN' or null
    niche: text('niche'), // FOOD|FASHION|TECH|... or null
    volume: integer('volume').notNull().default(0), // absolute reach/usage
    velocity: integer('velocity').notNull().default(0), // rate-of-change score
    score: integer('score').notNull().default(0), // computed rank score
    capturedAt: timestamp('captured_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    langIdx: index('idx_trend_lang').on(t.language),
    scoreIdx: index('idx_trend_score').on(t.score),
    capIdx: index('idx_trend_cap').on(t.capturedAt),
  })
);

// ── trend_snapshots (daily rollup per language/region) ────────────────
export const trendSnapshots = pgTable(
  'trend_snapshots',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    day: timestamp('day', { withTimezone: true }).notNull(),
    language: text('language'),
    region: text('region'),
    topJson: text('top_json').notNull(), // serialized top-N trends for that day
  },
  (t) => ({ dayIdx: index('idx_snap_day').on(t.day) })
);

// ── regions (Section 22 — reference data) ─────────────────────────────
export const regions = pgTable('regions', {
  code: text('code').primaryKey(), // 'IN-KA', 'IN-KA-BLR', 'IN'
  name: text('name').notNull(), // 'Karnataka', 'Bengaluru', 'India'
  language: text('language'), // dominant language for the region
  tier: integer('tier'), // 1 = metro, 2, 3...
});

// ── post_metrics (Section 21 — one row per analyzed post) ─────────────
export const postMetrics = pgTable(
  'post_metrics',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    platform: text('platform').notNull(), // INSTAGRAM|YOUTUBE
    externalId: text('external_id').notNull(), // platform post/video id
    language: text('language'),
    format: text('format'), // REEL|IMAGE|CAROUSEL|VIDEO|SHORT
    postedAt: timestamp('posted_at', { withTimezone: true }),
    reach: integer('reach').notNull().default(0),
    likes: integer('likes').notNull().default(0),
    comments: integer('comments').notNull().default(0),
    saves: integer('saves').notNull().default(0),
    shares: integer('shares').notNull().default(0),
    engRate: integer('eng_rate_bps').notNull().default(0), // engagement rate in basis points
    featuresJson: text('features_json'), // computed features (hook, length, hashtags...)
    fetchedAt: timestamp('fetched_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    userIdx: index('idx_pm_user').on(t.userId),
    uniqExt: index('idx_pm_ext').on(t.platform, t.externalId),
  })
);

// ── content_insights (Claude-generated summary per creator) ───────────
export const contentInsights = pgTable('content_insights', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  summary: text('summary').notNull(), // human-readable 'what works for you'
  suggestions: text('suggestions').notNull(), // JSON array of concrete actions
  generatedAt: timestamp('generated_at', { withTimezone: true }).notNull().defaultNow(),
});

// ── creator_metrics_daily (Section 23 — dashboard time series) ────────
export const creatorMetricsDaily = pgTable(
  'creator_metrics_daily',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    day: timestamp('day', { withTimezone: true }).notNull(),
    followers: integer('followers').notNull().default(0),
    reach: integer('reach').notNull().default(0),
    engRate: integer('eng_rate_bps').notNull().default(0),
  },
  (t) => ({ uniqUserDay: index('idx_cmd_user_day').on(t.userId, t.day) })
);

// ── growth_plans (Section 25) ─────────────────────────────────────────
export const growthPlans = pgTable(
  'growth_plans',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    weekOf: timestamp('week_of', { withTimezone: true }).notNull(),
    planJson: text('plan_json').notNull(), // structured plan: posts, days, languages, trends
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({ userWeek: index('idx_gp_user_week').on(t.userId, t.weekOf) })
);

// ── assistant_messages (chat history) ─────────────────────────────────
export const assistantMessages = pgTable(
  'assistant_messages',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    role: text('role').notNull(), // USER|ASSISTANT
    content: text('content').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({ userIdx: index('idx_am_user').on(t.userId) })
);

// ═════════════════ BRAND DEAL MARKETPLACE (Section 24) ═════════════════

// ── brands ────────────────────────────────────────────────────────────
export const brands = pgTable('brands', {
  id: uuid('id').defaultRandom().primaryKey(),
  ownerUserId: uuid('owner_user_id').notNull().references(() => users.id),
  name: text('name').notNull(),
  website: text('website'),
  verified: text('verified').notNull().default('PENDING'), // PENDING|VERIFIED|REJECTED
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

// ── campaigns ─────────────────────────────────────────────────────────
export const campaigns = pgTable(
  'campaigns',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    brandId: uuid('brand_id')
      .notNull()
      .references(() => brands.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    brief: text('brief').notNull(),
    languages: text('languages').array().notNull(), // target languages
    regions: text('regions').array(), // target region codes
    niche: text('niche'),
    budgetMin: integer('budget_min_inr').notNull(), // INR (paise)
    budgetMax: integer('budget_max_inr').notNull(),
    status: text('status').notNull().default('OPEN'), // OPEN|CLOSED|AWARDED|COMPLETED
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({ statusIdx: index('idx_camp_status').on(t.status) })
);

// ── applications ──────────────────────────────────────────────────────
export const applications = pgTable(
  'applications',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    campaignId: uuid('campaign_id')
      .notNull()
      .references(() => campaigns.id, { onDelete: 'cascade' }),
    creatorId: uuid('creator_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    pitch: text('pitch'),
    quoteInr: integer('quote_inr').notNull(),
    status: text('status').notNull().default('SUBMITTED'), // SUBMITTED|SHORTLISTED|AWARDED|REJECTED
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({ uniq: index('idx_app_unique').on(t.campaignId, t.creatorId) })
);

// ── deals (awarded application → tracked engagement + payout) ─────────
export const deals = pgTable('deals', {
  id: uuid('id').defaultRandom().primaryKey(),
  applicationId: uuid('application_id').notNull().unique().references(() => applications.id),
  amountInr: integer('amount_inr').notNull(),
  commissionInr: integer('commission_inr').notNull(), // Vaani HQ cut
  escrowStatus: text('escrow_status').notNull().default('HELD'), // HELD|RELEASED|REFUNDED
  deliverStatus: text('deliver_status').notNull().default('PENDING'), // PENDING|DELIVERED|DISPUTED
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});
