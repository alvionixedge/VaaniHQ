import { requireUserId } from '@/lib/auth';
import { db } from '@/db';
import { brands, campaigns } from '@/db/schema';
import { and, desc, eq, sql } from 'drizzle-orm';
import { campaignSchema } from '@/lib/validation';
import { jsonError } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const userId = await requireUserId();
  if (!userId) return jsonError(401, 'UNAUTHORIZED');

  const [brand] = await db.select().from(brands).where(eq(brands.ownerUserId, userId));
  if (!brand) return jsonError(403, 'PLAN_REQUIRED', 'Create a brand account first');
  if (brand.verified !== 'VERIFIED') {
    return jsonError(403, 'PLAN_REQUIRED', 'Brand account is pending verification');
  }

  const parsed = campaignSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return jsonError(422, 'INVALID_INPUT', parsed.error.issues[0]?.message);
  const c = parsed.data;
  if (c.budget_max_inr < c.budget_min_inr) {
    return jsonError(422, 'INVALID_INPUT', 'budget_max must be >= budget_min');
  }

  const [row] = await db
    .insert(campaigns)
    .values({
      brandId: brand.id,
      title: c.title,
      brief: c.brief,
      languages: c.languages,
      regions: c.regions,
      niche: c.niche,
      budgetMin: c.budget_min_inr,
      budgetMax: c.budget_max_inr,
    })
    .returning();

  return Response.json({ campaign: row }, { status: 201 });
}

// Creators browse open campaigns matched to language/region.
export async function GET(req: Request) {
  const userId = await requireUserId();
  if (!userId) return jsonError(401, 'UNAUTHORIZED');

  const url = new URL(req.url);
  const language = url.searchParams.get('language');
  const region = url.searchParams.get('region');

  const conds = [eq(campaigns.status, 'OPEN')];
  if (language) conds.push(sql`${campaigns.languages} @> ARRAY[${language}]::text[]`);
  if (region) conds.push(sql`${campaigns.regions} @> ARRAY[${region}]::text[]`);

  const rows = await db
    .select({
      id: campaigns.id,
      title: campaigns.title,
      brief: campaigns.brief,
      languages: campaigns.languages,
      regions: campaigns.regions,
      niche: campaigns.niche,
      budgetMin: campaigns.budgetMin,
      budgetMax: campaigns.budgetMax,
      status: campaigns.status,
      createdAt: campaigns.createdAt,
      brandName: brands.name,
      brandVerified: brands.verified,
    })
    .from(campaigns)
    .innerJoin(brands, eq(campaigns.brandId, brands.id))
    .where(and(...conds))
    .orderBy(desc(campaigns.createdAt))
    .limit(50);

  return Response.json({ campaigns: rows });
}
