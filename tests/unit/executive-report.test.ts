import { describe, it, expect } from 'vitest';
import {
  buildExecutiveDigest,
  generateExecutiveAppendixPdf,
  generateExecutiveReportPdf,
  type ExecutiveReportPayload,
} from '../../src/lib/reports/executive-pdf-builder';

function createBasePayload(overrides: Partial<ExecutiveReportPayload> = {}): ExecutiveReportPayload {
  return {
    reportRunId: '11111111-1111-1111-1111-111111111111',
    generatedAt: '2026-12-07T12:00:00.000Z',
    scope: 'project',
    organization: { id: '22222222-2222-2222-2222-222222222222', name: 'Acme Marketing' },
    project: { id: '33333333-3333-3333-3333-333333333333', name: 'Q4 Growth' },
    allProjects: [{ id: '33333333-3333-3333-3333-333333333333', name: 'Q4 Growth' }],
    ads: [],
    patterns: [],
    fatigueReports: [],
    briefs: [],
    matches: [],
    searchTerms: [],
    icpProfiles: [],
    leads: [],
    metrics: {
      totalAds: 0,
      projectAds: 0,
      totalPatterns: 0,
      fatigueReports: 0,
      fatiguedCount: 0,
      warningCount: 0,
      healthyCount: 0,
      avgFatigueScore: 0,
      totalBriefs: 0,
      avgBriefScore: 0,
      totalMatches: 0,
      avgMatchScore: 0,
      totalSearchTerms: 0,
      wastedTermsCount: 0,
      wastedSpend: 0,
      googleAdsConnectionsCount: 0,
      totalIcpProfiles: 0,
      totalIcpRules: 0,
      totalLeads: 0,
      scoredLeads: 0,
      qualifiedLeads: 0,
      averageScore: 0,
      scoreDistribution: {
        'excellent fit': 0,
        'good fit': 0,
        'moderate fit': 0,
        'poor fit': 0,
      },
    },
    ...overrides,
  };
}

function countPdfPages(dataUri: string): number {
  const base64 = dataUri.split(',')[1] || '';
  const raw = Buffer.from(base64, 'base64').toString('latin1');
  const matches = raw.match(/\/Type\s*\/Page\b/g);
  return matches ? matches.length : 0;
}

describe('Executive C-Suite Report Builder', () => {
  it('explicitly states unavailable and unanalyzed states instead of fabricating data', () => {
    const payload = createBasePayload();
    const digest = buildExecutiveDigest(payload);

    expect(digest.overallStatus.badge).toBe('PARTIAL COVERAGE');
    expect(digest.competitive.narrative.toLowerCase()).toContain('data not available');
    expect(digest.creativeHealth.narrative.toLowerCase()).toContain('not yet analyzed');
    expect(digest.creativeHealth.googleAdsStatusNote).toBe(
      'Google Ads intelligence is not yet available because no account is connected.'
    );
    expect(digest.leadQuality.narrative.toLowerCase()).toContain('data not available');

    const pdfUri = generateExecutiveReportPdf(payload);
    expect(pdfUri.startsWith('data:application/pdf')).toBe(true);
    expect(countPdfPages(pdfUri)).toBe(5);
  });

  it('distinguishes system fatigue signals from conversion declines and separates incomplete leads', () => {
    const payload = createBasePayload({
      scope: 'organization',
      ads: [
        {
          id: 'ad-1',
          project_id: '33333333-3333-3333-3333-333333333333',
          advertiser_name: 'Rival Corp',
          platform: 'meta',
          headline: 'Cut Ad Waste',
          ad_text: 'Save 30% on paid social',
          cta_text: 'Book Demo',
          is_active: true,
          start_date: '2026-11-01',
          end_date: '2026-12-01',
        },
      ],
      patterns: [
        {
          pattern_type: 'hook',
          pattern_value: 'Cut Ad Waste in 14 Days',
          occurrence_count: 5,
          first_observed: '2026-11-01',
          last_observed: '2026-12-01',
        },
      ],
      fatigueReports: [
        {
          advertisement_id: 'ad-1',
          fatigue_score: 82,
          fatigue_status: 'fatigued',
          signals_detected: ['long_running'],
          first_observed_date: '2026-11-01',
          latest_observed_date: '2026-12-01',
          recommendation: 'Refresh copy',
          advertiser_name: 'Rival Corp',
        },
      ],
      leads: [
        {
          id: 'lead-1',
          name: 'Alex',
          email: 'alex@acme.io',
          company: 'Acme',
          job_title: 'CEO',
          industry: 'SaaS',
          company_size: '50-200',
          revenue: '$10M',
          geography: 'US',
          source: 'csv',
          overall_score: 90,
          qualification_status: 'excellent fit',
          matched_criteria: ['job_title contains "CEO"'],
          failed_criteria: [],
          is_scored: true,
        },
        {
          id: 'lead-2',
          name: 'Sam',
          email: null,
          company: null,
          job_title: null,
          industry: null,
          company_size: null,
          revenue: null,
          geography: null,
          source: 'csv',
          overall_score: 10,
          qualification_status: 'poor fit',
          matched_criteria: [],
          failed_criteria: ['industry missing'],
          is_scored: true,
        },
      ],
      metrics: {
        ...createBasePayload().metrics,
        totalAds: 1,
        projectAds: 1,
        totalPatterns: 1,
        fatigueReports: 1,
        fatiguedCount: 1,
        avgFatigueScore: 82,
        totalLeads: 2,
        scoredLeads: 2,
        qualifiedLeads: 1,
        averageScore: 50,
        scoreDistribution: {
          'excellent fit': 1,
          'good fit': 0,
          'moderate fit': 0,
          'poor fit': 1,
        },
      },
    });

    const digest = buildExecutiveDigest(payload);
    expect(digest.scopeLabel).toContain('Entire Organization');
    expect(digest.reportingPeriodLabel).toBe('2026-11-01 to 2026-12-01');
    expect(digest.creativeHealth.narrative).toContain('not confirmation of declining campaign results');
    expect(digest.leadQuality.lowFitFromMissingDataCount).toBe(1);
    expect(digest.leadQuality.lowFitGenuineCount).toBe(0);

    const execPdf = generateExecutiveReportPdf(payload);
    const appendixPdf = generateExecutiveAppendixPdf(payload);
    expect(countPdfPages(execPdf)).toBe(5);
    expect(countPdfPages(appendixPdf)).toBeGreaterThanOrEqual(1);
  });
});
