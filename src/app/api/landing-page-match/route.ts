import { getSessionUser, requireOrganizationMember, requireProjectOwnership, requireResourceOwnership } from '../../../lib/authorization';
import { rateLimitRequest, RATE_LIMITS } from '../../../lib/rate-limit';
import { NextResponse } from 'next/server';
import { createQueue, QUEUE_NAMES } from '../../../lib/queue/client';
import { landingPageMatchWorker } from '../../../lib/queue/landing-page-match-worker';
import { logger } from '../../../lib/observability/logger';
import { z } from 'zod';
import crypto from 'crypto';

// Reference worker to ensure listener is active
if (landingPageMatchWorker) {
  // worker active
}

const PostPayloadSchema = z.object({
  organizationId: z.string().uuid(),
  projectId: z.string().uuid(),
  advertisementId: z.string().uuid(),
  destinationUrl: z.string().url()
});

export async function POST(req: Request) {
  try {
    const rateLimit = await rateLimitRequest(req as unknown as Parameters<typeof rateLimitRequest>[0], 'landing-page-match_post', RATE_LIMITS.EXPENSIVE);
    if (!rateLimit.success) {
      return NextResponse.json({ error: 'AdIntellix API rate limit exceeded. Please wait before submitting another analysis.' }, { status: 429, headers: rateLimit.headers });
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

    const body = await req.json();
    const parseResult = PostPayloadSchema.safeParse(body);
    if (!parseResult.success) {
      return NextResponse.json({ 
        error: 'Invalid payload: organizationId, projectId, advertisementId must be UUIDs, and destinationUrl must be a valid URL',
        details: parseResult.error.issues 
      }, { status: 400 });
    }

    const { organizationId, projectId, advertisementId, destinationUrl } = parseResult.data;

    // Verify access
    await requireOrganizationMember(supabase, userId, organizationId);
    await requireProjectOwnership(supabase, projectId, organizationId);
    await requireResourceOwnership(supabase, 'advertisements', advertisementId, organizationId);

    // Prevent duplicate analysis jobs using a deterministic job ID
    const dedupeHash = crypto.createHash('sha256').update(destinationUrl).digest('hex').slice(0, 16);
    const deterministicJobId = `lpm-${organizationId}-${advertisementId}-${dedupeHash}`;

    const queue = createQueue(QUEUE_NAMES.LANDING_PAGE_MATCH);

    try {
      const existingJob = await queue.getJob(deterministicJobId);
      if (existingJob) {
        const state = await existingJob.getState();
        if (state === 'active' || state === 'waiting' || state === 'delayed') {
          await queue.close();
          return NextResponse.json({ 
            success: true, 
            jobId: existingJob.id,
            status: state === 'active' ? 'processing' : 'pending',
            message: 'Analysis already in progress'
          });
        }
        // Remove stale/finished job with this ID before re-adding
        await existingJob.remove().catch(() => {});
      }
    } catch (err) {
      logger.warn('Failed to check existing job for deduplication', { error: String(err) });
    }

    // Enqueue job with deduplication ID
    const job = await queue.add('analyze-landing-page-match', {
      organizationId,
      projectId,
      advertisementId,
      destinationUrl
    }, {
      jobId: deterministicJobId,
      removeOnComplete: 100,
      removeOnFail: 100
    });
    await queue.close();

    return NextResponse.json({ 
      success: true, 
      jobId: job.id,
      status: 'pending'
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('Forbidden')) {
      return NextResponse.json({ error: msg }, { status: 403 });
    }
    if (msg.includes('Unauthorized')) {
      return NextResponse.json({ error: msg }, { status: 401 });
    }
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function GET(req: Request) {
  try {
    const rateLimit = await rateLimitRequest(req as unknown as Parameters<typeof rateLimitRequest>[0], 'landing-page-match_get', RATE_LIMITS.DEFAULT);
    if (!rateLimit.success) {
      return NextResponse.json({ error: 'AdIntellix API rate limit exceeded. Status polling is too frequent.' }, { status: 429, headers: rateLimit.headers });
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

    const { searchParams } = new URL(req.url);
    const projectId = searchParams.get('projectId');
    const orgId = searchParams.get('organizationId');
    const jobId = searchParams.get('jobId');
    const advertisementId = searchParams.get('advertisementId');

    if (!orgId) {
      return NextResponse.json({ error: 'Missing organizationId' }, { status: 400 });
    }

    await requireOrganizationMember(supabase, userId, orgId);

    // If querying a specific background job
    if (jobId) {
      const queue = createQueue(QUEUE_NAMES.LANDING_PAGE_MATCH);
      let jobState = 'unknown';
      let jobData: Record<string, unknown> | null = null;
      let failedReason: string | null = null;
      let jobReturn: { status?: string; data?: unknown } | null = null;

      try {
        const job = await queue.getJob(jobId);
        if (job) {
          // Zero-Trust tenant isolation check: verify job organization matches authenticated org
          if (job.data?.organizationId && job.data.organizationId !== orgId) {
            await queue.close();
            return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
          }
          jobData = job.data;
          jobState = await job.getState();
          failedReason = job.failedReason || null;
          jobReturn = job.returnvalue || null;
        }
      } catch (err) {
        logger.warn('Failed to retrieve BullMQ job by id', { jobId, error: String(err) });
      } finally {
        await queue.close();
      }

      if (jobState === 'completed' && jobReturn?.data) {
        return NextResponse.json({
          status: 'completed',
          jobId,
          data: jobReturn.data
        });
      }

      if (jobState === 'failed') {
        return NextResponse.json({
          status: 'failed',
          jobId,
          error: failedReason || 'Landing page match analysis failed'
        });
      }

      // Check if match record already exists in database
      const targetAdId = advertisementId || (jobData?.advertisementId as string | undefined);
      if (targetAdId) {
        const { data: dbMatch } = await supabase
          .from('ad_to_landing_page_matches')
          .select('*, advertisements(advertiser_name, ad_text)')
          .eq('organization_id', orgId)
          .eq('advertisement_id', targetAdId)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        if (dbMatch) {
          return NextResponse.json({
            status: 'completed',
            jobId,
            data: dbMatch
          });
        }
      }

      if (jobState === 'active') {
        return NextResponse.json({
          status: 'processing',
          jobId
        });
      }

      if (jobState === 'waiting' || jobState === 'delayed') {
        return NextResponse.json({
          status: 'pending',
          jobId
        });
      }

      // If job is no longer in Redis, check DB for latest match under project/ad
      if (projectId) {
        let dbQuery = supabase
          .from('ad_to_landing_page_matches')
          .select('*, advertisements(advertiser_name, ad_text)')
          .eq('project_id', projectId)
          .eq('organization_id', orgId)
          .order('created_at', { ascending: false });

        if (advertisementId) {
          dbQuery = dbQuery.eq('advertisement_id', advertisementId);
        }

        const { data: latestMatch } = await dbQuery.limit(1).maybeSingle();
        if (latestMatch) {
          return NextResponse.json({
            status: 'completed',
            jobId,
            data: latestMatch
          });
        }
      }

      return NextResponse.json({
        status: 'pending',
        jobId
      });
    }

    // Default: Query list of matches
    if (!projectId) {
      return NextResponse.json({ error: 'Missing projectId' }, { status: 400 });
    }

    await requireProjectOwnership(supabase, projectId, orgId);

    let query = supabase
      .from('ad_to_landing_page_matches')
      .select('*, advertisements(advertiser_name, ad_text)')
      .eq('project_id', projectId)
      .eq('organization_id', orgId)
      .order('created_at', { ascending: false });

    if (advertisementId) {
      query = query.eq('advertisement_id', advertisementId);
    }

    const { data, error } = await query;

    if (error) {
      throw error;
    }

    return NextResponse.json({ data });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('Forbidden')) {
      return NextResponse.json({ error: msg }, { status: 403 });
    }
    if (msg.includes('Unauthorized')) {
      return NextResponse.json({ error: msg }, { status: 401 });
    }
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
