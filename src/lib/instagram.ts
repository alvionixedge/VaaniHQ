const GRAPH = 'https://graph.facebook.com/v20.0';

async function graphFetch<T>(path: string, params: Record<string, string>): Promise<T> {
  const qs = new URLSearchParams(params).toString();
  const res = await fetch(`${GRAPH}${path}?${qs}`, { cache: 'no-store' });
  const json = (await res.json()) as T & { error?: { message: string } };
  if (!res.ok || json.error) {
    throw new Error(json.error?.message ?? `Instagram Graph error ${res.status}`);
  }
  return json;
}

async function graphPost<T>(path: string, params: Record<string, string>): Promise<T> {
  const res = await fetch(`${GRAPH}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(params).toString(),
  });
  const json = (await res.json()) as T & { error?: { message: string } };
  if (!res.ok || json.error) {
    throw new Error(json.error?.message ?? `Instagram Graph error ${res.status}`);
  }
  return json;
}

/** Exchange short-lived OAuth code result for a long-lived (60-day) token. */
export async function exchangeForLongLivedToken(shortToken: string): Promise<{
  access_token: string;
  expires_in: number;
}> {
  return graphFetch('/oauth/access_token', {
    grant_type: 'fb_exchange_token',
    client_id: process.env.INSTAGRAM_APP_ID ?? '',
    client_secret: process.env.INSTAGRAM_APP_SECRET ?? '',
    fb_exchange_token: shortToken,
  });
}

/** Find the IG Business/Creator account id linked to the user's FB pages. */
export async function findIgUserId(accessToken: string): Promise<string | null> {
  const pages = await graphFetch<{ data: Array<{ id: string }> }>('/me/accounts', {
    access_token: accessToken,
  });
  for (const page of pages.data ?? []) {
    const detail = await graphFetch<{ instagram_business_account?: { id: string } }>(
      `/${page.id}`,
      { fields: 'instagram_business_account', access_token: accessToken }
    );
    if (detail.instagram_business_account?.id) return detail.instagram_business_account.id;
  }
  return null;
}

/** Two-step publish: create media container, then publish it. */
export async function publishToInstagram(opts: {
  igUserId: string;
  accessToken: string;
  caption: string;
  imageUrl?: string;
}): Promise<string> {
  const containerParams: Record<string, string> = {
    caption: opts.caption,
    access_token: opts.accessToken,
  };
  if (opts.imageUrl) containerParams.image_url = opts.imageUrl;

  const container = await graphPost<{ id: string }>(`/${opts.igUserId}/media`, containerParams);
  const published = await graphPost<{ id: string }>(`/${opts.igUserId}/media_publish`, {
    creation_id: container.id,
    access_token: opts.accessToken,
  });
  return published.id;
}

/** Recent media + insight metrics for the Viral Content Analyzer (Section 21). */
export async function fetchRecentMediaWithMetrics(igUserId: string, accessToken: string) {
  const media = await graphFetch<{
    data: Array<{
      id: string;
      caption?: string;
      media_type: string;
      timestamp: string;
      like_count?: number;
      comments_count?: number;
    }>;
  }>(`/${igUserId}/media`, {
    fields: 'id,caption,media_type,timestamp,like_count,comments_count',
    limit: '25',
    access_token: accessToken,
  });

  const results = [];
  for (const m of media.data ?? []) {
    let reach = 0;
    let saves = 0;
    let shares = 0;
    try {
      const ins = await graphFetch<{ data: Array<{ name: string; values: Array<{ value: number }> }> }>(
        `/${m.id}/insights`,
        { metric: 'reach,saved,shares', access_token: accessToken }
      );
      for (const metric of ins.data ?? []) {
        const v = metric.values?.[0]?.value ?? 0;
        if (metric.name === 'reach') reach = v;
        if (metric.name === 'saved') saves = v;
        if (metric.name === 'shares') shares = v;
      }
    } catch {
      // insights unavailable for some media types — keep counts at 0
    }
    results.push({ ...m, reach, saves, shares });
  }
  return results;
}
