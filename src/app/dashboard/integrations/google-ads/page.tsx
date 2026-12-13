'use client';

import React, { useState, useEffect, useCallback, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { Link2, AlertCircle, CheckCircle2, Zap, Loader2, ArrowRight, KeyRound } from 'lucide-react';
import Link from 'next/link';
import { resolveActiveOrgProject } from '@/lib/client/resolve-org-project';

function GoogleAdsIntegrationContent() {
  const searchParams = useSearchParams();
  const errorParam = searchParams.get('error');
  const successParam = searchParams.get('success');

  const [loading, setLoading] = useState(true);
  
  interface GoogleAdsConnection {
    id: string;
    customer_id: string;
    created_at: string;
    [key: string]: unknown;
  }
  const [connections, setConnections] = useState<GoogleAdsConnection[]>([]);
  const [projects, setProjects] = useState<{ id: string; name: string }[]>([]);
  const [organizationId, setOrganizationId] = useState('');
  const [projectId, setProjectId] = useState('');
  const [connecting, setConnecting] = useState(false);
  const [importing, setImporting] = useState<string | null>(null);
  const [disconnecting, setDisconnecting] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [showManualForm, setShowManualForm] = useState(false);
  const [manualCustomerId, setManualCustomerId] = useState('');
  const [manualRefreshToken, setManualRefreshToken] = useState('');
  const [savingManual, setSavingManual] = useState(false);

  const fetchConnections = useCallback(async (orgId: string, pId: string, allowRecovery = true) => {
    if (!orgId || !pId) {
      setLoading(false);
      return;
    }
    try {
      let currentOrgId = orgId;
      let currentProjId = pId;

      for (let attempt = 0; attempt < 2; attempt++) {
        const res = await fetch(`/api/google-ads/connections?organizationId=${currentOrgId}&projectId=${currentProjId}`);
        if (res.ok) {
          const { data } = await res.json();
          setConnections(data || []);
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
            setOrganizationId(currentOrgId);
            setProjectId(currentProjId);
            setProjects(resolved.projects);
            continue;
          }
        }
        const errJson = await res.json().catch(() => ({}));
        setActionError(errJson.error || 'Failed to load Google Ads connections');
        return;
      }
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Failed to load connections');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    resolveActiveOrgProject()
      .then((resolved) => {
        if (!active) return;
        setOrganizationId(resolved.organizationId);
        setProjectId(resolved.projectId);
        setProjects(resolved.projects);
        if (resolved.organizationId && resolved.projectId) {
          void fetchConnections(resolved.organizationId, resolved.projectId);
        } else {
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!active) return;
        setActionError(err instanceof Error ? err.message : 'Failed to resolve workspace');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchConnections]);

  const handleConnect = async () => {
    setActionError(null);
    setActionSuccess(null);
    if (!organizationId || !projectId) {
      setActionError('Select an organization and project first.');
      return;
    }
    setConnecting(true);
    try {
      const res = await fetch(`/api/google-ads/oauth/authorize?organizationId=${organizationId}&projectId=${projectId}`);
      const data = await res.json();
      if (res.ok && data.url) {
        window.location.href = data.url;
      } else {
        setActionError(data.error || 'Failed to start Google Ads authorization');
        setConnecting(false);
      }
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Failed to start Google Ads authorization');
      setConnecting(false);
    }
  };

  const handleManualConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError(null);
    setActionSuccess(null);
    if (!manualCustomerId.trim() || !manualRefreshToken.trim()) {
      setActionError('Customer ID and Refresh Token are required.');
      return;
    }
    setSavingManual(true);
    try {
      const res = await fetch('/api/google-ads/connections', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          organizationId,
          projectId,
          customerId: manualCustomerId.trim(),
          refreshToken: manualRefreshToken.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setActionError(json.error || 'Failed to save Google Ads connection');
        return;
      }
      setManualCustomerId('');
      setManualRefreshToken('');
      setShowManualForm(false);
      setActionSuccess('Google Ads account connected cleanly.');
      await fetchConnections(organizationId, projectId, false);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to save connection');
    } finally {
      setSavingManual(false);
    }
  };

  const handleImport = async (connectionId: string) => {
    setActionError(null);
    setActionSuccess(null);
    setImporting(connectionId);
    try {
      const res = await fetch('/api/google-ads/search-terms', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          organizationId,
          projectId,
          connectionId
        })
      });
      if (res.ok) {
        setActionSuccess('Import queued successfully. Search terms will appear shortly.');
      } else {
        const err = await res.json();
        setActionError(err.error || 'Failed to queue search term import');
      }
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Failed to trigger import');
    } finally {
      setImporting(null);
    }
  };

  const handleDisconnect = async (connectionId: string) => {
    setActionError(null);
    setActionSuccess(null);
    setDisconnecting(connectionId);
    try {
      const res = await fetch(`/api/google-ads/connections?id=${connectionId}&organizationId=${organizationId}&projectId=${projectId}`, {
        method: 'DELETE',
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setActionError(json.error || 'Failed to disconnect account');
        return;
      }
      setActionSuccess('Google Ads account disconnected.');
      await fetchConnections(organizationId, projectId, false);
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Failed to disconnect account');
    } finally {
      setDisconnecting(null);
    }
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row justify-between sm:items-end gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">Google Ads Integration</h1>
          <p className="text-slate-500 mt-1">Connect your Google Ads account to analyze search terms and reduce wasted spend.</p>
        </div>
        {projects.length > 0 && (
          <div className="w-full sm:w-64">
            <label className="sr-only">Target Project</label>
            <select
              value={projectId}
              onChange={(e) => {
                const nextId = e.target.value;
                setProjectId(nextId);
                try {
                  localStorage.setItem('adintelix_project_id', nextId);
                } catch {
                  // Ignore storage errors
                }
                if (organizationId && nextId) {
                  setLoading(true);
                  void fetchConnections(organizationId, nextId, false);
                }
              }}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground shadow-sm"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
        )}
      </div>

      {(errorParam || actionError) && (
        <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-md flex items-start gap-3">
          <AlertCircle className="h-5 w-5 mt-0.5 flex-shrink-0" />
          <div>
            <p className="text-sm font-medium">{errorParam ? 'OAuth Error' : 'Connection Notice'}</p>
            <p className="text-sm">{errorParam || actionError}</p>
          </div>
        </div>
      )}

      {(successParam === 'connected' || actionSuccess) && (
        <div className="bg-green-50 border border-green-200 text-green-700 p-4 rounded-md flex items-start gap-3">
          <CheckCircle2 className="h-5 w-5 mt-0.5 flex-shrink-0" />
          <p className="text-sm font-medium">{actionSuccess || 'Successfully connected to Google Ads.'}</p>
        </div>
      )}

      {!organizationId || !projectId ? (
        <div className="bg-amber-50 border border-amber-200 text-amber-800 p-6 rounded-xl text-center">
          <AlertCircle className="h-8 w-8 mx-auto mb-3 text-amber-500" />
          <h3 className="text-lg font-medium">Select a Project</h3>
          <p className="text-sm mt-1">You must select an organization and project from the sidebar before configuring Google Ads.</p>
        </div>
      ) : (
        <div className="bg-surface rounded-xl border border-border overflow-hidden shadow-sm">
          <div className="p-6 border-b border-border flex justify-between items-center bg-slate-50/50">
            <div>
              <h2 className="text-lg font-medium text-slate-900 flex items-center gap-2">
                <Link2 className="w-5 h-5 text-blue-500" />
                Active Connections
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                Accounts currently connected for this project.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowManualForm((prev) => !prev)}
                className="inline-flex items-center justify-center rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50 transition-colors"
              >
                <KeyRound className="w-4 h-4 mr-2 text-slate-500" />
                Manual Connect
              </button>
              <button
                onClick={handleConnect}
                disabled={connecting}
                className="inline-flex items-center justify-center rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 transition-colors"
              >
                {connecting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <svg className="w-4 h-4 mr-2" viewBox="0 0 24 24" fill="currentColor"><path d="M12.48 10.92v3.28h7.84c-.24 1.84-.853 3.187-1.787 4.133-1.147 1.147-2.933 2.4-6.053 2.4-4.827 0-8.6-3.893-8.6-8.72s3.773-8.72 8.6-8.72c2.6 0 4.507 1.027 5.907 2.347l2.307-2.307C18.747 1.44 16.133 0 12.48 0 5.867 0 .307 5.333.307 12s5.56 12 12.173 12c3.573 0 6.267-1.173 8.373-3.36 2.16-2.16 2.84-5.213 2.84-7.667 0-.76-.053-1.467-.173-2.053H12.48z" /></svg>}
                Connect Google Ads
              </button>
            </div>
          </div>

          {showManualForm && (
            <form onSubmit={handleManualConnect} className="p-6 border-b border-border bg-slate-50/40 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Google Ads Customer ID</label>
                  <input
                    type="text"
                    value={manualCustomerId}
                    onChange={(e) => setManualCustomerId(e.target.value)}
                    placeholder="e.g. 123-456-7890"
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">OAuth Refresh Token</label>
                  <input
                    type="password"
                    value={manualRefreshToken}
                    onChange={(e) => setManualRefreshToken(e.target.value)}
                    placeholder="1//0g..."
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                    required
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowManualForm(false)}
                  className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingManual}
                  className="rounded-md bg-indigo-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  {savingManual ? 'Saving...' : 'Save Connection'}
                </button>
              </div>
            </form>
          )}

          {connections.length === 0 ? (
            <div className="p-12 text-center flex flex-col items-center">
              <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mb-4">
                <Link2 className="w-8 h-8 text-slate-400" />
              </div>
              <h3 className="text-lg font-medium text-slate-900 mb-1">No accounts connected</h3>
              <p className="text-sm text-slate-500 max-w-sm">
                Connect your Google Ads account to start importing search term reports and automatically analyzing them for wasted spend.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {connections.map((conn) => (
                <div key={conn.id} className="p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-50/50 transition-colors">
                  <div className="flex items-start gap-4">
                    <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center shrink-0">
                      <svg className="w-5 h-5 text-blue-600" viewBox="0 0 24 24" fill="currentColor"><path d="M12.48 10.92v3.28h7.84c-.24 1.84-.853 3.187-1.787 4.133-1.147 1.147-2.933 2.4-6.053 2.4-4.827 0-8.6-3.893-8.6-8.72s3.773-8.72 8.6-8.72c2.6 0 4.507 1.027 5.907 2.347l2.307-2.307C18.747 1.44 16.133 0 12.48 0 5.867 0 .307 5.333.307 12s5.56 12 12.173 12c3.573 0 6.267-1.173 8.373-3.36 2.16-2.16 2.84-5.213 2.84-7.667 0-.76-.053-1.467-.173-2.053H12.48z" /></svg>
                    </div>
                    <div>
                      <h4 className="text-sm font-semibold text-slate-900">Customer ID: {conn.customer_id}</h4>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-green-100 text-green-800">
                          <CheckCircle2 className="w-3 h-3 mr-1" /> Active
                        </span>
                        <span className="text-xs text-slate-500">
                          Connected on {new Date(conn.created_at).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => handleImport(conn.id)}
                      disabled={importing === conn.id}
                      className="inline-flex items-center justify-center rounded-md bg-white border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 transition-colors"
                    >
                      {importing === conn.id ? (
                        <><Loader2 className="w-4 h-4 mr-2 animate-spin text-slate-400" /> Importing...</>
                      ) : (
                        <><Zap className="w-4 h-4 mr-2 text-amber-500" /> Import Search Terms</>
                      )}
                    </button>
                    <button
                      onClick={() => handleDisconnect(conn.id)}
                      disabled={disconnecting === conn.id}
                      className="inline-flex items-center justify-center rounded-md bg-white border border-slate-300 px-3 py-1.5 text-sm font-medium text-red-600 shadow-sm hover:bg-red-50 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 transition-colors"
                    >
                      {disconnecting === conn.id ? 'Disconnecting...' : 'Disconnect'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {connections.length > 0 && (
        <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div>
            <h3 className="text-indigo-900 font-medium flex items-center gap-2">
              Ready to view your search term intelligence?
            </h3>
            <p className="text-indigo-700 text-sm mt-1">
              Once you&apos;ve imported search terms, view the analyzed data and discovered negative keywords.
            </p>
          </div>
          <Link 
            href="/dashboard/google-search-terms"
            className="shrink-0 inline-flex items-center justify-center rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-indigo-700 transition-colors"
          >
            View Search Terms <ArrowRight className="ml-2 w-4 h-4" />
          </Link>
        </div>
      )}
    </div>
  );
}

export default function GoogleAdsIntegrationPage() {
  return (
    <Suspense fallback={<div className="flex h-64 items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-indigo-500" /></div>}>
      <GoogleAdsIntegrationContent />
    </Suspense>
  );
}
