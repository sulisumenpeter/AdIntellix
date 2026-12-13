export interface ExecutiveReportOrg {
  id: string;
  name: string;
}

export interface ExecutiveReportProject {
  id: string;
  name: string;
  description?: string | null;
  created_at?: string;
}

export interface ExecutiveAdItem {
  id: string;
  project_id: string;
  advertiser_name: string | null;
  platform: string | null;
  headline: string | null;
  ad_text: string | null;
  cta_text: string | null;
  is_active: boolean | null;
  start_date: string | null;
  end_date: string | null;
  created_at?: string | null;
}

export interface ExecutivePatternItem {
  pattern_type: string;
  pattern_value: string;
  occurrence_count: number;
  first_observed: string | null;
  last_observed: string | null;
}

export interface ExecutiveFatigueItem {
  advertisement_id: string;
  fatigue_score: number;
  fatigue_status: string;
  signals_detected: string[] | null;
  first_observed_date: string | null;
  latest_observed_date: string | null;
  recommendation: string | null;
  advertiser_name?: string | null;
  ad_text?: string | null;
}

export interface ExecutiveBriefItem {
  id: string;
  project_id: string;
  concept: string | null;
  hook: string | null;
  target_audience: string | null;
  overall_score: number | null;
  hook_score: number | null;
  offer_score: number | null;
  cta_score: number | null;
  recommendations: unknown;
  created_at: string;
}

export interface ExecutiveMatchItem {
  id: string;
  project_id: string;
  destination_url: string;
  overall_score: number;
  hook_alignment: number;
  offer_alignment: number;
  cta_alignment: number;
  messaging_alignment: number;
  mismatches: unknown;
  recommendations: unknown;
  crawled_at: string;
}

export interface ExecutiveSearchTermItem {
  id: string;
  project_id: string;
  search_term: string;
  campaign: string | null;
  impressions: number | null;
  clicks: number | null;
  cost: number | null;
  conversions: number | null;
  classification: string | null;
  waste_indicator: boolean | null;
  suggested_negative_keyword: string | null;
}

export interface ExecutiveIcpRuleItem {
  id: string;
  icp_profile_id: string;
  rule_type: string;
  operator: string;
  value: string;
  weight: number;
}

export interface ExecutiveIcpProfileItem {
  id: string;
  project_id: string;
  name: string;
  industry: string | null;
  company_size: string | null;
  revenue_range: string | null;
  geography: string | null;
  rules: ExecutiveIcpRuleItem[];
}

export interface ExecutiveLeadRow {
  id: string;
  name: string | null;
  email: string | null;
  company: string | null;
  job_title: string | null;
  industry: string | null;
  company_size: string | null;
  revenue: string | null;
  geography: string | null;
  source: string | null;
  overall_score: number;
  qualification_status: string;
  matched_criteria: string[];
  failed_criteria: string[];
  is_scored: boolean;
  created_at?: string | null;
}

export interface ExecutiveSummaryMetrics {
  totalAds: number;
  projectAds: number;
  totalPatterns: number;
  fatigueReports: number;
  fatiguedCount: number;
  warningCount: number;
  healthyCount: number;
  avgFatigueScore: number;
  totalBriefs: number;
  avgBriefScore: number;
  totalMatches: number;
  avgMatchScore: number;
  totalSearchTerms: number;
  wastedTermsCount: number;
  wastedSpend: number;
  googleAdsConnectionsCount: number;
  totalIcpProfiles: number;
  totalIcpRules: number;
  totalLeads: number;
  scoredLeads: number;
  qualifiedLeads: number;
  averageScore: number;
  scoreDistribution: {
    'excellent fit': number;
    'good fit': number;
    'moderate fit': number;
    'poor fit': number;
  };
}

export type ReportScope = 'project' | 'organization';

export interface ExecutiveReportPayload {
  reportRunId: string;
  generatedAt: string;
  scope?: ReportScope;
  organization: ExecutiveReportOrg;
  project: ExecutiveReportProject;
  allProjects: ExecutiveReportProject[];
  ads: ExecutiveAdItem[];
  patterns: ExecutivePatternItem[];
  fatigueReports: ExecutiveFatigueItem[];
  briefs: ExecutiveBriefItem[];
  matches: ExecutiveMatchItem[];
  searchTerms: ExecutiveSearchTermItem[];
  icpProfiles: ExecutiveIcpProfileItem[];
  leads: ExecutiveLeadRow[];
  metrics: ExecutiveSummaryMetrics;
}

export interface RankedLabelCount {
  label: string;
  category?: string;
  count: number;
  sharePct: number;
  displayValue?: string;
  activeCount?: number;
}

export interface MissingFieldStat {
  field: string;
  missingCount: number;
  missingPct: number;
}

export interface ActionPlanRow {
  priority: 'Immediate' | 'Short-Term' | 'Strategic';
  finding: string;
  implication: string;
  action: string;
}

export interface ExecutiveAnalyticsDigest {
  scopeLabel: string;
  reportingPeriodLabel: string;
  overallStatus: {
    badge: 'ACTION REQUIRED' | 'WATCH & OPTIMIZE' | 'HEALTHY POSITION' | 'PARTIAL COVERAGE';
    tone: 'critical' | 'warning' | 'healthy' | 'neutral';
    headline: string;
    narrative: string;
  };
  keyFindings: string[];
  risksAndOpportunities: { kind: 'Risk' | 'Opportunity'; text: string }[];
  immediateDecisions: string[];
  competitive: {
    narrative: string;
    advertiserBreakdown: RankedLabelCount[];
    topMessagesAndOffers: RankedLabelCount[];
    topFindings: string[];
    whatCompetitorsEmphasize: string;
    differentiationOpportunity: string;
  };
  creativeHealth: {
    narrative: string;
    totalEvaluated: number;
    healthyCount: number;
    attentionCount: number;
    fatiguedCount: number;
    healthyPct: number;
    attentionPct: number;
    fatiguedPct: number;
    implication: string;
    recommendedAction: string;
    briefStatusNote: string;
    landingPageStatusNote: string;
    googleAdsStatusNote: string;
  };
  leadQuality: {
    narrative: string;
    totalLeads: number;
    scoredLeads: number;
    unscoredLeads: number;
    highPotentialCount: number;
    moderatePotentialCount: number;
    lowPotentialCount: number;
    highPotentialPct: number;
    moderatePotentialPct: number;
    lowPotentialPct: number;
    missingFields: MissingFieldStat[];
    leadsWithMissingInfo: number;
    lowFitFromMissingDataCount: number;
    lowFitGenuineCount: number;
    profileTraits: string[];
    classificationSummary: string[];
    dataQualityRecommendation: string;
  };
  actionPlan: ActionPlanRow[];
}

export function safeText(val: unknown, fallback = 'Data not available'): string {
  if (val === null || val === undefined) return fallback;
  const cleaned = String(val)
    .replace(/[^\x20-\x7E\u00A0-\u00FF]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.length > 0 ? cleaned : fallback;
}

export function truncateText(text: string, max = 140): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max - 3)}...`;
}

export function fmtDate(val: string | null | undefined): string {
  if (!val) return 'Data not available';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return safeText(val);
  return d.toISOString().slice(0, 10);
}

export function formatStructuredItem(val: unknown): string {
  if (val === null || val === undefined) return '';
  if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') {
    return safeText(val, '');
  }
  if (typeof val === 'object') {
    const obj = val as Record<string, unknown>;
    const field = safeText(obj.field || obj.rule_type || obj.rule || obj.name || obj.category || obj.title, '');
    const op = safeText(obj.operator, '');
    const rawVal = obj.value ?? obj.expected ?? obj.actual_value ?? obj.message ?? obj.description ?? obj.reason;
    const valStr = rawVal === '' ? 'missing' : safeText(rawVal, '');
    if (field && op && valStr) return `${field} ${op} "${valStr}"`;
    if (field && valStr) return `${field}: ${valStr}`;
    if (field) return field;
    const pairs = Object.entries(obj)
      .filter(([k]) => !k.endsWith('_id') && k !== 'id')
      .map(([k, v]) => `${k}=${safeText(v, 'empty')}`);
    return pairs.join(', ');
  }
  return safeText(val, '');
}

function pct(part: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((part / total) * 100);
}

function humanizeFieldName(raw: string): string {
  return raw
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function humanizeCriterion(raw: string): string {
  const cleaned = safeText(raw, '');
  if (!cleaned) return '';
  const match = cleaned.match(/^([a-z_]+)\s+(equals|contains|greater_than|less_than|in)\s+"?([^"]+)"?$/i);
  if (!match) {
    return cleaned.replace(/_/g, ' ');
  }
  const [, fieldRaw, opRaw, value] = match;
  const field = humanizeFieldName(fieldRaw);
  const op = opRaw.toLowerCase();
  if (value.toLowerCase() === 'missing' || value.toLowerCase() === 'empty') {
    return `Missing ${field.toLowerCase()} information`;
  }
  if (op === 'greater_than') return `${field} above ${value}`;
  if (op === 'less_than') return `${field} below ${value}`;
  if (op === 'contains') return `${field} includes "${value}"`;
  return `${field} matches "${value}"`;
}

function computeReportingPeriod(payload: ExecutiveReportPayload): string {
  const timestamps: number[] = [];
  const pushDate = (val: string | null | undefined) => {
    if (!val) return;
    const ms = new Date(val).getTime();
    if (!Number.isNaN(ms)) timestamps.push(ms);
  };

  for (const ad of payload.ads) {
    pushDate(ad.start_date);
    pushDate(ad.end_date);
    pushDate(ad.created_at);
  }
  for (const pat of payload.patterns) {
    pushDate(pat.first_observed);
    pushDate(pat.last_observed);
  }
  for (const f of payload.fatigueReports) {
    pushDate(f.first_observed_date);
    pushDate(f.latest_observed_date);
  }
  for (const b of payload.briefs) pushDate(b.created_at);
  for (const m of payload.matches) pushDate(m.crawled_at);
  for (const l of payload.leads) pushDate(l.created_at);

  const endFallback = fmtDate(payload.generatedAt);
  if (timestamps.length === 0) {
    return `Snapshot as of ${endFallback} (No activity timestamps recorded)`;
  }
  const minDate = new Date(Math.min(...timestamps)).toISOString().slice(0, 10);
  const maxDate = new Date(Math.max(...timestamps)).toISOString().slice(0, 10);
  return minDate === maxDate ? `Observed ${minDate}` : `${minDate} to ${maxDate}`;
}

function buildPatternCategoryLabel(patternType: string): string {
  const lower = patternType.toLowerCase();
  if (lower.includes('hook') || lower.includes('message') || lower.includes('theme')) return 'Message';
  if (lower.includes('offer')) return 'Offer';
  if (lower.includes('cta')) return 'Call to Action';
  return humanizeFieldName(patternType);
}

export function buildExecutiveDigest(payload: ExecutiveReportPayload): ExecutiveAnalyticsDigest {
  const m = payload.metrics;
  const scope: ReportScope = payload.scope === 'organization' ? 'organization' : 'project';
  const scopeLabel =
    scope === 'organization'
      ? `Entire Organization (${safeText(payload.organization.name)} — ${payload.allProjects.length} project(s))`
      : `Project: ${safeText(payload.project.name)} (${safeText(payload.organization.name)})`;
  const reportingPeriodLabel = computeReportingPeriod(payload);

  // --- Competitive Intelligence Analytics ---
  const advertiserCounts = new Map<string, { total: number; active: number }>();
  for (const ad of payload.ads) {
    const name = safeText(ad.advertiser_name, 'Unidentified Advertiser');
    const prev = advertiserCounts.get(name) || { total: 0, active: 0 };
    prev.total += 1;
    if (ad.is_active !== false) prev.active += 1;
    advertiserCounts.set(name, prev);
  }
  const advertiserBreakdown: RankedLabelCount[] = Array.from(advertiserCounts.entries())
    .sort((a, b) => b[1].total - a[1].total)
    .slice(0, 6)
    .map(([label, counts]) => ({
      label,
      count: counts.total,
      activeCount: counts.active,
      sharePct: pct(counts.total, payload.ads.length),
    }));

  const sortedPatterns = [...payload.patterns].sort(
    (a, b) => Number(b.occurrence_count || 0) - Number(a.occurrence_count || 0)
  );
  const maxPatternOcc = sortedPatterns.reduce((acc, p) => Math.max(acc, Number(p.occurrence_count || 0)), 0);
  const topMessagesAndOffers: RankedLabelCount[] = sortedPatterns.slice(0, 6).map((p) => {
    const cnt = Number(p.occurrence_count || 0);
    return {
      label: truncateText(safeText(p.pattern_value, 'Unspecified pattern'), 46),
      category: buildPatternCategoryLabel(safeText(p.pattern_type, 'Message')),
      count: cnt,
      sharePct: maxPatternOcc > 0 ? pct(cnt, maxPatternOcc) : 0,
      displayValue: `${cnt} ${cnt === 1 ? 'ad' : 'ads'}`,
    };
  });

  const activeAdsCount = payload.ads.filter((a) => a.is_active !== false).length;
  const distinctPlatforms = Array.from(
    new Set(payload.ads.map((a) => safeText(a.platform, '')).filter(Boolean).map((p) => p.toUpperCase()))
  );

  let competitiveNarrative = 'Competitor advertising intelligence is data not available for the selected reporting scope.';
  let whatCompetitorsEmphasize = 'Data not available — no recurring competitor messages or offers have been analyzed yet.';
  let differentiationOpportunity = 'Ingest active competitor ads and run creative pattern detection to identify positioning gaps.';
  const competitiveFindings: string[] = [];

  if (payload.ads.length > 0) {
    const topAdv = advertiserBreakdown[0];
    competitiveNarrative =
      `${payload.ads.length} competitor advertisement(s) across ${advertiserBreakdown.length} monitored advertiser(s) are tracked` +
      `${distinctPlatforms.length > 0 ? ` on ${distinctPlatforms.join(', ')}` : ''}. ` +
      (topAdv
        ? `${topAdv.label} accounts for the largest tracked share (${topAdv.count} ad(s), ${topAdv.sharePct}% of observed volume).`
        : '');

    competitiveFindings.push(
      `Observed scope tracks ${payload.ads.length} competitor ad(s) (${activeAdsCount} active) across ${advertiserBreakdown.length} advertiser(s).`
    );
    if (topAdv) {
      competitiveFindings.push(
        `Leading monitored advertiser is ${topAdv.label} with ${topAdv.count} creative(s) (${topAdv.sharePct}% share).`
      );
    }

    if (sortedPatterns.length > 0) {
      const topHooks = sortedPatterns.filter((p) => buildPatternCategoryLabel(p.pattern_type) === 'Message');
      const topOffers = sortedPatterns.filter((p) => buildPatternCategoryLabel(p.pattern_type) === 'Offer');
      const topCtas = sortedPatterns.filter((p) => buildPatternCategoryLabel(p.pattern_type) === 'Call to Action');

      if (topHooks.length > 0) {
        competitiveFindings.push(
          `Most common messaging angle observed: "${truncateText(safeText(topHooks[0].pattern_value), 70)}" (${topHooks[0].occurrence_count} ad(s)).`
        );
      }
      if (topOffers.length > 0) {
        competitiveFindings.push(
          `Most frequent promotional offer: "${truncateText(safeText(topOffers[0].pattern_value), 70)}" (${topOffers[0].occurrence_count} ad(s)).`
        );
      }
      if (topCtas.length > 0) {
        competitiveFindings.push(
          `Primary call to action across competitor ads: "${truncateText(safeText(topCtas[0].pattern_value), 60)}" (${topCtas[0].occurrence_count} ad(s)).`
        );
      }

      const emphasisParts: string[] = [];
      if (topHooks[0]) emphasisParts.push(`core value hooks around "${truncateText(safeText(topHooks[0].pattern_value), 55)}"`);
      if (topOffers[0]) emphasisParts.push(`offers featuring "${truncateText(safeText(topOffers[0].pattern_value), 55)}"`);
      if (topCtas[0]) emphasisParts.push(`calls to action prompting "${truncateText(safeText(topCtas[0].pattern_value), 45)}"`);
      whatCompetitorsEmphasize =
        emphasisParts.length > 0
          ? `Recurring patterns show competitors heavily emphasizing ${emphasisParts.join('; ')}.`
          : 'System pattern detection identified recurring themes across tracked competitor creatives.';

      differentiationOpportunity =
        `Avoid duplicating the dominant "${truncateText(safeText(sortedPatterns[0].pattern_value), 45)}" angle used across ${sortedPatterns[0].occurrence_count} tracked ad(s). ` +
        `Test differentiated positioning supported by concrete customer proof and clear post-click continuity.`;
    } else {
      competitiveFindings.push(
        'Competitor creative pattern extraction has not yet analyzed recurring messaging themes, offers, or calls to action.'
      );
      whatCompetitorsEmphasize =
        'Not yet analyzed — ads are stored in the workspace, but messaging pattern clustering has not been completed.';
      differentiationOpportunity =
        'Run competitor pattern analysis to reveal crowded hooks, offers, and under-used positioning angles.';
    }
  } else {
    competitiveFindings.push('Data not available: no competitor advertisements have been ingested in this scope yet.');
  }

  // --- Creative Health Analytics ---
  const totalEvalCreatives = payload.fatigueReports.length;
  const healthyCount = m.healthyCount;
  const attentionCount = m.warningCount;
  const fatiguedCount = m.fatiguedCount;
  const healthyPct = pct(healthyCount, totalEvalCreatives);
  const attentionPct = pct(attentionCount, totalEvalCreatives);
  const fatiguedPct = pct(fatiguedCount, totalEvalCreatives);

  let creativeNarrative =
    'Creative health has not yet analyzed any tracked advertisements in this reporting scope.';
  let creativeImplication =
    'Without creative lifecycle tracking, marketing teams risk leaving overexposed ads active longer than intended.';
  let creativeNextAction =
    'Run creative lifecycle diagnostics on active ads to establish baseline exposure and refresh priorities.';

  if (totalEvalCreatives > 0) {
    if (fatiguedCount >= healthyCount && fatiguedCount > 0) {
      creativeNarrative =
        `Most evaluated creatives (${fatiguedCount} of ${totalEvalCreatives}, or ${fatiguedPct}%) are flagged for fatigue, with ${attentionCount} requiring attention and ${healthyCount} healthy. ` +
        `This is a system-generated assessment based on available creative lifecycle signals, not confirmation of declining campaign results.`;
      creativeImplication =
        'Prolonged creative exposure can raise acquisition costs and lower audience responsiveness if campaigns rely heavily on repetitive messaging.';
      creativeNextAction =
        'Review campaigns containing fatigued creatives first, validate live conversion rates in connected ad platforms, and prepare fresh creative variants.';
    } else if (fatiguedCount > 0 || attentionCount > 0) {
      creativeNarrative =
        `Of ${totalEvalCreatives} evaluated creative(s), ${healthyCount} (${healthyPct}%) remain healthy, ${attentionCount} (${attentionPct}%) require attention, and ${fatiguedCount} (${fatiguedPct}%) are flagged as fatigued. ` +
        `These flags are system-generated lifecycle indicators rather than verified proof of conversion decline.`;
      creativeImplication =
        'A meaningful share of active assets is approaching refresh thresholds, giving the team lead time to rotate new variations proactively.';
      creativeNextAction =
        'Queue replacement copy and visuals for flagged and warning creatives while keeping top-performing healthy assets live.';
    } else {
      creativeNarrative =
        `All ${totalEvalCreatives} evaluated creative(s) currently appear healthy based on observed creative lifecycle signals. ` +
        `Continue monitoring alongside actual campaign conversion performance.`;
      creativeImplication =
        'Current creative inventory shows low immediate risk of message staleness.';
      creativeNextAction =
        'Maintain current creative rotation cadence and test incremental messaging improvements.';
    }
  }

  const briefStatusNote =
    m.totalBriefs > 0
      ? `Creative Brief Readiness: ${m.totalBriefs} pre-launch brief(s) evaluated with an average readiness score of ${m.avgBriefScore}/100.`
      : 'Creative brief scoring: Not yet analyzed in this scope.';

  const landingPageStatusNote =
    m.totalMatches > 0
      ? `Landing-Page Alignment: ${m.totalMatches} destination audit(s) completed with an average message continuity score of ${m.avgMatchScore}/100.`
      : 'Landing-page message alignment: Not yet analyzed in this scope.';

  const googleAdsStatusNote =
    m.googleAdsConnectionsCount === 0 && m.totalSearchTerms === 0
      ? 'Google Ads intelligence is not yet available because no account is connected.'
      : m.totalSearchTerms === 0
        ? `Google Ads account connected (${m.googleAdsConnectionsCount}), but search-term performance has not yet been analyzed.`
        : `Google Ads Search Intelligence: ${m.totalSearchTerms} search term(s) reviewed; ${m.wastedTermsCount} flagged as non-converting or low-relevance spend ($${m.wastedSpend.toFixed(2)} observed cost).`;

  // --- Lead Quality & Completeness Analytics ---
  const totalLeads = payload.leads.length;
  const scoredLeads = m.scoredLeads;
  const unscoredLeads = Math.max(0, totalLeads - scoredLeads);
  const highPotentialCount = m.scoreDistribution['excellent fit'] + m.scoreDistribution['good fit'];
  const moderatePotentialCount = m.scoreDistribution['moderate fit'];
  const lowPotentialCount = m.scoreDistribution['poor fit'];
  const highPotentialPct = pct(highPotentialCount, totalLeads);
  const moderatePotentialPct = pct(moderatePotentialCount, totalLeads);
  const lowPotentialPct = pct(lowPotentialCount, totalLeads);

  const trackedLeadFields: { label: string; getter: (l: ExecutiveLeadRow) => string | null }[] = [
    { label: 'Company Name', getter: (l) => l.company },
    { label: 'Job Title', getter: (l) => l.job_title },
    { label: 'Industry', getter: (l) => l.industry },
    { label: 'Revenue Tier', getter: (l) => l.revenue },
    { label: 'Geography', getter: (l) => l.geography },
    { label: 'Business Email', getter: (l) => l.email },
  ];

  const missingFields: MissingFieldStat[] = trackedLeadFields.map((f) => {
    const missingCount = payload.leads.filter((l) => !safeText(f.getter(l), '')).length;
    return {
      field: f.label,
      missingCount,
      missingPct: pct(missingCount, totalLeads),
    };
  });

  const isMissingAttrLead = (l: ExecutiveLeadRow) => {
    let missing = 0;
    if (!safeText(l.company, '')) missing += 1;
    if (!safeText(l.job_title, '')) missing += 1;
    if (!safeText(l.industry, '')) missing += 1;
    if (!safeText(l.revenue, '')) missing += 1;
    if (!safeText(l.geography, '')) missing += 1;
    return missing >= 2;
  };

  const leadsWithMissingInfo = payload.leads.filter(isMissingAttrLead).length;
  const lowFitLeads = payload.leads.filter((l) => l.qualification_status === 'poor fit');
  const lowFitFromMissingDataCount = lowFitLeads.filter(
    (l) =>
      !l.is_scored ||
      isMissingAttrLead(l) ||
      l.failed_criteria.some((fc) => /missing|empty/i.test(fc))
  ).length;
  const lowFitGenuineCount = Math.max(0, lowFitLeads.length - lowFitFromMissingDataCount);

  let leadNarrative = 'Lead intelligence is data not available because no leads have been imported in this reporting scope.';
  if (totalLeads > 0) {
    leadNarrative =
      `${totalLeads} lead(s) are tracked in this scope (${scoredLeads} evaluated against target customer criteria` +
      `${unscoredLeads > 0 ? `, ${unscoredLeads} awaiting evaluation` : ''}). ` +
      `${highPotentialCount} (${highPotentialPct}%) qualify as high potential, ${moderatePotentialCount} (${moderatePotentialPct}%) as moderate potential, and ${lowPotentialCount} (${lowPotentialPct}%) as low potential. ` +
      (lowFitFromMissingDataCount > 0
        ? `Importantly, ${lowFitFromMissingDataCount} of ${lowPotentialCount} low-potential lead(s) lack key company or role fields rather than showing confirmed mismatch.`
        : '');
  }

  const profileTraits: string[] = [];
  if (payload.icpProfiles.length === 0) {
    profileTraits.push('Intended customer profile has not yet been configured in this scope.');
  } else {
    for (const prof of payload.icpProfiles.slice(0, 3)) {
      const attrs = [
        prof.industry ? `Industry: ${safeText(prof.industry)}` : '',
        prof.company_size ? `Size: ${safeText(prof.company_size)}` : '',
        prof.revenue_range ? `Revenue: ${safeText(prof.revenue_range)}` : '',
        prof.geography ? `Region: ${safeText(prof.geography)}` : '',
      ].filter(Boolean);
      const ruleHighlights = prof.rules
        .slice(0, 3)
        .map((r) => humanizeCriterion(`${r.rule_type} ${r.operator} "${r.value}"`))
        .filter(Boolean);
      const summaryParts = [...attrs, ...ruleHighlights];
      profileTraits.push(
        `${safeText(prof.name, 'Target Profile')}: ${
          summaryParts.length > 0 ? summaryParts.join(' | ') : 'General qualification criteria configured'
        }`
      );
    }
  }

  const topMatchedCounts = new Map<string, number>();
  const topFailedCounts = new Map<string, number>();
  for (const lead of payload.leads) {
    for (const mc of lead.matched_criteria) {
      const h = humanizeCriterion(mc);
      if (h) topMatchedCounts.set(h, (topMatchedCounts.get(h) || 0) + 1);
    }
    for (const fc of lead.failed_criteria) {
      const h = humanizeCriterion(fc);
      if (h && !/missing|empty/i.test(fc)) topFailedCounts.set(h, (topFailedCounts.get(h) || 0) + 1);
    }
  }
  const topMatched = Array.from(topMatchedCounts.entries()).sort((a, b) => b[1] - a[1]).slice(0, 2);
  const topFailed = Array.from(topFailedCounts.entries()).sort((a, b) => b[1] - a[1]).slice(0, 2);

  const classificationSummary: string[] = [];
  if (totalLeads === 0) {
    classificationSummary.push('No leads evaluated yet — import CRM or campaign leads to measure pipeline fit.');
  } else {
    if (highPotentialCount > 0) {
      classificationSummary.push(
        `High-Potential (${highPotentialCount}): Leads matching core buyer profile traits${
          topMatched.length > 0 ? ` such as ${topMatched.map(([k, v]) => `${k} (${v})`).join(' and ')}` : ''
        }.`
      );
    }
    if (moderatePotentialCount > 0) {
      classificationSummary.push(
        `Moderate-Potential (${moderatePotentialCount}): Partial profile alignment; verify missing firmographics before prioritizing outreach.`
      );
    }
    if (lowPotentialCount > 0) {
      classificationSummary.push(
        `Low-Potential (${lowPotentialCount}): ${lowFitGenuineCount} showed explicit attribute mismatch${
          topFailed.length > 0 ? ` (e.g., ${topFailed.map(([k, v]) => `${k} (${v})`).join(', ')})` : ''
        }, while ${lowFitFromMissingDataCount} could not be verified due to incomplete profile records.`
      );
    }
  }

  const highestMissing = [...missingFields].sort((a, b) => b.missingPct - a.missingPct)[0];
  const dataQualityRecommendation =
    totalLeads === 0
      ? 'Require company, job title, and industry fields on inbound forms once lead capture begins.'
      : leadsWithMissingInfo > 0 && highestMissing
        ? `${leadsWithMissingInfo} of ${totalLeads} lead(s) are missing 2+ profile attributes (most frequently ${highestMissing.field}: ${highestMissing.missingPct}% missing). Enrich CRM records or update lead forms so high-value prospects are not misclassified as low fit.`
        : 'Lead records show strong field completeness, enabling reliable qualification decisions without hidden data blind spots.';

  // --- Prioritized Management Action Plan (Strictly Evidence-Supported) ---
  const actionPlan: ActionPlanRow[] = [];

  if (fatiguedCount > 0) {
    actionPlan.push({
      priority: 'Immediate',
      finding: `${fatiguedCount} of ${totalEvalCreatives} evaluated creative(s) flagged as fatigued (system lifecycle signal).`,
      implication: 'Sustained overexposure increases audience wear-out risk and can erode return on ad spend.',
      action: 'Audit flagged creatives against live conversion metrics and deploy fresh hook/visual variations.',
    });
  }
  if (m.wastedTermsCount > 0) {
    actionPlan.push({
      priority: 'Immediate',
      finding: `${m.wastedTermsCount} paid search term(s) flagged as wasted spend ($${m.wastedSpend.toFixed(2)} observed).`,
      implication: 'Budget is leaking into non-converting or off-strategy search queries.',
      action: 'Review flagged search terms with media managers and add verified negative keywords in Google Ads.',
    });
  }
  if (m.totalMatches > 0 && m.avgMatchScore < 70) {
    actionPlan.push({
      priority: 'Immediate',
      finding: `Landing-page continuity averaged ${m.avgMatchScore}/100 across ${m.totalMatches} audit(s).`,
      implication: 'Disconnects between ad promises and landing pages lower post-click trust and conversion rates.',
      action: 'Align headline, offer, and CTA on audited destination pages to match active ad messaging.',
    });
  }
  if (totalLeads > 0 && lowFitFromMissingDataCount > 0) {
    actionPlan.push({
      priority: 'Short-Term',
      finding: `${lowFitFromMissingDataCount} low-potential lead(s) have incomplete company, title, or firmographic fields.`,
      implication: 'Sales may overlook qualified buyers if incomplete records are treated identically to poor-fit leads.',
      action: 'Add firmographic enrichment or required form fields before routing low-score leads out of sales queues.',
    });
  }
  if (attentionCount > 0) {
    actionPlan.push({
      priority: 'Short-Term',
      finding: `${attentionCount} creative(s) are in the "requiring attention" lifecycle tier.`,
      implication: 'Early rotation avoids sudden performance drops caused by waiting until creatives fatigue completely.',
      action: 'Brief 2–3 fresh creative angles ahead of the next campaign refresh cycle.',
    });
  }
  if (m.totalBriefs > 0 && m.avgBriefScore < 75) {
    actionPlan.push({
      priority: 'Short-Term',
      finding: `Pre-launch creative briefs averaged ${m.avgBriefScore}/100 readiness across ${m.totalBriefs} submission(s).`,
      implication: 'Launching unrefined hooks or unclear CTAs reduces paid media efficiency from day one.',
      action: 'Require brief revisions on hook clarity and offer specificity before production spend.',
    });
  }
  if (m.googleAdsConnectionsCount === 0) {
    actionPlan.push({
      priority: 'Short-Term',
      finding: 'No read-only Google Ads account is connected in this scope.',
      implication: 'Management lacks live search-term spend waste visibility and cannot tie fatigue indicators to conversion trends.',
      action: 'Connect read-only Google Ads reporting access so spend efficiency and conversion impact appear automatically.',
    });
  }
  if (payload.ads.length > 0 && sortedPatterns.length > 0) {
    actionPlan.push({
      priority: 'Strategic',
      finding: `Competitors concentrate heavily on "${truncateText(safeText(sortedPatterns[0].pattern_value), 48)}".`,
      implication: 'Using identical claims in crowded feeds weakens brand differentiation and raises click costs.',
      action: 'Position upcoming campaigns around proof-backed differentiators under-represented in competitor copy.',
    });
  }
  if (highPotentialCount > 0) {
    actionPlan.push({
      priority: 'Strategic',
      finding: `${highPotentialCount} lead(s) (${highPotentialPct}%) matched high-potential target customer criteria.`,
      implication: 'Concentrating budget on channels delivering these profiles increases qualified pipeline velocity.',
      action: 'Review acquisition sources of high-potential leads and expand budget toward top-converting segments.',
    });
  }
  if (actionPlan.length === 0) {
    actionPlan.push({
      priority: 'Immediate',
      finding: 'Workspace intelligence coverage is still in initial setup.',
      implication: 'Leadership needs baseline competitor, creative, and lead data before committing campaign budget shifts.',
      action: 'Complete initial competitor ad tracking, creative health checks, and lead imports before the next review cycle.',
    });
  }

  // --- Executive Status, Findings, Risks/Opportunities & Decisions (Page 1) ---
  const activeModulesCount =
    (payload.ads.length > 0 ? 1 : 0) +
    (totalEvalCreatives > 0 ? 1 : 0) +
    (totalLeads > 0 ? 1 : 0) +
    (m.totalSearchTerms > 0 ? 1 : 0);

  let overallStatus: ExecutiveAnalyticsDigest['overallStatus'];
  if (activeModulesCount === 0) {
    overallStatus = {
      badge: 'PARTIAL COVERAGE',
      tone: 'neutral',
      headline: 'Intelligence modules are still being populated for this reporting scope.',
      narrative:
        'AdIntellix has minimal operational records in this scope right now. Connect data sources or run initial analyses so leadership receives complete competitive, creative, and pipeline benchmarks.',
    };
  } else if (fatiguedPct >= 50 || m.wastedSpend > 0 || (m.totalMatches > 0 && m.avgMatchScore < 65)) {
    overallStatus = {
      badge: 'ACTION REQUIRED',
      tone: 'critical',
      headline: 'Priority creative refresh and efficiency actions identified.',
      narrative:
        `Observed intelligence highlights ${fatiguedCount > 0 ? `${fatiguedCount} fatigued creative(s) (system lifecycle signal)` : 'priority optimization areas'}` +
        `${m.wastedTermsCount > 0 ? ` and $${m.wastedSpend.toFixed(2)} in flagged paid search waste` : ''}. ` +
        `Addressing these items protects acquisition efficiency without disrupting healthy campaigns.`,
    };
  } else if (attentionCount > 0 || leadsWithMissingInfo > 0 || activeModulesCount < 3) {
    overallStatus = {
      badge: 'WATCH & OPTIMIZE',
      tone: 'warning',
      headline: 'Core marketing signals are active, with targeted opportunities to sharpen creative readiness and data quality.',
      narrative:
        'Monitored channels show actionable competitive and lead signals alongside incomplete data areas that should be tightened before scaling spend.',
    };
  } else {
    overallStatus = {
      badge: 'HEALTHY POSITION',
      tone: 'healthy',
      headline: 'Creative health, competitive visibility, and lead qualification indicators are in a stable position.',
      narrative:
        'Observed signals show balanced creative rotation and strong pipeline alignment across evaluated modules.',
    };
  }

  const keyFindings: string[] = [];
  if (payload.ads.length > 0) {
    keyFindings.push(
      `Observed Fact — Competitive Landscape: Monitoring ${payload.ads.length} competitor ad(s) across ${advertiserBreakdown.length} advertiser(s); ${
        sortedPatterns[0]
          ? `top recurring theme is "${truncateText(safeText(sortedPatterns[0].pattern_value), 48)}"`
          : 'creative message clustering pending'
      }.`
    );
  } else {
    keyFindings.push('Competitive Landscape: Data not available — no competitor ads tracked in this scope yet.');
  }

  if (totalEvalCreatives > 0) {
    keyFindings.push(
      `System Assessment — Creative Health: ${fatiguedCount} fatigued, ${attentionCount} attention, ${healthyCount} healthy (${totalEvalCreatives} scored; lifecycle signal only).`
    );
  } else {
    keyFindings.push('Creative Health: Not yet analyzed — no creatives have lifecycle scores recorded.');
  }

  if (totalLeads > 0) {
    keyFindings.push(
      `Observed Fact — Audience & Lead Quality: ${highPotentialCount} of ${totalLeads} lead(s) (${highPotentialPct}%) qualify as high potential; ${lowPotentialCount} scored low potential${
        lowFitFromMissingDataCount > 0 ? ` (${lowFitFromMissingDataCount} impacted by missing profile info)` : ''
      }.`
    );
  } else {
    keyFindings.push('Audience & Lead Quality: Data not available — no leads imported in this scope.');
  }

  keyFindings.push(`Paid Search & Conversion Readiness: ${googleAdsStatusNote}`);
  if (m.totalBriefs > 0 || m.totalMatches > 0) {
    keyFindings.push(`Pre-Launch & Post-Click Quality: ${briefStatusNote} ${landingPageStatusNote}`);
  }

  const risksAndOpportunities: { kind: 'Risk' | 'Opportunity'; text: string }[] = [];
  if (fatiguedCount > 0) {
    risksAndOpportunities.push({
      kind: 'Risk',
      text: `${fatiguedCount} fatigued creative(s) risk audience wear-out and rising acquisition costs if left unrefreshed.`,
    });
  }
  if (lowFitFromMissingDataCount > 0) {
    risksAndOpportunities.push({
      kind: 'Risk',
      text: `${lowFitFromMissingDataCount} lead(s) classified as low potential lack complete firmographics, risking missed sales opportunities.`,
    });
  } else if (m.googleAdsConnectionsCount === 0) {
    risksAndOpportunities.push({
      kind: 'Risk',
      text: 'Without a connected Google Ads account, creative fatigue flags cannot be cross-checked against live conversion trends.',
    });
  }
  if (payload.ads.length > 0 && sortedPatterns.length > 0) {
    risksAndOpportunities.push({
      kind: 'Opportunity',
      text: `Competitors cluster around "${truncateText(safeText(sortedPatterns[0].pattern_value), 42)}", leaving space for differentiated proof-led messaging.`,
    });
  } else if (highPotentialCount > 0) {
    risksAndOpportunities.push({
      kind: 'Opportunity',
      text: `${highPotentialCount} high-potential lead(s) demonstrate clear target buyer demand ready for sales follow-up.`,
    });
  }
  while (risksAndOpportunities.length < 3) {
    if (risksAndOpportunities.length === 1) {
      risksAndOpportunities.push({
        kind: 'Opportunity',
        text: 'Use pre-launch brief scoring and landing-page checks together to lift campaign readiness before scaling budget.',
      });
    } else {
      risksAndOpportunities.push({
        kind: 'Opportunity',
        text: 'Standardize inbound lead capture fields to improve automated pipeline prioritization accuracy.',
      });
    }
  }

  const immediateDecisions = actionPlan.slice(0, 3).map((row) => `${row.priority}: ${row.action}`);

  return {
    scopeLabel,
    reportingPeriodLabel,
    overallStatus,
    keyFindings: keyFindings.slice(0, 5),
    risksAndOpportunities: risksAndOpportunities.slice(0, 3),
    immediateDecisions,
    competitive: {
      narrative: competitiveNarrative,
      advertiserBreakdown,
      topMessagesAndOffers,
      topFindings: competitiveFindings.slice(0, 5),
      whatCompetitorsEmphasize,
      differentiationOpportunity,
    },
    creativeHealth: {
      narrative: creativeNarrative,
      totalEvaluated: totalEvalCreatives,
      healthyCount,
      attentionCount,
      fatiguedCount,
      healthyPct,
      attentionPct,
      fatiguedPct,
      implication: creativeImplication,
      recommendedAction: creativeNextAction,
      briefStatusNote,
      landingPageStatusNote,
      googleAdsStatusNote,
    },
    leadQuality: {
      narrative: leadNarrative,
      totalLeads,
      scoredLeads,
      unscoredLeads,
      highPotentialCount,
      moderatePotentialCount,
      lowPotentialCount,
      highPotentialPct,
      moderatePotentialPct,
      lowPotentialPct,
      missingFields,
      leadsWithMissingInfo,
      lowFitFromMissingDataCount,
      lowFitGenuineCount,
      profileTraits,
      classificationSummary,
      dataQualityRecommendation,
    },
    actionPlan: actionPlan.slice(0, 9),
  };
}
