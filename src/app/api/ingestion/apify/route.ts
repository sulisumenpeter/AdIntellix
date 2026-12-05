import { getSessionUser } from '../../../../lib/authorization';
import { rateLimitRequest, RATE_LIMITS } from '../../../../lib/rate-limit';
import { NextResponse } from 'next/server';
import { createAdminClient } from '../../../../lib/supabase/admin';
import { createQueue, QUEUE_NAMES } from '../../../../lib/queue/client';
import { ApifyIngestionJobData, runApifyIngestion } from '../../../../lib/queue/apify-worker';
import { z } from 'zod';

function normalizeAdsLibraryUrl(inputUrl: string): string {
  if (!inputUrl || typeof inputUrl !== 'string') return inputUrl;
  let url = inputUrl.trim();
  if (!url.startsWith('http://') && !url.startsWith('https://')) {
    url = `https://${url}`;
  }

  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();

    // If it's already an ads library URL, ensure canonical https://www.facebook.com/ads/library
    if ((host === 'facebook.com' || host.endsWith('.facebook.com')) && parsed.pathname.startsWith('/ads/library')) {
      parsed.protocol = 'https:';
      parsed.hostname = 'www.facebook.com';
      return parsed.toString();
    }

    // If it's a general Facebook post, page, or profile URL (e.g. https://www.facebook.com/Nike/posts/...)
    if (host === 'facebook.com' || host.endsWith('.facebook.com')) {
      const segments = parsed.pathname.split('/').filter(Boolean);
      const nonBrandSegments = ['pages', 'watch', 'groups', 'events', 'share', 'photo', 'story'];
      let brand = segments[0];
      if (brand && nonBrandSegments.includes(brand.toLowerCase()) && segments[1]) {
        brand = segments[1];
      }
      if (brand && brand.toLowerCase() !== 'ads') {
        return `https://www.facebook.com/ads/library/?active_status=all&ad_type=all&country=ALL&q=${encodeURIComponent(brand)}`;
      }
    }
  } catch {}

  return url;
}

const ingestionRequestSchema = z.object({
  organizationId: z.string().uuid({ message: "Invalid organization ID" }),
  projectId: z.string().uuid({ message: "Invalid project ID" }),
  searchUrl: z.string().url({ message: "Must be a valid URL" }).refine(val => val.startsWith('https://www.facebook.com/ads/library'), {
    message: "Must be a valid Facebook Ads Library URL (e.g. https://www.facebook.com/ads/library/?active_status=all&ad_type=all&country=ALL&q=Nike)"
  }),
  resultsLimit: z.coerce.number().int().min(1).max(100).default(10)
});

export async function POST(request: Request) {
  try {
    const rateLimit = await rateLimitRequest(request as unknown as Parameters<typeof rateLimitRequest>[0], 'ingestion_apify_post', RATE_LIMITS.EXPENSIVE);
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

    const body = await request.json();
    if (body && typeof body.searchUrl === 'string') {
      body.searchUrl = normalizeAdsLibraryUrl(body.searchUrl);
    }

    const parsed = ingestionRequestSchema.safeParse(body);

    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      const errorMessage = firstIssue ? firstIssue.message : 'Invalid request';
      return NextResponse.json({ error: errorMessage, details: parsed.error.issues }, { status: 400 });
    }

    const { organizationId, projectId, searchUrl, resultsLimit } = parsed.data;

    // Validate project/org access
    let hasAccess = false;
    const { data: project } = await supabase
      .from('projects')
      .select('id')
      .eq('id', projectId)
      .eq('organization_id', organizationId)
      .maybeSingle();

    if (project) {
      hasAccess = true;
    } else {
      // Robust admin client fallback checking tenant membership explicitly
      const adminClient = createAdminClient();
      const { data: member } = await adminClient
        .from('organization_members')
        .select('role')
        .eq('organization_id', organizationId)
        .eq('user_id', userId)
        .maybeSingle();

      if (member) {
        const { data: adminProj } = await adminClient
          .from('projects')
          .select('id')
          .eq('id', projectId)
          .eq('organization_id', organizationId)
          .maybeSingle();
        if (adminProj) {
          hasAccess = true;
        }
      }
    }

    if (!hasAccess) {
      return NextResponse.json({ error: 'Project not found or unauthorized' }, { status: 403 });
    }

    // Idempotency-Key support
    const idempotencyKey = request.headers.get('Idempotency-Key') || undefined;

    const jobData: ApifyIngestionJobData = {
      organizationId,
      projectId,
      source: 'apify',
      actorId: 'automation-lab/facebook-ads-library',
      searchUrl,
      resultsLimit
    };

    const safeJobId = idempotencyKey ? idempotencyKey.replace(/:/g, '-') : undefined;
    let jobId = safeJobId || `job-${Date.now()}`;

    // Attempt BullMQ queueing
    try {
      const queue = createQueue(QUEUE_NAMES.APIFY_INGESTION);
      const job = await queue.add('ingest-facebook-ads', jobData, {
        jobId: safeJobId,
        attempts: 3,
        backoff: { type: 'exponential', delay: 5000 }
      });
      if (job?.id) jobId = job.id;
      await queue.close();
    } catch (queueErr) {
      console.warn('[Apify Route] Redis queue unavailable, proceeding with direct background execution:', queueErr);
    }

    // Trigger background execution so ads are scraped and saved even without an external worker CLI
    runApifyIngestion(jobData).catch(err => {
      console.error('[Apify Route] Background ingestion execution error:', err);
    });

    return NextResponse.json({ 
      status: 'queued', 
      jobId 
    }, { status: 202 });

  } catch (error: unknown) {
    console.error('Apify ingestion trigger failed:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
