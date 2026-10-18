import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { headers, cookies } from 'next/headers';
import { PatternDetectorService } from '@/lib/intelligence/pattern-detector';

interface DashboardProps {
  searchParams?: Promise<{
    orgId?: string;
    projectId?: string;
  }>;
}

export default async function DashboardOverview({ searchParams }: DashboardProps) {
  const headersList = await headers();
  let userId = headersList.get('x-user-id');
  const supabase = await createClient();

  if (!userId) {
    const { data: { user } } = await supabase.auth.getUser();
    if (user?.id) {
      userId = user.id;
    }
  }

  if (!userId) {
    redirect('/login');
  }

  const cookieStore = await cookies();
  const resolvedSearchParams = searchParams ? await searchParams : {};
  const cookieOrgId = cookieStore.get('adintelix_org_id')?.value;
  const cookieProjectId = cookieStore.get('adintelix_project_id')?.value;

  const targetOrgId = resolvedSearchParams.orgId || cookieOrgId;
  const targetProjectId = resolvedSearchParams.projectId || cookieProjectId;

  // 1. Fetch user organizations
  const { data: orgs } = await supabase
    .from('organizations')
    .select('id, name')
    .order('created_at', { ascending: false });

  const validOrgs = orgs || [];
  const selectedOrg = validOrgs.find(o => o.id === targetOrgId) || validOrgs[0];
  const orgId = selectedOrg?.id;
  const orgName = selectedOrg?.name || 'No Organization';

  // 2. Fetch projects in current organization
  let projectsCount = 0;
  let activeProjectName = 'None';
  let projectId: string | undefined = undefined;
  interface ProjectOption {
    id: string;
    name: string;
  }
  let projectList: ProjectOption[] = [];

  if (orgId) {
    const { data: projects } = await supabase
      .from('projects')
      .select('id, name')
      .eq('organization_id', orgId)
      .order('created_at', { ascending: false });

    if (projects && projects.length > 0) {
      projectList = projects;
      projectsCount = projects.length;
      const matchedProj = projects.find(p => p.id === targetProjectId) || projects[0];
      projectId = matchedProj.id;
      activeProjectName = matchedProj.name;
    }
  }

  let adsCount = 0;
  let patternsCount = 0;
  let briefsCount = 0;
  let fatigueCount = 0;
  let lpMatchesCount = 0;
  let leadsCount = 0;
  let reportsCount = 0;

  interface ActivityItem {
    id: string;
    title: string;
    subtitle: string;
    badge: string;
    date: string;
    link: string;
  }
  const recentActivities: ActivityItem[] = [];

  if (projectId && orgId) {
    // 3. Parallel queries using exact database table schemas
    const [
      adsRes,
      patternsRes,
      briefsRes,
      fatigueRes,
      matchesRes,
      leadsRes,
      reportsRes,
      recentAdsRes
    ] = await Promise.allSettled([
      supabase.from('advertisements').select('*', { count: 'exact', head: true }).eq('project_id', projectId),
      PatternDetectorService.getPatterns(projectId, orgId),
      supabase.from('creative_briefs').select('*', { count: 'exact', head: true }).eq('project_id', projectId),
      supabase.from('ad_fatigue_reports').select('id, advertisements!inner(project_id)', { count: 'exact', head: true }).eq('advertisements.project_id', projectId),
      supabase.from('ad_to_landing_page_matches').select('*', { count: 'exact', head: true }).eq('project_id', projectId),
      supabase.from('leads').select('*', { count: 'exact', head: true }).eq('project_id', projectId),
      supabase.from('report_runs').select('*', { count: 'exact', head: true }).eq('project_id', projectId),
      supabase.from('advertisements')
        .select('id, advertiser_name, headline, ad_text, created_at, platform')
        .eq('project_id', projectId)
        .order('created_at', { ascending: false })
        .limit(6)
    ]);

    adsCount = adsRes.status === 'fulfilled' ? (adsRes.value.count || 0) : 0;
    patternsCount = patternsRes.status === 'fulfilled' ? (patternsRes.value?.length || 0) : 0;
    briefsCount = briefsRes.status === 'fulfilled' ? (briefsRes.value.count || 0) : 0;
    fatigueCount = fatigueRes.status === 'fulfilled' ? (fatigueRes.value.count || 0) : 0;
    lpMatchesCount = matchesRes.status === 'fulfilled' ? (matchesRes.value.count || 0) : 0;
    leadsCount = leadsRes.status === 'fulfilled' ? (leadsRes.value.count || 0) : 0;
    reportsCount = reportsRes.status === 'fulfilled' ? (reportsRes.value.count || 0) : 0;

    if (recentAdsRes.status === 'fulfilled' && recentAdsRes.value.data) {
      for (const ad of recentAdsRes.value.data) {
        recentActivities.push({
          id: ad.id,
          title: ad.advertiser_name || 'Competitor Creative',
          subtitle: ad.headline || (ad.ad_text ? ad.ad_text.slice(0, 110) + '...' : 'Ad copy ingested & intelligence analyzed'),
          badge: ad.platform ? ad.platform.toUpperCase() : 'META',
          date: ad.created_at,
          link: '/dashboard/competitor-ads'
        });
      }
    }
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h3 className="text-2xl font-bold text-foreground">Overview</h3>
          <div className="text-muted-fg mt-1 flex flex-wrap items-center gap-2 text-sm">
            <span>{orgName}</span>
            {projectsCount > 0 && (
              <>
                <span>•</span>
                <span className="font-medium text-foreground">Project: {activeProjectName}</span>
              </>
            )}
            {projectList.length > 1 && (
              <div className="flex items-center gap-1.5 ml-2">
                <span className="text-xs text-muted-fg">Switch:</span>
                {projectList.map((p) => (
                  <Link
                    key={p.id}
                    href={`/dashboard?projectId=${p.id}&orgId=${orgId}`}
                    className={`text-xs px-2 py-0.5 rounded border transition-colors ${
                      p.id === projectId
                        ? 'bg-indigo-50 text-indigo-700 border-indigo-200 font-semibold dark:bg-indigo-950 dark:text-indigo-300 dark:border-indigo-800'
                        : 'bg-surface text-muted-fg border-border hover:text-foreground'
                    }`}
                  >
                    {p.name}
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Link 
            href="/dashboard/competitor-ads"
            className="px-4 py-2 bg-surface text-foreground border border-border rounded-lg font-medium hover:bg-surface-hover transition-colors shadow-sm flex items-center gap-2 text-sm"
          >
            <svg className="w-4 h-4 text-indigo-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
            </svg>
            Import Ads
          </Link>
          <Link 
            href="/dashboard/projects" 
            className="px-4 py-2 bg-indigo-600 text-white rounded-lg font-medium hover:bg-indigo-700 transition-colors shadow-sm flex items-center gap-2 text-sm"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
            Create Project
          </Link>
        </div>
      </div>

      {!projectId ? (
        <div className="p-12 text-center bg-surface border border-border rounded-xl shadow-sm">
          <div className="w-16 h-16 mx-auto bg-indigo-50 text-indigo-500 rounded-full flex items-center justify-center mb-4">
            <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" /></svg>
          </div>
          <h4 className="text-lg font-semibold text-foreground mb-2">No Projects Found</h4>
          <p className="text-muted-fg mb-6 max-w-md mx-auto">Get started by creating a project to begin tracking competitor ads and generating insights.</p>
          <Link href="/dashboard/projects" className="px-4 py-2 bg-indigo-600 text-white rounded-lg font-medium hover:bg-indigo-700 transition-colors">
            Create Project
          </Link>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <MetricCard 
              title="Competitor Ads" 
              value={adsCount} 
              href="/dashboard/competitor-ads"
              icon={<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />} 
            />
            <MetricCard 
              title="Ad Patterns" 
              value={patternsCount} 
              href="/dashboard/patterns"
              icon={<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01" />} 
            />
            <MetricCard 
              title="Creative Briefs" 
              value={briefsCount} 
              href="/dashboard/creative-briefs"
              icon={<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />} 
            />
            <MetricCard 
              title="Fatigue Alerts" 
              value={fatigueCount} 
              href="/dashboard/ad-fatigue"
              icon={<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />} 
              isAlert={fatigueCount > 0}
            />
            <MetricCard 
              title="Landing Page Matches" 
              value={lpMatchesCount} 
              href="/dashboard/landing-page-match"
              icon={<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" />} 
            />
            <MetricCard 
              title="ICP Leads" 
              value={leadsCount} 
              href="/dashboard/icp"
              icon={<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />} 
            />
            <MetricCard 
              title="Generated Reports" 
              value={reportsCount} 
              href="/dashboard/reports"
              icon={<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />} 
            />
          </div>

          <div className="mt-8">
            <div className="flex items-center justify-between mb-4">
              <h4 className="text-lg font-semibold text-foreground">Recent Activity</h4>
              {recentActivities.length > 0 && (
                <Link href="/dashboard/competitor-ads" className="text-xs font-medium text-indigo-600 hover:text-indigo-700 transition-colors">
                  View all ads &rarr;
                </Link>
              )}
            </div>
            
            {recentActivities.length === 0 ? (
              <div className="bg-surface border border-border rounded-xl shadow-sm p-8 text-center">
                <div className="w-12 h-12 mx-auto bg-gray-50 text-gray-400 rounded-full flex items-center justify-center mb-3">
                  <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <p className="text-muted-fg font-medium">Activity feed will populate as data is collected.</p>
                <p className="text-xs text-muted-fg mt-1">Import ads from Facebook Ads Library to generate real-time intelligence.</p>
                <Link 
                  href="/dashboard/competitor-ads" 
                  className="mt-4 inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 text-indigo-600 rounded-lg text-xs font-semibold hover:bg-indigo-100 transition-colors"
                >
                  Go to Competitor Ads
                </Link>
              </div>
            ) : (
              <div className="bg-surface border border-border rounded-xl shadow-sm divide-y divide-border overflow-hidden">
                {recentActivities.map((item) => (
                  <Link 
                    key={item.id} 
                    href={item.link}
                    className="p-4 flex items-center justify-between hover:bg-surface-hover transition-colors block group"
                  >
                    <div className="flex items-center gap-3 min-w-0 pr-4">
                      <div className="w-10 h-10 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 flex items-center justify-center font-bold text-sm shrink-0 border border-indigo-100 dark:border-indigo-900">
                        {item.title.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-foreground text-sm truncate group-hover:text-indigo-600 transition-colors">
                            {item.title}
                          </span>
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 border border-indigo-100 dark:border-indigo-800 uppercase tracking-wider">
                            {item.badge}
                          </span>
                        </div>
                        <p className="text-xs text-muted-fg truncate mt-0.5 max-w-xl">
                          {item.subtitle}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-xs text-muted-fg block">
                        {new Date(item.date).toLocaleDateString(undefined, {
                          month: 'short',
                          day: 'numeric'
                        })}
                      </span>
                      <span className="text-[10px] text-indigo-600 font-medium group-hover:underline">
                        View details &rarr;
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function MetricCard({ 
  title, 
  value, 
  icon, 
  href,
  isAlert = false 
}: { 
  title: string; 
  value: number; 
  icon: React.ReactNode; 
  href: string;
  isAlert?: boolean;
}) {
  return (
    <Link 
      href={href}
      className="p-6 bg-surface border border-border rounded-xl shadow-sm flex flex-col relative overflow-hidden transition-all hover:shadow-md hover:border-indigo-200 dark:hover:border-indigo-800 group"
    >
      <div className="flex justify-between items-start mb-4">
        <div className={`w-10 h-10 rounded-lg flex items-center justify-center transition-colors ${
          isAlert 
            ? 'bg-red-50 text-red-600 dark:bg-red-950/50 dark:text-red-400' 
            : 'bg-indigo-50 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white dark:bg-indigo-950/50 dark:text-indigo-400'
        }`}>
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            {icon}
          </svg>
        </div>
        <span className="text-xs text-muted-fg font-medium group-hover:text-indigo-600 transition-colors flex items-center gap-1">
          Open
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
        </span>
      </div>
      <div>
        <div className="text-3xl font-bold text-foreground mb-1 tracking-tight">{value.toLocaleString()}</div>
        <div className="text-sm font-medium text-muted-fg">{title}</div>
      </div>
    </Link>
  );
}
