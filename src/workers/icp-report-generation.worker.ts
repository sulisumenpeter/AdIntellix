import { logger } from '../lib/observability/logger';
import { z } from 'zod';
import { createClient } from '@supabase/supabase-js';
import { env } from '../lib/env';
import { sanitizeCsvCell } from '../lib/security/sanitize';
import {
  buildExecutiveDigest,
  formatStructuredItem,
  generateExecutiveAppendixPdf,
  generateExecutiveReportPdf,
  type ExecutiveAdItem,
  type ExecutiveBriefItem,
  type ExecutiveFatigueItem,
  type ExecutiveIcpProfileItem,
  type ExecutiveIcpRuleItem,
  type ExecutiveLeadRow,
  type ExecutiveMatchItem,
  type ExecutivePatternItem,
  type ExecutiveReportPayload,
  type ExecutiveSearchTermItem,
  type ExecutiveSummaryMetrics,
  type ReportScope,
} from '../lib/reports/executive-pdf-builder';

const supabase = createClient(
  env.NEXT_PUBLIC_SUPABASE_URL!,
  env.SUPABASE_SERVICE_ROLE_KEY!
);

export const IcpReportGenJobSchema = z.object({
  reportRunId: z.string().uuid(),
  organizationId: z.string().uuid(),
  projectId: z.string().uuid(),
  scope: z.enum(['project', 'organization']).optional(),
});

function csvEscape(value: unknown): string {
  return sanitizeCsvCell(value);
}

function toCriteriaList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => formatStructuredItem(item)).filter(Boolean);
}

export async function processReportGeneration(jobId: string, rawData: unknown) {
  try {
    const parseResult = IcpReportGenJobSchema.safeParse(rawData);
    if (!parseResult.success) throw new Error('Invalid job payload');
    const data = parseResult.data;
    const { reportRunId, organizationId, projectId } = data;

    // 1. Fetch Report Metadata and Verify Ownership
    const { data: reportData, error: reportErr } = await supabase
      .from('report_runs')
      .select('*')
      .eq('id', reportRunId)
      .eq('organization_id', organizationId)
      .single();

    if (reportErr || !reportData) throw new Error(`Report not found or unauthorized: ${reportErr?.message}`);

    // Idempotency check
    if (reportData.status === 'completed') {
      logger.info(`Report ${reportRunId} already completed, skipping`);
      return { success: true, status: 'skipped' };
    }

    const storedScope = (reportData.data as Record<string, unknown> | null)?.scope;
    const scope: ReportScope =
      data.scope === 'organization' || storedScope === 'organization'
        ? 'organization'
        : 'project';

    const scopeFilter =
      scope === 'project'
        ? { organization_id: organizationId, project_id: projectId }
        : { organization_id: organizationId };

    // 2. Fetch workspace intelligence respecting the selected reporting scope (project vs. organization)
    const [
      orgRes,
      projectsRes,
      adsRes,
      fatigueRes,
      briefsRes,
      matchesRes,
      termsRes,
      connectionsRes,
      profilesRes,
      leadsRes,
    ] = await Promise.all([
      supabase.from('organizations').select('id, name').eq('id', organizationId).maybeSingle(),
      supabase.from('projects').select('id, name, description, created_at').eq('organization_id', organizationId).order('created_at', { ascending: false }),
      supabase.from('advertisements').select('id, project_id, advertiser_name, platform, headline, ad_text, cta_text, is_active, start_date, end_date, created_at').match(scopeFilter).order('created_at', { ascending: false }).limit(150),
      supabase.from('ad_fatigue_reports').select('advertisement_id, fatigue_score, fatigue_status, signals_detected, first_observed_date, latest_observed_date, recommendation, advertisements(project_id, advertiser_name, ad_text)').eq('organization_id', organizationId).order('fatigue_score', { ascending: false }).limit(100),
      supabase.from('creative_briefs').select('id, project_id, concept, hook, target_audience, overall_score, hook_score, offer_score, cta_score, recommendations, created_at').match(scopeFilter).order('created_at', { ascending: false }).limit(75),
      supabase.from('ad_to_landing_page_matches').select('id, project_id, destination_url, overall_score, hook_alignment, offer_alignment, cta_alignment, messaging_alignment, mismatches, recommendations, crawled_at').match(scopeFilter).order('crawled_at', { ascending: false }).limit(75),
      supabase.from('google_ads_search_terms').select('id, project_id, search_term, campaign, impressions, clicks, cost, conversions, classification, waste_indicator, suggested_negative_keyword').match(scopeFilter).order('cost', { ascending: false }).limit(100),
      supabase.from('google_ads_connections').select('id', { count: 'exact', head: true }).match(scopeFilter),
      supabase.from('icp_profiles').select('id, project_id, name, industry, company_size, revenue_range, geography').match(scopeFilter).order('created_at', { ascending: false }),
      supabase.from('leads').select('id, project_id, icp_profile_id, name, email, company, job_title, industry, company_size, revenue, geography, source, created_at').match(scopeFilter).order('created_at', { ascending: false }),
    ]);

    const allProjects = projectsRes.data || [];
    const activeProject = allProjects.find((p) => p.id === projectId) || {
      id: projectId,
      name: `Project ${projectId.slice(0, 8)}`,
      description: null,
    };
    const organization = orgRes.data || { id: organizationId, name: 'Organization Workspace' };

    const ads = (adsRes.data || []) as ExecutiveAdItem[];
    const projectIdsWithAds = Array.from(new Set(ads.map((a) => a.project_id).filter(Boolean)));
    const patternTargetProjects =
      scope === 'project'
        ? [projectId]
        : projectIdsWithAds.length > 0
          ? projectIdsWithAds
          : [projectId];

    const patternResults = await Promise.all(
      patternTargetProjects.map((pid) =>
        supabase.rpc('get_ad_patterns', { p_project_id: pid, p_org_id: organizationId })
      )
    );
    const patternMap = new Map<string, ExecutivePatternItem>();
    for (const pr of patternResults) {
      for (const row of ((pr.data || []) as ExecutivePatternItem[])) {
        const key = `${row.pattern_type}:${row.pattern_value}`;
        const existing = patternMap.get(key);
        if (!existing) {
          patternMap.set(key, { ...row });
        } else {
          existing.occurrence_count = Number(existing.occurrence_count || 0) + Number(row.occurrence_count || 0);
        }
      }
    }
    const patterns = Array.from(patternMap.values()).sort(
      (a, b) => Number(b.occurrence_count || 0) - Number(a.occurrence_count || 0)
    );

    const fatigueReports: ExecutiveFatigueItem[] = (fatigueRes.data || [])
      .filter((row: Record<string, unknown>) => {
        if (scope !== 'project') return true;
        const adRel = row.advertisements as { project_id?: string | null } | null;
        return adRel?.project_id === projectId;
      })
      .map((row: Record<string, unknown>) => {
        const adRel = row.advertisements as { advertiser_name?: string | null; ad_text?: string | null } | null;
        return {
          advertisement_id: String(row.advertisement_id || ''),
          fatigue_score: Number(row.fatigue_score || 0),
          fatigue_status: String(row.fatigue_status || 'healthy'),
          signals_detected: Array.isArray(row.signals_detected) ? row.signals_detected.map(String) : [],
          first_observed_date: row.first_observed_date ? String(row.first_observed_date) : null,
          latest_observed_date: row.latest_observed_date ? String(row.latest_observed_date) : null,
          recommendation: row.recommendation ? String(row.recommendation) : null,
          advertiser_name: adRel?.advertiser_name ?? null,
          ad_text: adRel?.ad_text ?? null,
        };
      });

    const briefs = (briefsRes.data || []) as ExecutiveBriefItem[];
    const matches = (matchesRes.data || []) as ExecutiveMatchItem[];
    const searchTerms = (termsRes.data || []) as ExecutiveSearchTermItem[];

    const rawProfiles = profilesRes.data || [];
    const profileIds = rawProfiles.map((p) => p.id);
    const rulesRes = profileIds.length > 0
      ? await supabase.from('icp_rules').select('id, icp_profile_id, rule_type, operator, value, weight').in('icp_profile_id', profileIds)
      : { data: [] };
    const rulesList = (rulesRes.data || []) as ExecutiveIcpRuleItem[];
    const icpProfiles: ExecutiveIcpProfileItem[] = rawProfiles.map((prof) => ({
      ...prof,
      rules: rulesList.filter((r) => r.icp_profile_id === prof.id),
    }));

    // Fetch lead_scores for project leads
    const projectLeads = leadsRes.data || [];
    const projectLeadIds = projectLeads.map((l) => l.id);
    const leadScoresRes = projectLeadIds.length > 0
      ? await supabase
        .from('lead_scores')
        .select('lead_id, icp_profile_id, overall_score, qualification_status, matched_criteria, failed_criteria, scored_at')
        .in('lead_id', projectLeadIds)
        .order('scored_at', { ascending: false })
      : { data: [] };

    if ('error' in leadScoresRes && leadScoresRes.error) {
      throw new Error(`Scores not found: ${leadScoresRes.error.message}`);
    }

    const latestScoreByLeadId = new Map<string, Record<string, unknown>>();
    for (const sc of ((leadScoresRes.data || []) as Record<string, unknown>[])) {
      const lid = String(sc.lead_id);
      if (!latestScoreByLeadId.has(lid)) {
        latestScoreByLeadId.set(lid, sc);
      }
    }

    const leads: ExecutiveLeadRow[] = projectLeads.map((l: Record<string, unknown>) => {
      const sc = latestScoreByLeadId.get(String(l.id));
      return {
        id: String(l.id),
        name: l.name ? String(l.name) : null,
        email: l.email ? String(l.email) : null,
        company: l.company ? String(l.company) : null,
        job_title: l.job_title ? String(l.job_title) : null,
        industry: l.industry ? String(l.industry) : null,
        company_size: l.company_size ? String(l.company_size) : null,
        revenue: l.revenue ? String(l.revenue) : null,
        geography: l.geography ? String(l.geography) : null,
        source: l.source ? String(l.source) : null,
        overall_score: sc ? Number(sc.overall_score || 0) : 0,
        qualification_status: sc ? String(sc.qualification_status || 'poor fit') : 'poor fit',
        matched_criteria: sc ? toCriteriaList(sc.matched_criteria) : [],
        failed_criteria: sc ? toCriteriaList(sc.failed_criteria) : [],
        is_scored: Boolean(sc),
        created_at: l.created_at ? String(l.created_at) : null,
      };
    });

    const totalLeads = leads.length;
    const scoredLeadsList = leads.filter((l) => l.is_scored);
    const sumScore = scoredLeadsList.reduce((acc, l) => acc + l.overall_score, 0);
    const qualifiedLeads = leads.filter((l) => ['excellent fit', 'good fit'].includes(l.qualification_status)).length;
    const averageScore = scoredLeadsList.length > 0 ? Math.round(sumScore / scoredLeadsList.length) : 0;

    const scoreDistribution = {
      'excellent fit': leads.filter((l) => l.qualification_status === 'excellent fit').length,
      'good fit': leads.filter((l) => l.qualification_status === 'good fit').length,
      'moderate fit': leads.filter((l) => l.qualification_status === 'moderate fit').length,
      'poor fit': leads.filter((l) => l.qualification_status === 'poor fit').length,
    };

    const fatiguedCount = fatigueReports.filter((f) => f.fatigue_status === 'fatigued').length;
    const warningCount = fatigueReports.filter((f) => f.fatigue_status === 'warning').length;
    const healthyCount = fatigueReports.filter((f) => f.fatigue_status === 'healthy').length;
    const avgFatigueScore = fatigueReports.length > 0
      ? Math.round(fatigueReports.reduce((acc, f) => acc + f.fatigue_score, 0) / fatigueReports.length)
      : 0;

    const scoredBriefs = briefs.filter((b) => b.overall_score !== null);
    const avgBriefScore = scoredBriefs.length > 0
      ? Math.round(scoredBriefs.reduce((acc, b) => acc + Number(b.overall_score || 0), 0) / scoredBriefs.length)
      : 0;

    const avgMatchScore = matches.length > 0
      ? Math.round(matches.reduce((acc, m) => acc + Number(m.overall_score || 0), 0) / matches.length)
      : 0;

    const wastedTerms = searchTerms.filter((t) => Boolean(t.waste_indicator));
    const wastedSpend = wastedTerms.reduce((acc, t) => acc + Number(t.cost || 0), 0);

    const metrics: ExecutiveSummaryMetrics = {
      totalAds: ads.length,
      projectAds: ads.filter((a) => a.project_id === projectId).length,
      totalPatterns: patterns.length,
      fatigueReports: fatigueReports.length,
      fatiguedCount,
      warningCount,
      healthyCount,
      avgFatigueScore,
      totalBriefs: briefs.length,
      avgBriefScore,
      totalMatches: matches.length,
      avgMatchScore,
      totalSearchTerms: searchTerms.length,
      wastedTermsCount: wastedTerms.length,
      wastedSpend,
      googleAdsConnectionsCount: connectionsRes.count || 0,
      totalIcpProfiles: icpProfiles.length,
      totalIcpRules: rulesList.length,
      totalLeads,
      scoredLeads: scoredLeadsList.length,
      qualifiedLeads,
      averageScore,
      scoreDistribution,
    };

    const aggregatedData = {
      scope,
      totalLeads,
      scoredLeads: scoredLeadsList.length,
      averageScore,
      qualifiedLeads,
      scoreDistribution,
      executiveSummary: metrics,
      projectName: activeProject.name,
      organizationName: organization.name,
    };

    let csv_export = null;
    let pdf_export_base64 = null;
    let appendix_pdf_base64 = null;
    let reportingPeriodLabel: string | null = null;

    if (reportData.report_type === 'csv') {
      const csvHeader = 'Name,Email,Company,Job Title,Industry,Revenue,Geography,Source,Score,Status,Matched Criteria,Failed Criteria\n';
      const csvRows = leads
        .map((l) =>
          [
            csvEscape(l.name || ''),
            csvEscape(l.email || ''),
            csvEscape(l.company || ''),
            csvEscape(l.job_title || ''),
            csvEscape(l.industry || ''),
            csvEscape(l.revenue || ''),
            csvEscape(l.geography || ''),
            csvEscape(l.source || ''),
            l.overall_score,
            csvEscape(l.qualification_status),
            csvEscape(l.matched_criteria.join('; ')),
            csvEscape(l.failed_criteria.join('; ')),
          ].join(',')
        )
        .join('\n');
      csv_export = csvHeader + csvRows;
    }

    if (reportData.report_type === 'pdf') {
      const payload: ExecutiveReportPayload = {
        reportRunId,
        generatedAt: new Date().toISOString(),
        scope,
        organization,
        project: activeProject,
        allProjects,
        ads,
        patterns,
        fatigueReports,
        briefs,
        matches,
        searchTerms,
        icpProfiles,
        leads,
        metrics,
      };
      reportingPeriodLabel = buildExecutiveDigest(payload).reportingPeriodLabel;
      pdf_export_base64 = generateExecutiveReportPdf(payload);
      appendix_pdf_base64 = generateExecutiveAppendixPdf(payload);
    }

    // 3. Mark report as completed
    const { error: updateErr } = await supabase
      .from('report_runs')
      .update({
        status: 'completed',
        data: {
          ...aggregatedData,
          reportingPeriodLabel,
          csv_export,
          pdf_export_base64,
          appendix_pdf_base64,
        },
        updated_at: new Date().toISOString()
      })
      .eq('id', reportRunId);

    if (updateErr) throw new Error(`Failed to update report: ${updateErr.message}`);

    logger.info(`Executive report generation completed for report ${reportRunId}`);
    return { success: true };
  } catch (error) {
    logger.error('Report generation failed', { error, jobId });
    throw error;
  }
}
