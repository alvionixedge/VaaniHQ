import { LANGUAGES, type Language, type Plan } from '@/types';

export const PLAN_LIMITS: Record<Plan, number> = {
  FREE: 30,
  STARTER: 300,
  PRO: Infinity,
  AGENCY: Infinity,
};

export const ALL_LANGUAGES = [...LANGUAGES] as Language[];

// FREE gets Hindi + 1 regional chosen at signup (stored on users.languages).
export const PLAN_LANGUAGES: Record<Plan, Language[]> = {
  FREE: ['HINDI'],
  STARTER: ALL_LANGUAGES,
  PRO: ALL_LANGUAGES,
  AGENCY: ALL_LANGUAGES,
};

export const PLAN_PRICES_INR: Record<Exclude<Plan, 'FREE'>, number> = {
  STARTER: 299,
  PRO: 799,
  AGENCY: 2499,
};

export const PLAN_FEATURES: Record<Plan, { scheduler: boolean; analytics: boolean; intelligence: boolean; marketplace: boolean; seats: number }> = {
  FREE: { scheduler: false, analytics: false, intelligence: false, marketplace: false, seats: 1 },
  STARTER: { scheduler: true, analytics: false, intelligence: false, marketplace: false, seats: 1 },
  PRO: { scheduler: true, analytics: true, intelligence: true, marketplace: false, seats: 1 },
  AGENCY: { scheduler: true, analytics: true, intelligence: true, marketplace: true, seats: 5 },
};

export function planAllows(plan: string, feature: keyof (typeof PLAN_FEATURES)['FREE']): boolean {
  const p = (plan in PLAN_FEATURES ? plan : 'FREE') as Plan;
  const value = PLAN_FEATURES[p][feature];
  return typeof value === 'boolean' ? value : Boolean(value);
}

export function razorpayPlanId(plan: Exclude<Plan, 'FREE'>): string {
  const map: Record<Exclude<Plan, 'FREE'>, string | undefined> = {
    STARTER: process.env.RAZORPAY_PLAN_STARTER,
    PRO: process.env.RAZORPAY_PLAN_PRO,
    AGENCY: process.env.RAZORPAY_PLAN_AGENCY,
  };
  const id = map[plan];
  if (!id) throw new Error(`Razorpay plan id not configured for ${plan}`);
  return id;
}
