import { getSessionUser, requireOrganizationMember, requireProjectOwnership } from '../../../../lib/authorization';
import { rateLimitRequest, RATE_LIMITS } from '../../../../lib/rate-limit';
import { NextResponse } from 'next/server';
import { PatternDetectorService } from '../../../../lib/intelligence/pattern-detector';
import { analyzeAdvertisement } from '../../../../lib/intelligence/ad-analyzer';
import { createAdminClient } from '../../../../lib/supabase/admin';

const ANALYSIS_BATCH_SIZE = 5;
const MAX_ADS_TO_ANALYZE_PER_REQUEST = 25;
const AI_BUDGET_MS = 10000;

async function ensureProjectAdsAnalyzed(projectId: string, orgId: string): Promise<{
  totalAdsCount: number;
  analyzedAdsCount: number;
  newlyAnalyzedCount: number;
}> {
  const admin = createAdminClient();
  const { data: ads, error: adsError } = await admin
    .from('advertisements')
    .select('id, ad_text, headline, cta_text')
    .eq('project_id', projectId)
    .eq('organization_id', orgId)
    .order('created_at', { ascending: false });

  if (adsError || !ads || ads.length === 0) {
    return { totalAdsCount: 0, analyzedAdsCount: 0, newlyAnalyzedCount: 0 };
  }

  const adIds = ads.map((ad) => ad.id);
  const { data: existingAnalyses, error: analysesError } = await admin
    .from('advertisement_analyses')
    .select('advertisement_id')
    .in('advertisement_id', adIds);

  if (analysesError) {
    throw new Error(`Failed to check existing ad analyses: ${analysesError.message}`);
  }

  const analyzedSet = new Set((existingAnalyses || []).map((row) => row.advertisement_id));
  const pendingAds = ads
    .filter((ad) => !analyzedSet.has(ad.id))
    .slice(0, MAX_ADS_TO_ANALYZE_PER_REQUEST);

  let newlyAnalyzedCount = 0;
  let aiExhausted = false;
  const deadline = Date.now() + AI_BUDGET_MS;

  for (let i = 0; i < pendingAds.length; i += ANALYSIS_BATCH_SIZE) {
    const useHeuristicOnly = aiExhausted || Date.now() >= deadline;
    const batch = pendingAds.slice(i, i + ANALYSIS_BATCH_SIZE);
    const settled = await Promise.allSettled(
      batch.map((ad) =>
        analyzeAdvertisement(
          ad.id,
          ad.ad_text ?? null,
          ad.headline ?? null,
          ad.cta_text ?? null,
          orgId,
          useHeuristicOnly
            ? { skipAi: true }
            : { maxRetries: 0, timeoutMs: 5000 }
        )
      )
    );

    for (const outcome of settled) {
      if (outcome.status === 'fulfilled') {
        newlyAnalyzedCount += 1;
        if (outcome.value?.usedFallback) {
          aiExhausted = true;
        }
      }
    }
  }

  return {
    totalAdsCount: ads.length,
    analyzedAdsCount: Math.min(ads.length, analyzedSet.size + newlyAnalyzedCount),
    newlyAnalyzedCount,
  };
}

export async function GET(request: Request) {
  try {
    const rateLimit = await rateLimitRequest(request as unknown as Parameters<typeof rateLimitRequest>[0], 'competitor-ads_patterns_get', RATE_LIMITS.EXPENSIVE);
    if (!rateLimit.success) {
      return NextResponse.json({ error: 'Too Many Requests' }, { status: 429, headers: rateLimit.headers });
    }

    let userId: string;
    let supabase: Awaited<ReturnType<typeof getSessionUser>>['supabase'];
    try {
      const session = await getSessionUser();
      userId = session.user.id;
      supabase = session.supabase;
    } catch {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const projectId = searchParams.get('projectId');
    const orgId = searchParams.get('orgId');

    if (!projectId || !orgId) {
      return NextResponse.json({ error: 'Missing projectId or orgId' }, { status: 400 });
    }

    // Validate project/org access
    await requireOrganizationMember(supabase, userId, orgId);
    await requireProjectOwnership(supabase, projectId, orgId);

    const summary = await ensureProjectAdsAnalyzed(projectId, orgId);
    const patterns = await PatternDetectorService.getPatterns(projectId, orgId);
    const longRunning = await PatternDetectorService.getLongRunningAds(projectId, orgId, 14); // e.g. 14 days minimum

    return NextResponse.json({ 
      patterns,
      longRunning,
      summary
    });

  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('Forbidden')) {
      return NextResponse.json({ error: msg }, { status: 403 });
    }
    if (msg.includes('Unauthorized')) {
      return NextResponse.json({ error: msg }, { status: 401 });
    }
    console.error('Pattern fetch failed:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
