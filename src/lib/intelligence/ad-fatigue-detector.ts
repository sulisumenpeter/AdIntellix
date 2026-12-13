import { createAdminClient } from '../supabase/admin';
import { logger } from '../observability/logger';

export interface FatigueResult {
  fatigueScore: number;
  fatigueStatus: 'healthy' | 'warning' | 'fatigued';
  signalsDetected: string[];
  firstObservedDate: string;
  latestObservedDate: string;
  recommendation: string;
}

export async function detectAdFatigue(
  organizationId: string,
  advertisementId: string
): Promise<FatigueResult> {
  const supabase = createAdminClient();

  // Get ad details
  const { data: ad, error: adError } = await supabase
    .from('advertisements')
    .select('start_date, end_date, is_active, created_at')
    .eq('id', advertisementId)
    .eq('organization_id', organizationId)
    .single();

  if (adError || !ad) {
    throw new Error(`Failed to fetch advertisement: ${adError?.message}`);
  }

  // Get observations
  const { data: obs, error: obsError } = await supabase
    .from('advertisement_observations')
    .select('observation_date, status')
    .eq('advertisement_id', advertisementId)
    .order('observation_date', { ascending: true });

  if (obsError) {
    throw new Error(`Failed to fetch observations: ${obsError.message}`);
  }

  const signalsDetected: string[] = [];
  let score = 0;

  // Determine dates
  const firstDateStr = ad.start_date || (obs && obs.length > 0 ? obs[0].observation_date : ad.created_at);
  const latestDateStr = ad.end_date || (obs && obs.length > 0 ? obs[obs.length - 1].observation_date : new Date().toISOString());

  const firstObservedDate = new Date(firstDateStr);
  const latestObservedDate = new Date(latestDateStr);

  const ageInDays = Math.max(0, Math.floor((latestObservedDate.getTime() - firstObservedDate.getTime()) / (1000 * 3600 * 24)));
  
  if (ageInDays > 30) {
    signalsDetected.push(`Ad is relatively old (${ageInDays} days).`);
    score += Math.min(30, ageInDays); // max +30 to score
  }

  if (ageInDays > 90) {
    signalsDetected.push(`Ad has been running for a very long time (>90 days). High risk of creative fatigue.`);
    score += 40;
  }

  // Active duration analysis
  if (!ad.is_active) {
    signalsDetected.push(`Ad is currently inactive.`);
    // Inactive ad isn't necessarily "fatigued" currently hurting spend, but it could have been turned off due to fatigue
    score += 10;
  }

  // Check observation frequency/changes
  const activeObs = obs?.filter(o => o.status === 'active') || [];
  if (activeObs.length > 0 && ageInDays > 14) {
    const frequency = activeObs.length / ageInDays;
    if (frequency > 0.8) {
       signalsDetected.push(`Consistently active over the observed period.`);
    }
  }

  if (signalsDetected.length === 0) {
    signalsDetected.push(`Fresh creative lifecycle (${ageInDays} ${ageInDays === 1 ? 'day' : 'days'} observed, currently active).`);
  }

  let fatigueStatus: 'healthy' | 'warning' | 'fatigued' = 'healthy';
  let recommendation = 'Creative is fresh or stable. Keep monitoring.';

  // Normalize score to 0-100
  score = Math.min(100, Math.max(0, score));

  if (score >= 70) {
    fatigueStatus = 'fatigued';
    recommendation = 'Creative is likely fatigued due to age. Consider launching fresh creative variations.';
  } else if (score >= 40) {
    fatigueStatus = 'warning';
    recommendation = 'Creative age is increasing. Prepare new creative concepts to prevent performance drop.';
  }

  return {
    fatigueScore: score,
    fatigueStatus,
    signalsDetected,
    firstObservedDate: firstObservedDate.toISOString().split('T')[0],
    latestObservedDate: latestObservedDate.toISOString().split('T')[0],
    recommendation
  };
}

export async function processFatigueDetection(
  organizationId: string,
  advertisementId: string
) {
  const result = await detectAdFatigue(organizationId, advertisementId);
  const supabase = createAdminClient();

  const { error } = await supabase
    .from('ad_fatigue_reports')
    .upsert({
      organization_id: organizationId,
      advertisement_id: advertisementId,
      fatigue_score: result.fatigueScore,
      fatigue_status: result.fatigueStatus,
      signals_detected: result.signalsDetected,
      first_observed_date: result.firstObservedDate,
      latest_observed_date: result.latestObservedDate,
      recommendation: result.recommendation
    }, { onConflict: 'advertisement_id' });

  if (error) {
    logger.error(`Failed to upsert ad_fatigue_reports: ${error.message}`);
    throw error;
  }

  return result;
}

const FATIGUE_BATCH_SIZE = 10;
const MAX_FATIGUE_ADS_PER_RUN = 50;

export async function ensureOrgFatigueReports(
  organizationId: string,
  forceRefresh = false
): Promise<{ totalAds: number; generatedCount: number }> {
  const supabase = createAdminClient();
  const { data: ads, error: adsError } = await supabase
    .from('advertisements')
    .select('id')
    .eq('organization_id', organizationId)
    .order('created_at', { ascending: false })
    .limit(MAX_FATIGUE_ADS_PER_RUN);

  if (adsError || !ads || ads.length === 0) {
    return { totalAds: 0, generatedCount: 0 };
  }

  let targetAdIds = ads.map((ad) => ad.id);

  if (!forceRefresh) {
    const { data: existing, error: existingError } = await supabase
      .from('ad_fatigue_reports')
      .select('advertisement_id')
      .eq('organization_id', organizationId)
      .in('advertisement_id', targetAdIds);

    if (existingError) {
      throw new Error(`Failed to check existing fatigue reports: ${existingError.message}`);
    }

    const existingSet = new Set((existing || []).map((row) => row.advertisement_id));
    targetAdIds = targetAdIds.filter((id) => !existingSet.has(id));
  }

  let generatedCount = 0;
  for (let i = 0; i < targetAdIds.length; i += FATIGUE_BATCH_SIZE) {
    const batch = targetAdIds.slice(i, i + FATIGUE_BATCH_SIZE);
    const settled = await Promise.allSettled(
      batch.map((adId) => processFatigueDetection(organizationId, adId))
    );
    generatedCount += settled.filter((r) => r.status === 'fulfilled').length;
  }

  return { totalAds: ads.length, generatedCount };
}
