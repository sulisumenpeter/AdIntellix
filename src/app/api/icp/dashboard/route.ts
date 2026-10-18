import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser, requireOrganizationMember } from '../../../../lib/authorization';
import { rateLimitRequest, RATE_LIMITS } from '../../../../lib/rate-limit';

export async function GET(req: NextRequest) {
  try {
    const rateLimit = await rateLimitRequest(req as unknown as Parameters<typeof rateLimitRequest>[0], 'icp_dashboard_get', RATE_LIMITS.DEFAULT);
    if (!rateLimit.success) {
      return NextResponse.json({ error: 'Too Many Requests' }, { status: 429, headers: rateLimit.headers });
    }

    const { supabase, user } = await getSessionUser();
    const userId = user.id;

    const url = new URL(req.url);
    let organizationId = url.searchParams.get('organizationId');
    
    if (!organizationId || organizationId === 'null' || organizationId === 'undefined' || organizationId === 'org-1' || organizationId === '00000000-0000-0000-0000-000000000000') {
       const { data: orgMembers } = await supabase.from('organization_members').select('organization_id').eq('user_id', userId).limit(1);
       if (orgMembers && orgMembers.length > 0) {
         organizationId = orgMembers[0].organization_id;
       }
    }

    if (!organizationId) return NextResponse.json({ error: 'Missing organizationId' }, { status: 400 });

    await requireOrganizationMember(supabase, userId, organizationId);

    // Fetch tenant-scoped profiles, leads, and project
    const [pRes, lRes, projRes] = await Promise.all([
      supabase.from('icp_profiles').select('*').eq('organization_id', organizationId),
      supabase.from('leads').select('*').eq('organization_id', organizationId).limit(50),
      supabase.from('projects').select('id').eq('organization_id', organizationId).limit(1)
    ]);

    const profiles = pRes.data || [];
    const leads = lRes.data || [];
    const profileIds = profiles.map(p => p.id);
    const leadIds = leads.map(l => l.id);

    // Fetch rules and scores strictly scoped to tenant's profiles and leads
    const [rRes, sRes] = await Promise.all([
      profileIds.length > 0
        ? supabase.from('icp_rules').select('*').in('icp_profile_id', profileIds)
        : Promise.resolve({ data: [] }),
      leadIds.length > 0
        ? supabase.from('lead_scores').select('*').in('lead_id', leadIds)
        : Promise.resolve({ data: [] })
    ]);

    let projectId = projRes.data?.[0]?.id;
    if (!projectId) {
      const { data: newProj } = await supabase.from('projects').insert({
        organization_id: organizationId,
        name: 'Default Project'
      }).select('id').single();
      if (newProj) {
        projectId = newProj.id;
      }
    }

    return NextResponse.json({
      organizationId,
      projectId: projectId || null,
      profiles,
      rules: rRes.data || [],
      leads,
      scores: sRes.data || []
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal Server Error';
    if (message.includes('Unauthorized') || message.includes('token')) {
      return NextResponse.json({ error: message }, { status: 401 });
    }
    if (message.includes('Forbidden')) {
      return NextResponse.json({ error: message }, { status: 403 });
    }
    console.error('DASHBOARD API ERROR:', err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
