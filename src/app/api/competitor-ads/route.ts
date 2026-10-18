import { getSessionUser } from '../../../lib/authorization';
import { rateLimitRequest, RATE_LIMITS } from '../../../lib/rate-limit';
import { NextResponse } from 'next/server';
import { createAdminClient } from '../../../lib/supabase/admin';

export async function GET(request: Request) {
  try {
    const rateLimit = await rateLimitRequest(request as unknown as Parameters<typeof rateLimitRequest>[0], 'competitor-ads_get', RATE_LIMITS.EXPENSIVE);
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
      // Find the user's organizations from organization_members
      const { data: userMemberships } = await supabase
        .from('organization_members')
        .select('organization_id')
        .eq('user_id', userId);

      const userOrgIds = userMemberships?.map(m => m.organization_id) || [];

      // Find projects belonging to the user's organizations
      let projects: { id: string; name: string; organization_id: string }[] = [];
      let selectedOrgId = userOrgIds[0];

      if (userOrgIds.length > 0) {
        const { data: userProjects } = await supabase
          .from('projects')
          .select('id, name, organization_id')
          .in('organization_id', userOrgIds)
          .order('created_at', { ascending: false });

        if (userProjects && userProjects.length > 0) {
          projects = userProjects;
          selectedOrgId = userProjects[0].organization_id;
        }
      }

      return NextResponse.json({ 
        organizationId: selectedOrgId || '', 
        projects: projects || [] 
      });
    }

    // Zero-Trust Tenant Isolation: Validate caller is a member of the target organization
    let isMember = false;
    const { data: member } = await supabase
      .from('organization_members')
      .select('role')
      .eq('organization_id', orgId)
      .eq('user_id', userId)
      .maybeSingle();

    if (member) {
      isMember = true;
    } else {
      const adminClient = createAdminClient();
      const { data: adminMember } = await adminClient
        .from('organization_members')
        .select('role')
        .eq('organization_id', orgId)
        .eq('user_id', userId)
        .maybeSingle();
      if (adminMember) isMember = true;
    }

    if (!isMember) {
      return NextResponse.json({ error: 'Forbidden: Not an organization member' }, { status: 403 });
    }

    // Verify project belongs to organization
    let projectFound = false;
    const { data: project } = await supabase
      .from('projects')
      .select('id')
      .eq('id', projectId)
      .eq('organization_id', orgId)
      .maybeSingle();

    if (project) {
      projectFound = true;
    } else {
      const adminClient = createAdminClient();
      const { data: adminProj } = await adminClient
        .from('projects')
        .select('id')
        .eq('id', projectId)
        .eq('organization_id', orgId)
        .maybeSingle();
      if (adminProj) projectFound = true;
    }

    if (!projectFound) {
      return NextResponse.json({ error: 'Project not found or does not belong to organization' }, { status: 404 });
    }

    // Fetch ads with analyses
    let adsData: unknown = null;
    const { data: ads, error: adsError } = await supabase
      .from('advertisements')
      .select(`
        *,
        advertisement_analyses(hook, offer, cta, messaging_theme)
      `)
      .eq('project_id', projectId)
      .eq('organization_id', orgId)
      .order('created_at', { ascending: false })
      .limit(50);

    if (!adsError && ads) {
      adsData = ads;
    } else {
      const adminClient = createAdminClient();
      const { data: adminAds } = await adminClient
        .from('advertisements')
        .select(`
          *,
          advertisement_analyses(hook, offer, cta, messaging_theme)
        `)
        .eq('project_id', projectId)
        .eq('organization_id', orgId)
        .order('created_at', { ascending: false })
        .limit(50);
      adsData = adminAds || [];
    }

    return NextResponse.json({ ads: adsData || [] });

  } catch (error: unknown) {
    console.error('Competitor ads fetch failed:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
