'use client';

import { useState, useEffect, useCallback } from 'react';
import type { AdPattern, LongRunningAd } from '@/lib/intelligence/pattern-detector';
import { resolveActiveOrgProject } from '@/lib/client/resolve-org-project';

interface PatternSummary {
  totalAdsCount: number;
  analyzedAdsCount: number;
  newlyAnalyzedCount: number;
}

export default function PatternsPage() {
  const [projects, setProjects] = useState<{ id: string; name: string }[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [orgId, setOrgId] = useState<string>('');

  const [patterns, setPatterns] = useState<AdPattern[]>([]);
  const [longRunning, setLongRunning] = useState<LongRunningAd[]>([]);
  const [summary, setSummary] = useState<PatternSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadPatterns = useCallback(async (projId: string, organizationId: string, allowRecovery = true) => {
    if (!projId || !organizationId) return;
    setLoading(true);
    setError(null);
    try {
      let currentProjId = projId;
      let currentOrgId = organizationId;

      for (let attempt = 0; attempt < 2; attempt++) {
        const res = await fetch(`/api/competitor-ads/patterns?projectId=${currentProjId}&orgId=${currentOrgId}`);
        if (res.ok) {
          const data = await res.json();
          setPatterns(data.patterns || []);
          setLongRunning(data.longRunning || []);
          setSummary(data.summary || null);
          return;
        }

        if ((res.status === 403 || res.status === 404) && allowRecovery && attempt === 0) {
          const resolved = await resolveActiveOrgProject(true);
          if (
            resolved.organizationId &&
            resolved.projectId &&
            (resolved.organizationId !== currentOrgId || resolved.projectId !== currentProjId)
          ) {
            currentOrgId = resolved.organizationId;
            currentProjId = resolved.projectId;
            setOrgId(currentOrgId);
            setProjects(resolved.projects);
            setSelectedProjectId(currentProjId);
            continue;
          }
        }

        const errData = await res.json().catch(() => ({}));
        setError(errData.error || 'Failed to analyze or load ad patterns');
        return;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load ad patterns');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    resolveActiveOrgProject()
      .then((resolved) => {
        if (!active) return;
        setOrgId(resolved.organizationId);
        setProjects(resolved.projects);
        setSelectedProjectId(resolved.projectId);
        if (resolved.projectId && resolved.organizationId) {
          void loadPatterns(resolved.projectId, resolved.organizationId);
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load workspace projects');
      });
    return () => {
      active = false;
    };
  }, [loadPatterns]);

  const getPatternsByType = (type: string) => patterns.filter(p => p.pattern_type === type);

  const maxPatternOcc = patterns.reduce((acc, p) => Math.max(acc, p.occurrence_count || 0), 1);

  const renderPatternCard = (title: string, type: string, iconUrl?: string) => {
    const items = getPatternsByType(type);
    return (
      <div className="bg-surface p-4 rounded-lg border border-border flex flex-col h-full">
        <div className="flex items-center gap-2.5 mb-3.5 pb-2.5 border-b border-border">
          <div className="w-6 h-6 rounded bg-[#eef2f6] text-[var(--accent-brand)] flex items-center justify-center shrink-0">
            {iconUrl ? (
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" dangerouslySetInnerHTML={{ __html: iconUrl }} />
            ) : (
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" /></svg>
            )}
          </div>
          <h4 className="text-sm font-semibold text-foreground">{title}</h4>
        </div>

        {items.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center py-6 text-center">
            <p className="text-xs text-muted-fg">No patterns detected yet</p>
          </div>
        ) : (
          <ul className="space-y-3 flex-1">
            {items.slice(0, 5).map((item, i) => {
              const barPct = Math.max(8, Math.round(((item.occurrence_count || 0) / maxPatternOcc) * 100));
              return (
                <li key={i} className="border-b border-border pb-2.5 last:border-0 last:pb-0">
                  <div className="flex justify-between items-start gap-2">
                    <span className="font-medium text-foreground text-xs leading-snug break-words">{item.pattern_value}</span>
                    <span className="inline-flex items-center justify-center px-1.5 py-0.5 rounded text-[11px] font-medium tabular-nums bg-[#eef2f6] text-[var(--accent-brand)] border border-[#cbd6e0] shrink-0">
                      {item.occurrence_count} ads
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                    <div className="h-full rounded-full bg-[var(--accent-brand)]" style={{ width: `${barPct}%` }} />
                  </div>
                  <div className="text-[11px] text-muted-fg mt-1 tabular-nums">
                    {new Date(item.first_observed).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} to {new Date(item.last_observed).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    );
  };

  const totalPatternMatches = patterns.reduce((acc, p) => acc + (p.occurrence_count || 0), 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-border pb-4">
        <div>
          <h3 className="text-xl font-semibold text-foreground tracking-tight">Ad Pattern Intelligence</h3>
          <p className="text-muted-fg mt-0.5 text-xs">AI-detected recurring strategies, hooks, and themes across competitor ads.</p>
        </div>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto">
          <div className="w-full sm:w-64">
            <label className="sr-only">Target Project</label>
            <select
              value={selectedProjectId}
              onChange={(e) => {
                const nextId = e.target.value;
                setSelectedProjectId(nextId);
                try {
                  localStorage.setItem('selectedProjectId', nextId);
                } catch {
                  // Ignore storage access errors
                }
                if (nextId && orgId) {
                  void loadPatterns(nextId, orgId);
                }
              }}
              className="w-full bg-background border border-border text-foreground rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 shadow-sm"
            >
              {projects.length === 0 && <option value="">No projects available</option>}
              {projects.map(p => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={() => loadPatterns(selectedProjectId, orgId, true)}
            disabled={loading || !selectedProjectId || !orgId}
            className="px-4 py-2 rounded-lg text-sm font-medium bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors shadow-sm whitespace-nowrap"
          >
            {loading ? 'Analyzing...' : 'Refresh & Analyze'}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {summary && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3" data-testid="pattern-summary-stats">
          <div className="bg-surface border border-border rounded-lg p-3.5">
            <div className="text-[11px] font-medium text-muted-fg uppercase tracking-wider">Ads Analyzed</div>
            <div className="text-xl font-semibold text-foreground mt-1 tabular-nums">
              {summary.analyzedAdsCount} <span className="text-xs font-normal text-muted-fg">/ {summary.totalAdsCount}</span>
            </div>
          </div>
          <div className="bg-surface border border-border rounded-lg p-3.5">
            <div className="text-[11px] font-medium text-muted-fg uppercase tracking-wider">Unique Patterns</div>
            <div className="text-xl font-semibold text-foreground mt-1 tabular-nums">{patterns.length}</div>
          </div>
          <div className="bg-surface border border-border rounded-lg p-3.5">
            <div className="text-[11px] font-medium text-muted-fg uppercase tracking-wider">Total Occurrences</div>
            <div className="text-xl font-semibold text-foreground mt-1 tabular-nums">{totalPatternMatches}</div>
          </div>
          <div className="bg-surface border border-border rounded-lg p-3.5">
            <div className="text-[11px] font-medium text-muted-fg uppercase tracking-wider">Long-Running Ads</div>
            <div className="text-xl font-semibold text-foreground mt-1 tabular-nums">{longRunning.length}</div>
          </div>
        </div>
      )}

      {loading ? (
        <div className="flex justify-center items-center py-20">
          <svg className="animate-spin h-8 w-8 text-indigo-600" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
          <span className="ml-3 text-muted-fg font-medium">Analyzing patterns...</span>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6 items-stretch">
            {renderPatternCard('Recurring Hooks', 'hook', '<path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14 5l7 7m0 0l-7 7m7-7H3" />')}
            {renderPatternCard('Recurring Offers', 'offer', '<path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />')}
            {renderPatternCard('Recurring CTAs', 'cta', '<path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 15l-2 5L9 9l11 4-5 2zm0 0l5 5M7.188 2.239l.777 2.897M5.136 7.965l-2.898-.777M13.95 4.05l-2.122 2.122m-5.657 5.656l-2.12 2.122" />')}
            {renderPatternCard('Messaging Themes', 'messaging_theme', '<path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />')}
          </div>

          <div className="bg-surface rounded-lg border border-border mt-6 overflow-hidden flex flex-col">
            <div className="px-4 py-3 border-b border-border flex items-center justify-between gap-3">
              <div>
                <h4 className="text-sm font-semibold text-foreground">Long-Running Ads</h4>
                <p className="text-xs text-muted-fg mt-0.5">Ads running continuously for more than 14 days, indicating strong performance.</p>
              </div>
              <span className="text-xs text-muted-fg tabular-nums shrink-0">{longRunning.length} records</span>
            </div>

            <div className="overflow-x-auto custom-scrollbar">
              <table className="min-w-full divide-y divide-border">
                <thead className="bg-[var(--bg-subtle)]">
                  <tr>
                    <th className="px-4 py-2.5 text-left text-[11px] font-medium text-muted-fg uppercase tracking-wider">Advertiser</th>
                    <th className="px-4 py-2.5 text-right text-[11px] font-medium text-muted-fg uppercase tracking-wider">Duration</th>
                    <th className="px-4 py-2.5 text-left text-[11px] font-medium text-muted-fg uppercase tracking-wider">Ad Copy Snippet</th>
                  </tr>
                </thead>
                <tbody className="bg-surface divide-y divide-border">
                  {longRunning.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="px-6 py-10 text-center">
                        <p className="text-sm text-foreground font-medium mb-1">No long-running ads detected</p>
                        <p className="text-xs text-muted-fg max-w-sm mx-auto">We haven&apos;t found any competitor ads that have run continuously for more than 14 days in this project.</p>
                      </td>
                    </tr>
                  ) : longRunning.map((ad, i) => (
                    <tr key={i} className="hover:bg-surface-hover transition-colors">
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <div className="flex items-center gap-2.5">
                          <div className="w-6 h-6 rounded bg-[#eef2f6] text-[var(--accent-brand)] border border-[#cbd6e0] flex items-center justify-center font-semibold text-[11px] shrink-0">
                            {ad.advertiser_name.charAt(0).toUpperCase()}
                          </div>
                          <span className="text-xs font-medium text-foreground">{ad.advertiser_name}</span>
                        </div>
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap text-right">
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium tabular-nums bg-[#eaf4ef] text-[#216e4e] border border-[#c6e3d4]">
                          {ad.duration_days} days
                        </span>
                      </td>
                      <td className="px-4 py-2.5">
                        <p className="text-xs text-muted-fg max-w-lg xl:max-w-2xl line-clamp-2" title={ad.ad_text || ''}>
                          {ad.ad_text || <span className="italic opacity-50">No text</span>}
                        </p>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
