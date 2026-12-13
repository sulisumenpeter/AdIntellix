'use client';

import { useState, useEffect, useCallback } from 'react';
import { resolveActiveOrgProject } from '@/lib/client/resolve-org-project';

interface FatigueSummary {
  totalReports: number;
  fatiguedCount: number;
  warningCount: number;
  healthyCount: number;
  avgScore: number;
}

interface FatigueReportItem {
  id: string;
  fatigue_score: number;
  fatigue_status: 'healthy' | 'warning' | 'fatigued';
  signals_detected?: string[];
  first_observed_date: string;
  latest_observed_date: string;
  recommendation?: string | null;
  advertisements?: {
    advertiser_name?: string | null;
    ad_text?: string | null;
    headline?: string | null;
    platform?: string | null;
    is_active?: boolean | null;
  } | null;
}

export default function AdFatiguePage() {
  const [reports, setReports] = useState<FatigueReportItem[]>([]);
  const [summary, setSummary] = useState<FatigueSummary | null>(null);
  const [organizationId, setOrganizationId] = useState<string>('');
  const [fetching, setFetching] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchReports = useCallback(async (orgId?: string, refresh = false, allowRecovery = true) => {
    let currentOrgId = orgId || (typeof window !== 'undefined' ? localStorage.getItem('adintelix_org_id') : '') || '';
    setFetching(true);
    setError(null);
    try {
      for (let attempt = 0; attempt < 2; attempt++) {
        const params = new URLSearchParams();
        if (currentOrgId && currentOrgId !== '00000000-0000-0000-0000-000000000000') {
          params.set('organizationId', currentOrgId);
        }
        if (refresh) {
          params.set('refresh', '1');
        }
        const query = params.toString();
        const url = query ? `/api/ad-fatigue?${query}` : '/api/ad-fatigue';

        const res = await fetch(url);
        if (res.ok) {
          const json = await res.json();
          const list = Array.isArray(json?.data) ? json.data : [];
          setReports(list);
          setSummary(json?.summary || null);
          if (json?.organizationId) {
            setOrganizationId(json.organizationId);
          }
          return;
        }

        if ((res.status === 403 || res.status === 404) && allowRecovery && attempt === 0) {
          const resolved = await resolveActiveOrgProject(true);
          if (resolved.organizationId && resolved.organizationId !== currentOrgId) {
            currentOrgId = resolved.organizationId;
            setOrganizationId(currentOrgId);
            continue;
          }
        }

        const errJson = await res.json().catch(() => ({}));
        setError(errJson.error || 'Failed to load fatigue reports');
        return;
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load fatigue reports');
    } finally {
      setFetching(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    resolveActiveOrgProject()
      .then((resolved) => {
        if (!active) return;
        setOrganizationId(resolved.organizationId);
        void fetchReports(resolved.organizationId);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to resolve workspace');
        setFetching(false);
      });
    return () => {
      active = false;
    };
  }, [fetchReports]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-border pb-4">
        <div>
          <h3 className="text-xl font-semibold text-foreground tracking-tight">Ad Fatigue Detection</h3>
          <p className="text-muted-fg mt-0.5 text-xs">Monitor ad longevity and detect signs of creative exhaustion before performance drops.</p>
        </div>
        <button
          onClick={() => fetchReports(organizationId, true, true)}
          disabled={fetching}
          className="bg-surface text-foreground border border-border px-3.5 py-1.5 rounded-md hover:bg-surface-hover disabled:opacity-50 transition-colors text-xs font-medium flex items-center gap-2 cursor-pointer"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
          Refresh Data
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {summary && !fetching && (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3" data-testid="fatigue-summary-stats">
          <div className="bg-surface border border-border rounded-lg p-3.5">
            <div className="text-[11px] font-medium text-muted-fg uppercase tracking-wider">Tracked Ads</div>
            <div className="text-xl font-semibold text-foreground mt-1 tabular-nums">{summary.totalReports}</div>
          </div>
          <div className="bg-surface border border-border rounded-lg p-3.5">
            <div className="text-[11px] font-medium text-muted-fg uppercase tracking-wider">Fatigued</div>
            <div className="text-xl font-semibold text-[#a62c3b] mt-1 tabular-nums">{summary.fatiguedCount}</div>
          </div>
          <div className="bg-surface border border-border rounded-lg p-3.5">
            <div className="text-[11px] font-medium text-muted-fg uppercase tracking-wider">Warning</div>
            <div className="text-xl font-semibold text-[#9a5b13] mt-1 tabular-nums">{summary.warningCount}</div>
          </div>
          <div className="bg-surface border border-border rounded-lg p-3.5">
            <div className="text-[11px] font-medium text-muted-fg uppercase tracking-wider">Healthy</div>
            <div className="text-xl font-semibold text-[#216e4e] mt-1 tabular-nums">{summary.healthyCount}</div>
          </div>
          <div className="bg-surface border border-border rounded-lg p-3.5">
            <div className="text-[11px] font-medium text-muted-fg uppercase tracking-wider">Avg Score</div>
            <div className="text-xl font-semibold text-foreground mt-1 tabular-nums">{summary.avgScore}<span className="text-xs font-normal text-muted-fg">/100</span></div>
          </div>
        </div>
      )}

      {fetching ? (
        <div className="flex justify-center items-center py-20">
          <svg className="animate-spin h-8 w-8 text-indigo-600" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
          <span className="ml-3 text-muted-fg font-medium">Analyzing ad lifecycle...</span>
        </div>
      ) : (
        <div className="grid gap-6">
          {reports.length === 0 ? (
            <div className="bg-surface p-12 rounded-xl border border-border shadow-sm text-center">
              <svg className="w-12 h-12 text-muted-fg mx-auto mb-4 opacity-50" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
              <p className="text-foreground font-medium mb-1">No fatigue reports available</p>
              <p className="text-sm text-muted-fg max-w-sm mx-auto">Track competitor ads over time to generate fatigue reports and identify creative burnout.</p>
            </div>
          ) : reports.map(report => (
            <div key={report.id} className="bg-surface p-6 border border-border rounded-xl shadow-sm flex flex-col md:flex-row gap-6 hover:shadow transition-shadow">
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-10 h-10 rounded-full bg-indigo-50 flex items-center justify-center text-indigo-700 font-bold text-sm shrink-0">
                    {(report.advertisements?.advertiser_name || 'A').charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <h3 className="font-bold text-lg text-foreground leading-tight">{report.advertisements?.advertiser_name || 'Unknown Advertiser'}</h3>
                    <div className="text-xs text-muted-fg mt-0.5 flex items-center gap-1.5">
                      <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                      {new Date(report.first_observed_date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })} to {new Date(report.latest_observed_date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                    </div>
                  </div>
                  <div className="ml-auto">
                    <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border ${report.fatigue_status === 'healthy' ? 'bg-green-50 text-green-700 border-green-200' :
                      report.fatigue_status === 'warning' ? 'bg-yellow-50 text-yellow-700 border-yellow-200' :
                        'bg-red-50 text-red-700 border-red-200'
                      }`}>
                      {report.fatigue_status === 'healthy' && <span className="w-1.5 h-1.5 rounded-full bg-green-600"></span>}
                      {report.fatigue_status === 'warning' && <span className="w-1.5 h-1.5 rounded-full bg-yellow-500"></span>}
                      {report.fatigue_status === 'fatigued' && <span className="w-1.5 h-1.5 rounded-full bg-red-600"></span>}
                      {report.fatigue_status.toUpperCase()}
                    </span>
                  </div>
                </div>
                <div className="bg-background rounded-lg p-4 border border-border">
                  <p className="text-muted-fg text-sm italic line-clamp-3">&quot;{report.advertisements?.ad_text || report.advertisements?.headline || 'No ad copy snippet recorded.'}&quot;</p>
                </div>
              </div>
              <div className="w-full md:w-80 bg-background border border-border p-5 rounded-lg flex flex-col">
                <div className="flex items-center justify-between mb-4 pb-4 border-b border-border">
                  <span className="text-xs font-semibold text-foreground">Fatigue Score</span>
                  <div className={`text-xl font-semibold tabular-nums ${report.fatigue_score < 40 ? 'text-[#216e4e]' :
                    report.fatigue_score < 75 ? 'text-[#9a5b13]' :
                      'text-[#a62c3b]'
                    }`}>
                    {report.fatigue_score}<span className="text-xs text-muted-fg font-normal">/100</span>
                  </div>
                </div>
                <div className="space-y-2 flex-1">
                  <p className="text-xs font-semibold text-muted-fg uppercase tracking-wider">Signals Detected:</p>
                  <ul className="space-y-1.5">
                    {report.signals_detected?.map((sig: string, i: number) => (
                      <li key={i} className="flex items-start gap-2 text-sm text-foreground">
                        <svg className="w-4 h-4 text-indigo-500 mt-0.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                        <span className="leading-tight">{sig}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                {report.recommendation && (
                  <div className="mt-5 pt-4 border-t border-border">
                    <p className="text-xs font-semibold text-muted-fg uppercase tracking-wider mb-1">Recommendation:</p>
                    <p className="text-sm text-foreground leading-snug">{report.recommendation}</p>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
